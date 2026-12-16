import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdminState } from "@/lib/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { publicSiteUrl } from "@/lib/site";
import { callback, clientId, configured, exchange, getReport, scope, seal, SiteMissing, unseal } from "@/lib/gsc";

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
  const post = request.method === "POST";
  if (post && request.headers.get("origin") !== publicSiteUrl) return new Response(null, { status: 403 });
  const admin = await getCurrentAdminState();
  if (!admin.isAdmin || !admin.userId) return new Response(null, { status: 403 });
  const id = admin.userId;
  const db = getSupabaseAdminClient();
  if (!db) return finish("failed");
  const table = db.from("gsc_connections");
  try {
    const action = post ? (await request.formData()).get("action") : null;
    if (action === "disconnect") {
      const { error } = await table.delete().eq("admin_id", id);
      return finish(error ? "failed" : "removed");
    }
    if (!configured) return finish("failed");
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

    let access: string;
    let encrypted: string;
    if (!post) {
      const params = request.nextUrl.searchParams;
      const state = params.get("state");
      const pending = request.cookies.get(cookie)?.value;
      if (!pending || !state) return finish("failed");
      const verifier = unseal(pending, id + ":" + state);
      const code = params.get("code");
      if (!code) return finish("cancelled");
      const grant = await exchange({ code, code_verifier: verifier, grant_type: "authorization_code", redirect_uri: callback });
      if (!grant.refresh_token) return finish("failed");
      encrypted = seal(grant.refresh_token, id);
      access = grant.access_token;
    } else if (action === "refresh") {
      const { data } = await table.select("encrypted_token").eq("admin_id", id).single();
      if (!data) return finish("failed");
      encrypted = data.encrypted_token;
      const grant = await exchange({ grant_type: "refresh_token", refresh_token: unseal(encrypted, id) });
      access = grant.access_token;
      if (grant.refresh_token) encrypted = seal(grant.refresh_token, id);
    } else return new Response(null, { status: 400 });

    const report = await getReport(access);
    const result = post
      ? await table.update({ encrypted_token: encrypted, report }).eq("admin_id", id).select("admin_id").single()
      : await table.upsert({ admin_id: id, encrypted_token: encrypted, report });
    return finish(result.error ? "failed" : "ok");
  } catch (error) {
    return finish(error instanceof SiteMissing ? "missing" : "failed");
  }
}

export { handle as GET, handle as POST };
