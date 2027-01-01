import { refreshReport, inspectionUrls } from "@/lib/gsc-refresh";
import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdminState } from "@/lib/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { publicSiteUrl } from "@/lib/site";
import { callback, clientId, configured, FederationError, federationEnabled, exchange, getReport, scope, seal, SiteMissing, unseal } from "@/lib/gsc";

const cookie = "vehilo-gsc";
const options = { httpOnly: true, secure: callback.startsWith("https:"), sameSite: "lax" as const, path: new URL(callback).pathname };

function finish(status: string) {
  const response = NextResponse.redirect(publicSiteUrl + "/admin?gsc=" + status + "#seo", 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.cookies.set(cookie, "", { ...options, maxAge: 0 });
  return response;
}

async function handle(request: NextRequest) {
  function complete(status: string) {
    if (request.method === "POST" && request.headers.get("accept") === "application/json") {
      return NextResponse.json({ status }, { headers: { "Cache-Control": "no-store" } });
    }
    return finish(status);
  }
  const post = request.method === "POST";
  if (post && request.headers.get("origin") !== publicSiteUrl) return new Response(null, { status: 403 });
  const admin = await getCurrentAdminState();
  if (!admin.isAdmin || !admin.userId) return new Response(null, { status: 403 });
  const id = admin.userId;
  const db = getSupabaseAdminClient();
  if (!db) return complete("failed");
  const table = db.from("gsc_connections");
  try {
    const action = post ? (await request.formData()).get("action") : null;
    if (action === "disconnect") {
      const { error } = await table.delete().eq("admin_id", id);
      return complete(error ? "failed" : "removed");
    }
    if (action === "refresh" || (action === "service" && federationEnabled)) {
      await refreshReport(db, id, action === "service");
      return complete("ok");
    }
    if (!configured) return complete("failed");
    if (action === "connect") {
      const state = randomBytes(32).toString("base64url");
      const verifier = randomBytes(48).toString("base64url");
      const params = new URLSearchParams({
        client_id: clientId!, redirect_uri: callback, response_type: "code", scope,
        access_type: "offline", prompt: "consent select_account", state,
        code_challenge_method: "S256",
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      });
      const response = NextResponse.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + params, 303);
      response.cookies.set(cookie, seal(verifier, id + ":" + state), { ...options, maxAge: 600 });
      return response;
    }

    if (post) return new Response(null, { status: 400 });
    const params = request.nextUrl.searchParams;
    const state = params.get("state");
    const pending = request.cookies.get(cookie)?.value;
    if (!pending || !state) return complete("failed");
    const verifier = unseal(pending, id + ":" + state);
    const code = params.get("code");
    if (!code) return complete("cancelled");
    const grant = await exchange({ code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: callback });
    if (!grant.refresh_token) return complete("failed");
    const report = await getReport(grant.access_token, inspectionUrls());
    const result = await table.upsert({ admin_id: id, encrypted_token: seal(grant.refresh_token, id), report });
    return complete(result.error ? "failed" : "ok");
  } catch (error) {
    if (error instanceof FederationError) return complete(error.stage);
    return complete(error instanceof SiteMissing ? "missing" : "failed");
  }
}

export { handle as GET, handle as POST };
