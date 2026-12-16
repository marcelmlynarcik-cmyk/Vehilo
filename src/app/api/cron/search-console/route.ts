import { isAdminEmail } from "@/lib/admin";
import { refreshReport } from "@/lib/gsc-refresh";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return new Response(null, { status: 401 });
  }
  const db = getSupabaseAdminClient();
  if (!db) return new Response(null, { status: 503 });
  const { data } = await db.from("gsc_connections").select("admin_id");
  if (!data) return new Response(null, { status: 503 });

  const results = await Promise.allSettled(data.map(async ({ admin_id }) => {
    const { data, error } = await db.auth.admin.getUserById(admin_id);
    if (error) throw error;
    if (!isAdminEmail(data.user.email)) return;
    await refreshReport(db, admin_id);
  }));
  const failed = results.filter(result => result.status === "rejected").length;
  return Response.json({ failed }, { status: failed ? 502 : 200 });
}
