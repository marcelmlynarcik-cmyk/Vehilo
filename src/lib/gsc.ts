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
  updatedAt?: string;
  previous?: { startDate: string; endDate: string; totals: Row | null };
  daily?: { date: string; clicks: number; impressions: number }[];
  inspections?: { url: string; verdict: string; reason: string; crawled: string | null }[];
};

export class SiteMissing extends Error {}

export async function getReport(token: string, urls: string[] = []): Promise<Report> {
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
  const previous = { startDate: day(58), endDate: day(31) };
  async function rows(dimensions: string[], range = period): Promise<Row[]> {
    const data = await google(api + "/" + encodeURIComponent(site!) + "/searchAnalytics/query", {
      method: "POST", headers,
      body: JSON.stringify({ ...range, dimensions, type: "web", rowLimit: 100 }),
    });
    return data.rows ?? [];
  }
  const [total, queries, pages, prior, days] = await Promise.all([
    rows([]), rows(["query"]), rows(["page"]), rows([], previous), rows(["date"]),
  ]);
  const daily = Array.from({ length: 28 }, (_, i) => {
    const date = day(30 - i);
    const row = days.find(item => item.keys?.[0] === date);
    return { date, clicks: row?.clicks ?? 0, impressions: row?.impressions ?? 0 };
  });

  async function inspect(url: string) {
    try {
      const data = await google("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
        method: "POST", headers,
        body: JSON.stringify({ inspectionUrl: url, siteUrl: site, languageCode: "cs-CZ" }),
      });
      const index = data.inspectionResult?.indexStatusResult;
      return {
        url, verdict: String(index?.verdict ?? "UNKNOWN"),
        reason: String(index?.coverageState ?? ""), crawled: index?.lastCrawlTime ? String(index.lastCrawlTime) : null,
      };
    } catch {
      return { url, verdict: "UNKNOWN", reason: "Kontrola se nezdařila", crawled: null };
    }
  }
  const inspections = await Promise.all(urls.map(inspect));
  return {
    site, ...period, totals: total[0] ?? null, queries, pages, daily, inspections,
    previous: { ...previous, totals: prior[0] ?? null }, updatedAt: new Date().toISOString(),
  };
}
