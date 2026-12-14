import { deliverReminderPushNotifications } from "@/lib/push/reminder-delivery";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const started = Date.now();
  const result = await deliverReminderPushNotifications().catch(() => null);
  const summary = {
    event: "reminder-push",
    durationMs: Date.now() - started,
    ok: result?.ok ?? false,
    sent: result?.sent ?? null,
    skipped: result?.skipped ?? null,
    failed: result?.failed ?? null,
  };
  if (summary.ok) console.info(summary);
  else console.error(summary);
  if (!result) return Response.json({ ok: false }, { status: 500 });
  const status = result.ok ? 200 : 500;

  return Response.json(result, { status });
}
