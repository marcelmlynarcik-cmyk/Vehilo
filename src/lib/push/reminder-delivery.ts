import "server-only";

import { supportMailto } from "@/lib/contact";
import { after } from "next/server";
import webpush, { type PushSubscription } from "web-push";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/types/database";
import { calculateStatus } from "@/lib/reminder-status";

type ReminderRow = Database["public"]["Tables"]["reminders"]["Row"];
type VehicleRow = Database["public"]["Tables"]["vehicles"]["Row"];
type PushSubscriptionRow = Database["public"]["Tables"]["push_subscriptions"]["Row"];
type NotificationKind = "due_soon" | "overdue";

const vapidSubject = process.env.VAPID_SUBJECT || supportMailto;
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

type DeliveryScope = {
  userId?: string;
  vehicleId?: string;
};

export async function deliverReminderPushNotifications(scope: DeliveryScope = {}) {
  const supabase = getSupabaseAdminClient();

  if (!supabase) {
    return { ok: false, error: "Supabase admin není nakonfigurovaný.", sent: 0, skipped: 0, failed: 0 };
  }

  if (!vapidPublicKey || !vapidPrivateKey) {
    return { ok: false, error: "VAPID klíče nejsou nakonfigurované.", sent: 0, skipped: 0, failed: 0 };
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const totals = { sent: 0, skipped: 0, failed: 0 };
  const pageSize = 100;
  let cursor: string | undefined;
  try {
    while (true) {
      let query = supabase.from("reminders").select("*").neq("status", "done").order("id").limit(pageSize);
      if (scope.userId) query = query.eq("user_id", scope.userId);
      if (scope.vehicleId) query = query.eq("vehicle_id", scope.vehicleId);
      if (cursor) query = query.gt("id", cursor);

      const { data, error } = await query;
      if (error) throw error;
      if (!data.length) break;

      const batch = await deliverBatch(supabase, data);
      totals.sent += batch.sent;
      totals.failed += batch.failed;
      totals.skipped += batch.skipped;
      if (data.length < pageSize) break;
      cursor = data[data.length - 1].id;
    }
    return { ok: totals.failed === 0, ...totals };
  } catch {
    return { ok: false, ...totals, error: "Kontrola připomínek v databázi selhala." };
  }
}

async function deliverBatch(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  activeReminders: ReminderRow[],
) {
  const vehicleIds = [...new Set(activeReminders.map((reminder) => reminder.vehicle_id))];

  if (vehicleIds.length === 0) {
    return { ok: true, sent: 0, skipped: 0, failed: 0 };
  }

  const { data: vehicles, error: vehiclesError } = await supabase
    .from("vehicles")
    .select("*")
    .in("id", vehicleIds);

  if (vehiclesError) throw vehiclesError;

  const vehiclesById = new Map((vehicles ?? []).map((vehicle) => [vehicle.id, vehicle as VehicleRow]));
  const { data: profiles } = await supabase.from("profiles").select("id,language")
    .in("id", [...new Set(activeReminders.map(r => r.user_id))]);
  const slovakUsers = new Set(profiles?.filter(p => p.language === "sk").map(p => p.id));
  const dueReminders = activeReminders
    .map((reminder) => buildReminderNotification(reminder, vehiclesById.get(reminder.vehicle_id), slovakUsers.has(reminder.user_id)))
    .filter((item): item is ReminderNotification => Boolean(item));

  if (dueReminders.length === 0) {
    await updateReminderStatuses(supabase, activeReminders, vehiclesById);
    return { ok: true, sent: 0, skipped: 0, failed: 0 };
  }

  await updateReminderStatuses(supabase, activeReminders, vehiclesById);

  const userIds = [...new Set(dueReminders.map((item) => item.reminder.user_id))];
  const { data: subscriptions, error: subscriptionsError } = await supabase
    .from("push_subscriptions")
    .select("*")
    .in("user_id", userIds)
    .eq("enabled", true);

  if (subscriptionsError) throw subscriptionsError;

  const subscriptionsByUser = groupSubscriptionsByUser((subscriptions ?? []) as PushSubscriptionRow[]);
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const notification of dueReminders) {
    const userSubscriptions = subscriptionsByUser.get(notification.reminder.user_id) ?? [];

    for (const subscription of userSubscriptions) {
      if (!subscription.enabled) continue;
      const inserted = await reserveNotification(supabase, notification, subscription);

      if (!inserted) {
        skipped += 1;
        continue;
      }

      const result = await sendReminderNotification(notification, subscription);

      if (result.ok) {
        sent += 1;
      } else {
        failed += 1;
      }

      await finalizeNotification(supabase, inserted.id, result);

      if (result.expired) {
        subscription.enabled = false;
        await supabase.from("push_subscriptions").update({ enabled: false }).eq("id", subscription.id).throwOnError();
      }
    }
  }

  return { ok: true, sent, skipped, failed };
}

