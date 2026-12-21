import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { predictions } from "@/lib/calculations/predictions";
import { smartMessages } from "@/lib/calculations/alert-messages";
import { sendReminderNotification } from "@/lib/push/reminder-delivery";
import { pragueDay, reportMessage, shiftMonth } from "@/lib/calculations/monthly";
import type { GarageData } from "@/types/domain";

// Called by the daily job after reminder delivery has configured VAPID.
export async function deliverSmartAlerts(now = new Date()) {
  const day = pragueDay(now);
  const smart = await deliverBatch(null).catch(() => ({ sent: 0, failed: 1 }));
  if (!day.endsWith("-01")) return smart;
  const monthly = await deliverBatch(shiftMonth(day.slice(0,7), -1)).catch(() => ({ sent: 0, failed: 1 }));
  return { sent: smart.sent + monthly.sent, failed: smart.failed + monthly.failed };
}

async function deliverBatch(month: string | null) {
  const db = getSupabaseAdminClient();
  if (!db) throw new Error("Missing admin client");
  const totals = { sent: 0, failed: 0 };
  let cursor = "";
  while (true) {
    let query = db.from("profiles").select("*").eq(month ? "monthly_push" : "smart_push", true).order("id").limit(50);
    if (cursor) query = query.gt("id", cursor);
    const { data: profiles } = await query.throwOnError();
    for (const profile of profiles) {
      const user = profile.id;
      cursor = user;
      try {
        const { data: devices } = await db.from("push_subscriptions").select("*")
          .eq("user_id", user).eq("enabled", true).throwOnError();
        if (!devices.length) continue;
        async function rows(table: "vehicles" | "expenses" | "service_entries" | "energy_entries" | "reminders") {
          const result = [];
          for (let start = 0; ; start += 500) {
            const { data } = await db!.from(table).select("*").eq("user_id", user)
              .order("id").range(start, start + 499).throwOnError();
            result.push(...data);
            if (data.length < 500) return result;
          }
        }
        const [vehicles, expenses, energyEntries, serviceEntries, reminders] = await Promise.all([
          rows("vehicles"), rows("expenses"), rows("energy_entries"), rows("service_entries"), rows("reminders"),
        ]);
        const garage = { profile, vehicles, expenses, energyEntries, serviceEntries, reminders, documents: [] } as GarageData;
        const messages = month ? reportMessage(garage, month) : predictions(garage).flatMap(f => smartMessages(f, garage.profile));
        if (!messages.length) continue;
        for (const device of devices) {
          const scope = { user_id: user, channel: device.id };
          // Only the worker that inserted a key may announce it.
          const { data: claimed } = await db.from("smart_alert_events")
            .upsert(messages.map(m => ({ ...scope, alert_key: m.key })), { ignoreDuplicates: true })
            .select("alert_key").throwOnError();
          if (!claimed.length) continue;
          const body = claimed.length === 1 ? messages.find(m => m.key === claimed[0].alert_key)!.body
            : (profile.language === "sk" ? "Nové upozornenia v garáži" : "Nová upozornění v garáži") + " (" + claimed.length + ")";
          const result = await sendReminderNotification({ title: "Vehilo", body }, device, month ? "/statistics?month=" + month + "#monthly" : "/predictions");
          if (result.ok) totals.sent++;
          else {
            totals.failed++;
            if (result.expired) await db.from("push_subscriptions").update({ enabled: false })
              .eq("user_id", user).eq("id", device.id).throwOnError();
            await db.from("smart_alert_events").delete().match(scope)
              .in("alert_key", claimed.map(c => c.alert_key)).throwOnError();
          }
        }
      } catch {
        totals.failed++;
      }
    }
    if (profiles.length < 50) return totals;
  }
}
