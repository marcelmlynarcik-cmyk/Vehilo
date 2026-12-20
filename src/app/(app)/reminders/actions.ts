"use server";

import { sameReminder } from "@/lib/reminder-duplicate";
import { canComplete, completionPreview, nextOccurrence, pragueToday } from "@/lib/reminder-match";
import { recordMatches } from "@/lib/record-matches";
import { revalidatePath } from "next/cache";
import { redirectToRecords } from "@/lib/record-redirect";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { deliverReminderPushNotificationsSoon } from "@/lib/push/reminder-delivery";
import type { Database } from "@/types/database";
import { calculateStatus } from "@/lib/reminder-status";
import type { Reminder } from "@/types/domain";

type SupabaseServerClient = NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>;

async function checkDuplicate(
  client: SupabaseServerClient,
  payload: Database["public"]["Tables"]["reminders"]["Insert"],
  editing?: string,
) {
  const { data, error } = await client.from("reminders")
    .select("id,title,next_due_date,due_date,next_due_mileage")
    .eq("user_id", payload.user_id).eq("vehicle_id", payload.vehicle_id).neq("status", "done");
  if (error) throw new Error("Nepodařilo se ověřit stávající připomínky. Zkuste to znovu.");
  if (data.some(row => row.id !== editing && sameReminder(row, payload))) {
    redirectToRecords("/reminders", "duplicate");
  }
}

export async function createReminder(formData: FormData) {
  const { supabase, userId } = await requireAuthenticatedUser();
  const vehicleId = requiredText(formData, "vehicle_id");

  const vehicle = await requireOwnedVehicle(supabase, userId, vehicleId);

  const payload = buildReminderPayload(vehicle.current_mileage, formData, userId, vehicleId);
  await checkDuplicate(supabase, payload);
  const { error } = await supabase.from("reminders").insert(payload);

  if (error) {
    throw new Error(error.message);
  }

  revalidateReminderPaths(vehicleId);
  deliverReminderPushNotificationsSoon({ userId, vehicleId });
  redirectToRecords("/reminders", "saved");
}

export async function updateReminder(formData: FormData) {
  const { supabase, userId } = await requireAuthenticatedUser();
  const reminderId = requiredText(formData, "id");
  const vehicleId = requiredText(formData, "vehicle_id");
  const currentReminder = await requireOwnedReminder(supabase, userId, reminderId);

  const vehicle = await requireOwnedVehicle(supabase, userId, vehicleId);

  const payload = buildReminderPayload(vehicle.current_mileage, formData, userId, vehicleId);
  await checkDuplicate(supabase, payload, reminderId);
  const { error } = await supabase.from("reminders").update(payload).eq("id", reminderId).eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  revalidateReminderPaths(vehicleId);
  revalidateReminderPaths(currentReminder.vehicle_id);
  deliverReminderPushNotificationsSoon({ userId, vehicleId });
  redirectToRecords("/reminders", "saved");
}

export async function deleteReminder(formData: FormData) {
  const { supabase, userId } = await requireAuthenticatedUser();
  const reminderId = requiredText(formData, "id");
  const currentReminder = await requireOwnedReminder(supabase, userId, reminderId);

  const { error } = await supabase.from("reminders").delete().eq("id", reminderId).eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  revalidateReminderPaths(currentReminder.vehicle_id);
  redirectToRecords("/reminders", "deleted");
}

export async function postponeReminder(formData: FormData) {
  const { supabase, userId } = await requireAuthenticatedUser();
  const reminderId = requiredText(formData, "id");
  const days = optionalInteger(formData, "postpone_days") ?? 0;
  const kilometers = optionalInteger(formData, "postpone_km") ?? 0;

  if (days <= 0 && kilometers <= 0) {
    throw new Error("Zadejte počet dní nebo kilometrů pro odložení.");
  }

  const reminder = await requireOwnedReminder(supabase, userId, reminderId);
  const vehicle = await requireOwnedVehicle(supabase, userId, reminder.vehicle_id);
  const nextDueDate = days > 0 ? addDays(reminder.next_due_date ?? reminder.due_date ?? todayDate(), days) : reminder.next_due_date;
  const nextDueMileage = kilometers > 0
    ? (reminder.next_due_mileage ?? vehicle.current_mileage) + kilometers
    : reminder.next_due_mileage;
  const status = calculateStatus({
    dueDate: nextDueDate,
    dueMileage: nextDueMileage,
    notifyBeforeDays: reminder.notify_before_days,
    notifyBeforeKm: reminder.notify_before_km,
    currentMileage: vehicle.current_mileage,
  });

  const { error } = await supabase
    .from("reminders")
    .update({
      next_due_date: nextDueDate,
      next_due_mileage: nextDueMileage,
      status,
    })
    .eq("id", reminderId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }

  revalidateReminderPaths(reminder.vehicle_id);
  deliverReminderPushNotificationsSoon({ userId, vehicleId: reminder.vehicle_id });
  redirectToRecords("/reminders", "postponed");
}

