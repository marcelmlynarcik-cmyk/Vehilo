import "server-only";
import sitemap from "@/app/sitemap";
import { exchange, getReport, seal, unseal } from "@/lib/gsc";
import type { getSupabaseAdminClient } from "@/lib/supabase/admin";

export function inspectionUrls() {
  return sitemap().map(({ url }) => url);
}

export async function refreshReport(db: NonNullable<ReturnType<typeof getSupabaseAdminClient>>, id: string) {
  const table = db.from("gsc_connections");
  const { data } = await table.select("encrypted_token").eq("admin_id", id).single();
  if (!data) throw new Error("Missing connection");
  const grant = await exchange({
    grant_type: "refresh_token",
    refresh_token: unseal(data.encrypted_token, id),
  });
  const report = await getReport(grant.access_token, inspectionUrls());
  const { error } = await table.update({
    report,
    ...(grant.refresh_token ? { encrypted_token: seal(grant.refresh_token, id) } : {}),
  }).eq("admin_id", id).select("admin_id").single();
  if (error) throw new Error("Report update failed");
}
