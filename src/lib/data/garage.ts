import { cache } from "react";
import { isAdminEmail } from "@/lib/admin";
import { garageRead } from "@/lib/data/garage-read";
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

export interface GarageLoadResult {
  configured: boolean;
  authenticated: boolean;
  authUnavailable?: boolean;
  completeHistory?: boolean;
  isAdmin?: boolean;
  data: GarageData;
  error?: string;
}

const emptyGarageData: GarageData = {
  profile: null,
  vehicles: [],
  expenses: [],
  energyEntries: [],
  serviceEntries: [],
  reminders: [],
  documents: [],
};

// Share one snapshot across the layout and page within this server render only.
export const loadGarageData = cache(async (): Promise<GarageLoadResult> => {
  if (!hasSupabaseConfig()) {
    return {
      configured: false,
      authenticated: false,
      data: emptyGarageData,
    };
  }

  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return {
      configured: false,
      authenticated: false,
      data: emptyGarageData,
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    return {
      configured: true,
      authenticated: false,
      data: emptyGarageData,
      authUnavailable: userError.name === "AuthRetryableFetchError" || [408, 429].includes(userError.status ?? 0) || (userError.status ?? 0) >= 500,
      error: userError.message,
    };
  }

  if (!user) {
    return {
      configured: true,
      authenticated: false,
      data: emptyGarageData,
    };
  }

  const [
    profileResult,
    vehiclesResult,
    expensesResult,
    energyResult,
    serviceResult,
    remindersResult,
    documentsResult,
  ] = await Promise.all([
    garageRead(signal => supabase.from("profiles").select("*").eq("id", user.id).abortSignal(signal).maybeSingle().retry(false)),
    garageRead(signal => supabase.from("vehicles").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).abortSignal(signal).retry(false)),
    garageRead(signal => supabase.from("expenses").select("*", { count: "exact" }).eq("user_id", user.id).order("date", { ascending: false }).abortSignal(signal).retry(false)),
    garageRead(signal => supabase.from("energy_entries").select("*", { count: "exact" }).eq("user_id", user.id).order("date", { ascending: false }).abortSignal(signal).retry(false)),
    garageRead(signal => supabase.from("service_entries").select("*", { count: "exact" }).eq("user_id", user.id).order("date", { ascending: false }).abortSignal(signal).retry(false)),
    garageRead(signal => supabase.from("reminders").select("*", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).abortSignal(signal).retry(false)),
    garageRead(signal => supabase.from("documents").select("*", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).abortSignal(signal).retry(false)),
  ]);

  const failed = Object.entries({
    profileResult, vehiclesResult, expensesResult, energyResult, serviceResult, remindersResult, documentsResult,
  }).find(([, result]) => result.error);
  if (failed) {
    console.warn("Garage read failed", { source: failed[0], status: failed[1].status, code: failed[1].error?.code });
  }

  return {
    configured: true,
    authenticated: true,
    // PostgREST can cap rows independently for each table.
    completeHistory: !failed && [expensesResult, energyResult, serviceResult, remindersResult, documentsResult]
      .every(result => result.data && result.count === result.data.length),
    isAdmin: isAdminEmail(user.email),
    data: {
      profile: (profileResult.data ?? null) as Profile | null,
      vehicles: (vehiclesResult.data ?? []) as Vehicle[],
      expenses: (expensesResult.data ?? []) as Expense[],
      energyEntries: (energyResult.data ?? []) as EnergyEntry[],
      serviceEntries: (serviceResult.data ?? []) as ServiceEntry[],
      reminders: (remindersResult.data ?? []) as Reminder[],
      documents: (documentsResult.data ?? []) as VehicleDocument[],
    },
    error: failed ? "Data garáže se nepodařilo načíst." : undefined,
  };
});
