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
type SitemapStatus = {
  status: "pending" | "processed" | "missing" | "unavailable" | "unread";
  downloaded?: string;
  submitted?: number;
  errors?: number;
  warnings?: number;
};

export type Report = {
  sitemap?: SitemapStatus;
  history?: { day: string; indexed: number; total: number; unknown: number }[];
  source?: "service" | "oauth";
  fallbackStage?: string;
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

export function withHistory(current: Report, previous?: Report): Report {
  const history = [...(previous?.history ?? [])];
  for (const report of [previous, current]) {
    if (!report?.updatedAt || !report.inspections?.length || report.site !== current.site) continue;
    const day = report.updatedAt.slice(0, 10);
    if (history.at(-1)?.day === day) history.pop();
    history.push({
      day, total: report.inspections.length,
      indexed: report.inspections.filter(i => i.verdict === "PASS").length,
      unknown: report.inspections.filter(i => i.verdict === "UNKNOWN").length,
    });
  }
  return { ...current, history: history.slice(-90) };
}

async function sitemapStatus(endpoint: string, headers: HeadersInit): Promise<SitemapStatus> {
  try {
    const data = await google(endpoint, { headers });
    const map = data.sitemap?.find((item: { path: string }) => item.path === publicSiteUrl + "/sitemap.xml");
    if (!map) return { status: "missing" };
    const web = map.contents?.find((entry: { type: string }) => entry.type === "web");
    return {
      status: map.isPending ? "pending" : map.lastDownloaded ? "processed" : "unread",
      ...(map.lastDownloaded && { downloaded: String(map.lastDownloaded) }),
      ...(web?.submitted != null && { submitted: Number(web.submitted) }),
      errors: Number(map.errors ?? 0), warnings: Number(map.warnings ?? 0),
    };
  } catch {
    return { status: "unavailable" };
  }
}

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
  const [total, queries, pages, prior, days, sitemap] = await Promise.all([
    rows([]), rows(["query"]), rows(["page"]), rows([], previous), rows(["date"]),
    sitemapStatus(api + "/" + encodeURIComponent(site) + "/sitemaps", headers),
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
    site, ...period, totals: total[0] ?? null, queries, pages, daily, inspections, sitemap,
    previous: { ...previous, totals: prior[0] ?? null }, updatedAt: new Date().toISOString(),
  };
}

export const federationEnabled = process.env.VERCEL_ENV === "production";
const provider = "//iam.googleapis.com/projects/265852262160/locations/global/workloadIdentityPools/vehilo-vercel/providers/vercel";
const account = "vehiloseo@vehilo.iam.gserviceaccount.com";

export class FederationError extends Error {
  readonly stage: string;
  constructor(stage: string) {
    super("Search Console federation failed");
    this.stage = stage;
  }
}

export async function serviceReport(identity: () => Promise<string>, urls: string[]): Promise<Report> {
  let stage = "oidc";
  try {
    const subjectToken = await identity();
    if (!subjectToken) throw new FederationError(stage);
    stage = "sts";
    const federated = await google("https://sts.googleapis.com/v1/token", {
      method: "POST",
      body: new URLSearchParams({
        audience: provider,
        grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
        requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
        subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
        subject_token: subjectToken,
        scope: "https://www.googleapis.com/auth/cloud-platform",
      }),
    });
    if (!federated.access_token) throw new FederationError(stage);
    stage = "iam";
    const grant = await google(
      `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${account}:generateAccessToken`,
      {
        method: "POST",
        headers: { Authorization: "Bearer " + federated.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ scope: [scope], lifetime: "600s" }),
      },
    );
    if (!grant.accessToken) throw new FederationError(stage);
    stage = "search";
    const report = await getReport(grant.accessToken, urls);
    stage = "inspection";
    if (urls.length && report.inspections?.every(item => item.verdict === "UNKNOWN")) {
      throw new FederationError(stage);
    }
    return { ...report, source: "service" };
  } catch {
    throw new FederationError(stage);
  }
}
