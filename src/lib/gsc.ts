import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { publicSiteUrl } from "@/lib/site";

export const clientId = process.env.GSC_CLIENT_ID?.trim();
const secret = process.env.GSC_CLIENT_SECRET?.trim();
export const configured = Boolean(clientId && secret);
export const callback = publicSiteUrl + "/api/admin/google/callback";
export const scope = "https://www.googleapis.com/auth/webmasters.readonly";

function key() {
  if (!secret) throw new Error("Missing configuration");
  return createHash("sha256").update("vehilo-gsc-v1:" + secret).digest();
}

export function seal(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(value), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal(value: string, context: string) {
  const data = Buffer.from(value, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString();
}

async function google(url: string, init: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Google request failed");
  return response.json();
}

export async function exchange(fields: Record<string, string>) {
  const data = await google("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId!, client_secret: secret!, ...fields }),
  });
  if (!data.access_token || (data.scope && !data.scope.split(" ").includes(scope))) throw new Error("Grant missing");
  return data;
}

type Row = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
export type Report = {
  site: string;
  startDate: string;
  endDate: string;
  totals: Row | null;
  queries: Row[];
  pages: Row[];
};

export class SiteMissing extends Error {}

export async function getReport(token: string): Promise<Report> {
  const api = "https://www.googleapis.com/webmasters/v3/sites";
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const sites = await google(api, { headers });
  const site = ["sc-domain:vehilo.eu", "https://www.vehilo.eu/", "https://vehilo.eu/"].find(
    url => sites.siteEntry?.some((s: { siteUrl: string; permissionLevel: string }) =>
      s.siteUrl === url && s.permissionLevel !== "siteUnverifiedUser"),
  );
  if (!site) throw new SiteMissing();
  const now = Date.now();
  const day = (offset: number) => new Date(now - offset * 86400000).toISOString().slice(0, 10);
  const period = { startDate: day(30), endDate: day(3) };
  async function rows(dimensions: string[]): Promise<Row[]> {
    const data = await google(api + "/" + encodeURIComponent(site!) + "/searchAnalytics/query", {
      method: "POST", headers,
      body: JSON.stringify({ ...period, dimensions, type: "web", rowLimit: 5 }),
    });
    return data.rows ?? [];
  }
  const [total, queries, pages] = await Promise.all([rows([]), rows(["query"]), rows(["page"])]);
  return { site, ...period, totals: total[0] ?? null, queries, pages };
}
