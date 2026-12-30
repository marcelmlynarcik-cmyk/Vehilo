import type {
  EnergyEntry,
  Expense,
  GarageData,
  Profile,
  Reminder,
  ServiceEntry,
  Vehicle,
  VehicleDocument,
} from "@/types/domain";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import { garageView } from "@/lib/calculations/garage-view";
import { loadGarageData } from "@/lib/data/garage";

export async function loadVehicleListData() {
  // The protected layout already loaded this user's garage in the same request.
  const { data } = await loadGarageData();
  if (!data.vehicles.some(v => v.photo_url && !/^https?:\/\//i.test(v.photo_url))) return data;
  const supabase = await getSupabaseServerClient();
  if (!supabase) return data;
  return { ...data, vehicles: await signVehiclePhotos(data.vehicles, supabase) };
}

async function withSignedPhoto(vehicle: Vehicle) {
  if (!vehicle.photo_url || /^https?:\/\//i.test(vehicle.photo_url)) return vehicle;
  const client = await getSupabaseServerClient();
  return client ? (await signVehiclePhotos([vehicle], client))[0] : { ...vehicle, photo_url: null };
}

export async function loadVehicleDetailData(vehicleId: string) {
  const snapshot = await loadGarageData();
  const cached = snapshot.data.vehicles.find(v => v.id === vehicleId);
  if (cached && snapshot.completeHistory) {
    const vehicle = await withSignedPhoto(cached);
    return { vehicle, data: { ...garageView(snapshot.data, vehicleId), profile: null, vehicles: [vehicle] } };
  }
  // Missing or truncated snapshots still need vehicle-specific queries.
  const context = await getAuthenticatedContext();

  if (!context) {
    return null;
  }

  const { supabase, userId } = context;
  const vehicleResult = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .eq("user_id", userId)
    .maybeSingle();

  if (vehicleResult.error) {
    throw new Error(vehicleResult.error.message);
  }

  if (!vehicleResult.data) {
    return null;
  }

  const [
    expensesResult,
    energyResult,
    serviceResult,
    remindersResult,
    documentsResult,
  ] = await Promise.all([
    supabase
      .from("expenses")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", vehicleId)
      .order("date", { ascending: false }),
    supabase
      .from("energy_entries")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", vehicleId)
      .order("date", { ascending: false }),
    supabase
      .from("service_entries")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", vehicleId)
      .order("date", { ascending: false }),
    supabase
      .from("reminders")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false }),
    supabase
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .eq("vehicle_id", vehicleId)
      .order("created_at", { ascending: false }),
  ]);

  throwFirstError(
    expensesResult.error?.message,
    energyResult.error?.message,
    serviceResult.error?.message,
    remindersResult.error?.message,
    documentsResult.error?.message,
  );

  const [vehicle] = await signVehiclePhotos([vehicleResult.data as Vehicle], supabase);
  const data = {
    profile: null,
    vehicles: [vehicle],
    expenses: (expensesResult.data ?? []) as Expense[],
    energyEntries: (energyResult.data ?? []) as EnergyEntry[],
    serviceEntries: (serviceResult.data ?? []) as ServiceEntry[],
    reminders: (remindersResult.data ?? []) as Reminder[],
    documents: (documentsResult.data ?? []) as VehicleDocument[],
  } satisfies GarageData;

  return { vehicle, data };
}

export async function loadVehicleFormContext(vehicleId?: string) {
  const { data, error } = await loadGarageData();
  const cached = data.vehicles.find(v => v.id === vehicleId);
  if (!error && (!vehicleId || cached)) {
    return { profile: data.profile, vehicle: cached ? await withSignedPhoto(cached) : null };
  }
  const context = await getAuthenticatedContext();

  if (!context) {
    return { profile: null, vehicle: null };
  }

  const { supabase, userId } = context;
  const profileResult = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (profileResult.error) {
    throw new Error(profileResult.error.message);
  }

  if (!vehicleId) {
    return { profile: (profileResult.data ?? null) as Profile | null, vehicle: null };
  }

  const vehicleResult = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .eq("user_id", userId)
    .maybeSingle();

  if (vehicleResult.error) {
    throw new Error(vehicleResult.error.message);
  }

  const [vehicle] = await signVehiclePhotos(
    vehicleResult.data ? [vehicleResult.data as Vehicle] : [],
    supabase,
  );

  return {
    profile: (profileResult.data ?? null) as Profile | null,
    vehicle: vehicle ?? null,
  };
}

async function getAuthenticatedContext() {
  if (!hasSupabaseConfig()) {
    return null;
  }

  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return { supabase, userId: user.id };
}

function throwFirstError(...messages: Array<string | undefined>) {
  const message = messages.find(Boolean);

  if (message) {
    throw new Error(message);
  }
}

async function signVehiclePhotos(
  vehicles: Vehicle[],
  supabase: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>,
) {
  const paths = [...new Set(vehicles.flatMap(v =>
    v.photo_url && !/^https?:\/\//i.test(v.photo_url) ? [v.photo_url] : []))];
  if (!paths.length) return vehicles;
  const storage = supabase.storage.from("vehicle-photos");
  const signed = new Map<string, string>();
  if (paths.length === 1) {
    const { data } = await storage.createSignedUrl(paths[0], 3600);
    if (data?.signedUrl) signed.set(paths[0], data.signedUrl);
  } else {
    const { data } = await storage.createSignedUrls(paths, 3600);
    for (const row of data ?? []) {
      if (row.path && row.signedUrl && !row.error) signed.set(row.path, row.signedUrl);
    }
  }
  return vehicles.map(v => !v.photo_url || /^https?:\/\//i.test(v.photo_url)
    ? v : { ...v, photo_url: signed.get(v.photo_url) ?? null });
}

export async function loadServiceBook(vehicleId: string) {
  const context = await getAuthenticatedContext();
  if (!context) return null;
  const { supabase, userId } = context;
  const { data: vehicle, error } = await supabase.from("vehicles").select("*")
    .eq("user_id", userId).eq("id", vehicleId).maybeSingle();
  if (error) throw error;
  if (!vehicle) return null;

  async function allRows<T>(fetchPage: (start: number, end: number) => PromiseLike<{
    data: T[] | null; error: unknown;
  }>) {
    const rows: T[] = [];
    for (;;) {
      const result = await fetchPage(rows.length, rows.length + 499);
      if (result.error) throw result.error;
      if (!result.data?.length) return rows;
      rows.push(...result.data);
      if (result.data.length < 500) return rows;
    }
  }

  const [[car], entries, reminders] = await Promise.all([
    signVehiclePhotos([vehicle as Vehicle], supabase),
    allRows((start, end) => supabase.from("service_entries")
      .select("id,date,mileage,service_type,description,parts_changed,provider,total_cost,currency")
      .eq("user_id", userId).eq("vehicle_id", vehicleId)
      .order("date").order("mileage").order("id").range(start, end)),
    allRows((start, end) => supabase.from("reminders")
      .select("id,title,category,due_date,next_due_date,next_due_mileage")
      .eq("user_id", userId).eq("vehicle_id", vehicleId).neq("status", "done")
      .in("category", ["Servis", "STK/MOT", "Emise", "Pneumatiky", "Olej a filtry", "Brzdy", "Baterie"])
      .order("id").range(start, end)),
  ]);
  return {
    name: car.name,
    model: [car.brand, car.model, car.generation, car.year].filter(Boolean).join(" "),
    vin: car.vin,
    plate: car.license_plate,
    mileage: car.current_mileage,
    photo: car.photo_url?.startsWith("https://") ? car.photo_url : null,
    entries,
    reminders,
  };
}