export async function completeReminder(formData: FormData) {
  const { supabase, userId } = await requireAuthenticatedUser();
  const reminderId = requiredText(formData, "id");
  const createNext = optionalBoolean(formData, "create_next");
  const reminder = await requireOwnedReminder(supabase, userId, reminderId);
  const vehicle = await requireOwnedVehicle(supabase, userId, reminder.vehicle_id);
  const doneDate = todayDate();
  const doneMileage = optionalInteger(formData, "done_mileage") ?? vehicle.current_mileage;

  return finishReminder(
    supabase,
    reminder,
    userId,
    doneDate,
    doneMileage,
    vehicle.current_mileage,
    createNext,
  );
}

export async function completeFromRecord(formData: FormData) {
  const { supabase, userId } = await requireAuthenticatedUser();
  const reminder = await requireOwnedReminder(supabase, userId, requiredText(formData, "id"));
  const table = formData.get("source") === "service" ? "service_entries" : "expenses";
  const { data: record, error } = await supabase
    .from(table)
    .select("*")
    .eq("user_id", userId)
    .eq("vehicle_id", reminder.vehicle_id)
    .eq("id", requiredText(formData, "record_id"))
    .single();
  if (
    error ||
    !record ||
    !canComplete(record, reminder, pragueToday()) ||
    completionPreview(record, reminder) !== formData.get("preview")
  ) {
    redirectToRecords("/reminders", "changed");
  }
  const vehicle = await requireOwnedVehicle(supabase, userId, reminder.vehicle_id);
  const repeat = formData.get("repeat") === "yes";
  if (repeat) {
    const matches = await recordMatches(supabase, record);
    if (
      !matches ||
      matches.length !== 1 ||
      matches[0].id !== reminder.id ||
      (reminder.interval_km && record.mileage == null)
    )
      redirectToRecords("/reminders", "changed");
  }
  revalidatePath("/" + (table === "expenses" ? "expenses" : "service") + "/" + record.id);
  return finishReminder(
    supabase,
    reminder,
    userId,
    record.date,
    record.mileage,
    vehicle.current_mileage,
    repeat,
  );
}

async function finishReminder(
  supabase: SupabaseServerClient,
  reminder: Reminder,
  userId: string,
  doneDate: string,
  doneMileage: number | null,
  currentMileage: number,
  createNext: boolean,
) {
  if (reminder.status === "done") redirectToRecords("/reminders", "changed");
  const nextReminder = createNext
    ? buildNextReminder(reminder, userId, doneDate, doneMileage, currentMileage)
    : null;
  if (nextReminder && !nextReminder.next_due_date && nextReminder.next_due_mileage == null)
    redirectToRecords("/reminders", "changed");

  // Claim the active row once, even when two tabs submit the same confirmation.
  const { data: claimed, error } = await supabase
    .from("reminders")
    .update({ last_done_date: doneDate, last_done_mileage: doneMileage, status: "done" })
    .eq("id", reminder.id)
    .eq("user_id", userId)
    .eq("vehicle_id", reminder.vehicle_id)
    .eq("status", reminder.status)
    .select("id");
  if (error || !claimed?.length) redirectToRecords("/reminders", "changed");

  if (nextReminder) {
    const { error: insertError } = await supabase.from("reminders").insert(nextReminder);
    if (insertError) {
      // A rejected insert must not silently retire the original reminder.
      await supabase
        .from("reminders")
        .update({
          status: reminder.status,
          last_done_date: reminder.last_done_date ?? null,
          last_done_mileage: reminder.last_done_mileage ?? null,
        })
        .eq("user_id", userId)
        .eq("id", reminder.id)
        .eq("status", "done");
      revalidateReminderPaths(reminder.vehicle_id);
      redirectToRecords("/reminders", "failed");
    }
  }
  revalidateReminderPaths(reminder.vehicle_id);
  if (nextReminder) deliverReminderPushNotificationsSoon({ userId, vehicleId: reminder.vehicle_id });
  redirectToRecords("/reminders", nextReminder ? "renewed" : "completed");
}

async function requireAuthenticatedUser() {
  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    throw new Error("Supabase není nakonfigurovaný.");
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Pro práci s připomínkami se musíte přihlásit.");
  }

  return { supabase, userId: user.id };
}

async function requireOwnedVehicle(supabase: SupabaseServerClient, userId: string, vehicleId: string) {
  const { data: vehicle, error } = await supabase
    .from("vehicles")
    .select("id,current_mileage")
    .eq("id", vehicleId)
    .eq("user_id", userId)
    .single();

  if (error || !vehicle) {
    throw new Error("Vozidlo pro tuto připomínku nebylo nalezeno.");
  }

  return {
    id: vehicle.id,
    current_mileage: Number(vehicle.current_mileage ?? 0),
  };
}

async function requireOwnedReminder(supabase: SupabaseServerClient, userId: string, reminderId: string) {
  const { data: reminder, error } = await supabase
    .from("reminders")
    .select("*")
    .eq("id", reminderId)
    .eq("user_id", userId)
    .single();

  if (error || !reminder) {
    throw new Error("Připomínka nebyla nalezena.");
  }

  return reminder as Reminder;
}

