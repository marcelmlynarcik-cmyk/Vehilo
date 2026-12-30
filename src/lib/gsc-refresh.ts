import "server-only";
import { getVercelOidcToken } from "@vercel/oidc";
import sitemap from "@/app/sitemap";
import { exchange, FederationError, federationEnabled, getReport, seal, serviceReport, unseal, withHistory, type Report } from "@/lib/gsc";
import type { getSupabaseAdminClient } from "@/lib/supabase/admin";

export function inspectionUrls() {
  return sitemap().map(({ url }) => url);
}

type AdminClient = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;

export async function refreshReport(db: AdminClient, id: string, serviceOnly = false) {
  const table = db.from("gsc_connections");
  const { data, error } = await table.select("encrypted_token, report").eq("admin_id", id).maybeSingle();
  if (error || (!data && !serviceOnly)) throw new Error("Missing connection");
  const previous = data?.report as Report | undefined;
  let fallbackStage: string | undefined;
  if (federationEnabled) {
    const report = await serviceReport(getVercelOidcToken, inspectionUrls()).catch(failure => {
      if (serviceOnly || !data?.encrypted_token || !(failure instanceof FederationError)) throw failure;
      fallbackStage = failure.stage;
      return null;
    });
    if (report) {
      // Preserve the existing encrypted OAuth grant until the owner removes it.
      const saved = data
        ? await table.update({ report: withHistory(report, previous) }).eq("admin_id", id).select("admin_id").single()
        : await table.insert({ admin_id: id, encrypted_token: "", report: withHistory(report) });
      if (saved.error) throw new Error("Report update failed");
      return;
    }
  }
  if (serviceOnly || !data?.encrypted_token) throw new Error("Missing credentials");
  const grant = await exchange({
    grant_type: "refresh_token",
    refresh_token: unseal(data.encrypted_token, id),
  });
  const report = await getReport(grant.access_token, inspectionUrls());
  const saved = await table.update({
    report: { ...withHistory(report, previous), source: "oauth", ...(fallbackStage ? { fallbackStage } : {}) },
    ...(grant.refresh_token ? { encrypted_token: seal(grant.refresh_token, id) } : {}),
  }).eq("admin_id", id).select("admin_id").single();
  if (saved.error) throw new Error("Report update failed");
}