export function deliverReminderPushNotificationsSoon(scope: DeliveryScope) {
  after(async () => {
    try {
      const result = await deliverReminderPushNotifications(scope);
      if (!result.ok) console.error("Reminder delivery failed", result.failed);
    } catch (error) {
      console.error("Immediate reminder push delivery failed", error);
    }
  });
}

export async function sendTestPushNotification(subscription: Json, slovak = false) {
  if (!vapidPublicKey || !vapidPrivateKey) {
    return { ok: false, error: "VAPID klíče nejsou nakonfigurované.", expired: false };
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  try {
    await webpush.sendNotification(toWebPushSubscription(subscription), JSON.stringify({
      title: slovak ? "Testovacia pripomienka" : "Testovací připomínka",
      body: slovak ? "Push notifikácie vo Vehile fungujú." : "Push notifikace ve Vehilo fungují.",
      url: "/reminders",
    }));

    return { ok: true, error: null, expired: false };
  } catch (error) {
    const statusCode = getStatusCode(error);

    return {
      ok: false,
      error: error instanceof Error ? error.message : "Testovací push notifikaci se nepodařilo odeslat.",
      expired: statusCode === 404 || statusCode === 410,
    };
  }
}

type ReminderNotification = {
  reminder: ReminderRow;
  vehicle: VehicleRow;
  kind: NotificationKind;
  notificationKey: string;
  title: string;
  body: string;
};

function buildReminderNotification(reminder: ReminderRow, vehicle: VehicleRow | undefined, slovak: boolean): ReminderNotification | null {
  if (!vehicle || vehicle.user_id !== reminder.user_id) {
    return null;
  }

  const status = calculateReminderStatus(reminder, vehicle);

  if (status !== "due_soon" && status !== "overdue") {
    return null;
  }

  const dueDate = reminder.next_due_date ?? reminder.due_date;
  const dueMileage = reminder.next_due_mileage;
  const locale = slovak ? "sk-SK" : "cs-CZ";
  const detail = [
    dueDate ? `termín ${formatDate(dueDate, locale)}` : null,
    dueMileage != null ? `${dueMileage.toLocaleString(locale)} km` : null,
  ].filter(Boolean).join(", ");

  return {
    reminder,
    vehicle,
    kind: status,
    notificationKey: `${status}:${dueDate ?? "no-date"}:${dueMileage ?? "no-mileage"}`,
    title: slovak
      ? status === "overdue" ? "Pripomienka je po termíne" : "Pripomienka sa blíži"
      : status === "overdue" ? "Připomínka je po termínu" : "Připomínka se blíží",
    body: `${vehicle.name}: ${reminder.title}${detail ? ` (${detail})` : ""}`,
  };
}

function calculateReminderStatus(reminder: ReminderRow, vehicle: VehicleRow) {
  return calculateStatus({
    dueDate: reminder.next_due_date ?? reminder.due_date,
    dueMileage: reminder.next_due_mileage,
    currentMileage: Number(vehicle.current_mileage ?? 0),
    notifyBeforeDays: reminder.notify_before_days,
    notifyBeforeKm: reminder.notify_before_km,
  });
}

async function updateReminderStatuses(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  reminders: ReminderRow[],
  vehiclesById: Map<string, VehicleRow>,
) {
  await Promise.all(reminders.map((reminder) => {
    const vehicle = vehiclesById.get(reminder.vehicle_id);

    if (!vehicle || vehicle.user_id !== reminder.user_id) {
      return null;
    }

    const status = calculateReminderStatus(reminder, vehicle);

    if (status === reminder.status) {
      return null;
    }

    return supabase.from("reminders").update({ status }).eq("id", reminder.id).eq("status", reminder.status).throwOnError();
  }));
}

function groupSubscriptionsByUser(subscriptions: PushSubscriptionRow[]) {
  const map = new Map<string, PushSubscriptionRow[]>();

  for (const subscription of subscriptions) {
    const list = map.get(subscription.user_id) ?? [];
    list.push(subscription);
    map.set(subscription.user_id, list);
  }

  return map;
}

async function reserveNotification(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  notification: ReminderNotification,
  subscription: PushSubscriptionRow,
) {
  const { data, error } = await supabase
    .from("reminder_push_notifications")
    .insert({
      user_id: notification.reminder.user_id,
      reminder_id: notification.reminder.id,
      push_subscription_id: subscription.id,
      notification_key: notification.notificationKey,
    })
    .select("id")
    .single();

  if (!error) return data;
  if (error.code !== "23505") throw error;

  // Claim only a confirmed failure. A null error means pending or already sent.
  const retry = await supabase.from("reminder_push_notifications")
    .update({ error: null, sent_at: new Date().toISOString() })
    .eq("reminder_id", notification.reminder.id)
    .eq("push_subscription_id", subscription.id)
    .eq("notification_key", notification.notificationKey)
    .eq("success", false)
    .not("error", "is", null)
    .select("id")
    .maybeSingle();
  if (retry.error) throw retry.error;
  return retry.data;
}

export async function sendReminderNotification(notification: Pick<ReminderNotification, "title" | "body">, subscription: PushSubscriptionRow, url = "/reminders") {
  try {
    await webpush.sendNotification(toWebPushSubscription(subscription.subscription), JSON.stringify({
      title: notification.title,
      body: notification.body,
      url,
    }), { timeout: 6000 });

    return { ok: true, error: null, expired: false };
  } catch (error) {
    const statusCode = getStatusCode(error);

    return {
      ok: false,
      error: error instanceof Error ? error.message : "Push notifikaci se nepodařilo odeslat.",
      expired: statusCode === 404 || statusCode === 410,
    };
  }
}

async function finalizeNotification(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  id: string,
  result: { ok: boolean; error: string | null },
) {
  await supabase
    .from("reminder_push_notifications")
    .update({ success: result.ok, error: result.error })
    .eq("id", id)
    .throwOnError();
}

function toWebPushSubscription(value: Json): PushSubscription {
  if (!isRecord(value) || typeof value.endpoint !== "string" || !isRecord(value.keys)) {
    throw new Error("Uložená push subscription nemá platný formát.");
  }

  const p256dh = value.keys.p256dh;
  const auth = value.keys.auth;

  if (typeof p256dh !== "string" || typeof auth !== "string") {
    throw new Error("Uložená push subscription nemá platné klíče.");
  }

  return {
    endpoint: value.endpoint,
    keys: { p256dh, auth },
  };
}

function getStatusCode(error: unknown) {
  return isRecord(error) && typeof error.statusCode === "number" ? error.statusCode : null;
}

function formatDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(`${date}T00:00:00.000Z`));
}

function isRecord(value: unknown): value is Record<string, Json> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