function buildReminderPayload(
  currentMileage: number,
  formData: FormData,
  userId: string,
  vehicleId: string,
): Database["public"]["Tables"]["reminders"]["Insert"] {
  const type = requiredReminderType(formData);
  const nextDueDate = optionalDate(formData, "next_due_date");
  const nextDueMileage = optionalInteger(formData, "next_due_mileage");
  const notifyBeforeDays = optionalInteger(formData, "notify_before_days");
  const notifyBeforeKm = optionalInteger(formData, "notify_before_km");

  if ((type === "date" || type === "combined") && !nextDueDate) {
    throw new Error("Datum další připomínky je povinné pro datumové připomínky.");
  }

  if ((type === "mileage" || type === "combined") && nextDueMileage == null) {
    throw new Error("Kilometry další připomínky jsou povinné pro kilometrové připomínky.");
  }

  return {
    user_id: userId,
    vehicle_id: vehicleId,
    type,
    title: requiredText(formData, "title"),
    category: requiredText(formData, "category"),
    due_date: nextDueDate,
    last_done_date: optionalDate(formData, "last_done_date"),
    last_done_mileage: optionalInteger(formData, "last_done_mileage"),
    interval_days: optionalInteger(formData, "interval_days"),
    interval_months: optionalInteger(formData, "interval_months"),
    interval_years: optionalInteger(formData, "interval_years"),
    interval_km: optionalInteger(formData, "interval_km"),
    next_due_date: nextDueDate,
    next_due_mileage: nextDueMileage,
    notify_before_days: notifyBeforeDays,
    notify_before_km: notifyBeforeKm,
    status: calculateStatus({ dueDate: nextDueDate, dueMileage: nextDueMileage, notifyBeforeDays, notifyBeforeKm, currentMileage }),
    repeat_interval: optionalText(formData, "repeat_interval"),
    notes: optionalText(formData, "notes"),
  };
}

function buildNextReminder(
  reminder: Reminder,
  userId: string,
  doneDate: string,
  doneMileage: number | null,
  currentMileage: number,
): Database["public"]["Tables"]["reminders"]["Insert"] {
  const {nextDate:nextDueDate,nextKm:nextDueMileage}=nextOccurrence(reminder,doneDate,doneMileage);

  return {
    user_id: userId,
    vehicle_id: reminder.vehicle_id,
    type: nextDueDate ? (nextDueMileage==null ? "date":"combined") : "mileage",
    title: reminder.title,
    category: reminder.category,
    due_date: nextDueDate,
    last_done_date: doneDate,
    last_done_mileage: doneMileage,
    interval_days: reminder.interval_days,
    interval_months: reminder.interval_months,
    interval_years: reminder.interval_years,
    interval_km: reminder.interval_km,
    next_due_date: nextDueDate,
    next_due_mileage: nextDueMileage,
    notify_before_days: reminder.notify_before_days,
    notify_before_km: reminder.notify_before_km,
    status: calculateStatus({
      dueDate: nextDueDate,
      dueMileage: nextDueMileage,
      notifyBeforeDays: reminder.notify_before_days,
      notifyBeforeKm: reminder.notify_before_km,
      currentMileage,
    }),
    repeat_interval: reminder.repeat_interval,
    notes: reminder.notes,
  };
}

function revalidateReminderPaths(vehicleId: string) {
  revalidatePath("/reminders");
  revalidatePath(`/vehicles/${vehicleId}`);
  revalidatePath("/vehicles");
  revalidatePath("/dashboard");
  revalidatePath("/predictions");
}

function requiredReminderType(formData: FormData) {
  const value = requiredText(formData, "type");

  if (value === "date" || value === "mileage" || value === "combined") {
    return value;
  }

  throw new Error("Neplatný typ připomínky.");
}

function requiredText(formData: FormData, key: string) {
  const value = optionalText(formData, key);

  if (!value) {
    throw new Error(`Pole ${key} je povinné.`);
  }

  return value;
}

function optionalText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function optionalBoolean(formData: FormData, key: string) {
  return formData.get(key) === "true";
}

function optionalDate(formData: FormData, key: string) {
  const value = optionalText(formData, key);

  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Datum musí být ve formátu RRRR-MM-DD.");
  }

  return value;
}

function optionalNumber(formData: FormData, key: string) {
  const value = optionalText(formData, key);

  if (!value) {
    return null;
  }

  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function optionalInteger(formData: FormData, key: string) {
  const value = optionalNumber(formData, key);

  if (value == null) {
    return null;
  }

  if (value < 0) {
    throw new Error(`Pole ${key} nesmí být záporné.`);
  }

  return Math.round(value);
}

function addDays(date: string, days: number) {
  const nextDate = new Date(`${date}T00:00:00`);
  nextDate.setDate(nextDate.getDate() + days);
  return formatDateInput(nextDate);
}

function todayDate() {
  return formatDateInput(new Date());
}

function formatDateInput(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
