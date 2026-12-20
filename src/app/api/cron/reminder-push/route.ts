import { deliverSmartAlerts } from "@/lib/push/smart-delivery";
import { deliverReminderPushNotifications } from "@/lib/push/reminder-delivery";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const started = Date.now();
  const result = await deliverReminderPushNotifications().catch(() => null);
  const smart = result && process.env.VAPID_PRIVATE_KEY && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    ? await deliverSmartAlerts().catch(() => ({ sent: 0, failed: 1 })) : null;
  const summary = {
    smart,
    event: "reminder-push",
    durationMs: Date.now() - started,
    ok: !!result?.ok && !smart?.failed,
    sent: result?.sent ?? null,
    skipped: result?.skipped ?? null,
    failed: result?.failed ?? null,
  };
  if (summary.ok) console.info(summary);
  else console.error(summary);
  if (!result) return Response.json({ ok: false }, { status: 500 });
  const status = summary.ok ? 200 : 500;

  return Response.json({ ...result, smart, ok: summary.ok }, { status });
}
