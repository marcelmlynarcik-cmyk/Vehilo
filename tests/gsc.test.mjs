import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

process.env.GSC_CLIENT_SECRET = "unit-test-only";
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === "server-only") return { shortCircuit: true, url: "data:text/javascript,export {}" };
    if (name === "@/lib/site") return { shortCircuit: true, url: new URL("../src/lib/site.ts", import.meta.url).href };
    return next(name, context);
  },
});
const { seal, unseal, getReport, SiteMissing, serviceReport, withHistory } = await import("../src/lib/gsc.ts");
hooks.deregister();

test("encrypted grants are bound to one admin and pending OAuth state", () => {
  const grant = seal("test-token", "admin:state");
  assert.equal(unseal(grant, "admin:state"), "test-token");
  assert.throws(() => unseal(grant, "other:state"));
  assert.throws(() => unseal(grant, "admin:other"));
});

test("only Vehilo is queried and totals cover 28 days independently of top five", async t => {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (!init.body) return Response.json({ siteEntry: [{ siteUrl: "https://other.invalid/" }, { siteUrl: "sc-domain:vehilo.eu" }] });
    assert.ok(url.includes("sc-domain%3Avehilo.eu/"));
    const body = JSON.parse(init.body);
    requests.push(body.dimensions);
    assert.equal(Date.parse(body.endDate) - Date.parse(body.startDate), 27 * 86400000);
    return Response.json(body.dimensions.length ? {} : { rows: [{ clicks: 20 }] });
  });
  const report = await getReport("fake");
  assert.deepEqual(requests, [[], ["query"], ["page"], [], ["date"]]);
  assert.equal(report.totals.clicks, 20);
  assert.deepEqual(report.pages, []);
});

test("unrelated Google properties never receive analytics requests", async t => {
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({ siteEntry: [{ siteUrl: "https://other.invalid/" }] }));
  await assert.rejects(getReport("fake"), SiteMissing);
  assert.equal(mock.mock.callCount(), 1);
});

test("comparison periods are adjacent and a failed inspection stays unknown", async t => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (!init.body) return Response.json({ siteEntry: [{ siteUrl: "sc-domain:vehilo.eu" }] });
    const body = JSON.parse(init.body);
    if (body.inspectionUrl) {
      assert.equal(body.siteUrl, "sc-domain:vehilo.eu");
      if (body.inspectionUrl.endsWith("/missing")) return new Response(null, { status: 429 });
      return Response.json({ inspectionResult: { indexStatusResult: { verdict: "PASS" } } });
    }
    return Response.json(body.dimensions[0] === "date" ?
      { rows: [{ keys: [body.endDate], clicks: 2, impressions: 9 }] } : {});
  });
  const result = await getReport("fake", ["https://www.vehilo.eu/", "https://www.vehilo.eu/missing"]);
  assert.equal(Date.parse(result.startDate) - Date.parse(result.previous.endDate), 86400000);
  assert.equal(result.daily.length, 28);
  assert.equal(result.daily[0].date, result.startDate);
  assert.equal(result.daily[0].clicks, 0);
  assert.equal(result.daily[27].impressions, 9);
  assert.equal(result.previous.totals, null);
  assert.deepEqual(result.inspections.map(i => i.verdict), ["PASS", "UNKNOWN"]);
});

test("failed analytics requests reject the refresh instead of generating empty totals", async t => {
  t.mock.method(globalThis, "fetch", async (_, init) => init.body ?
    new Response(null, { status: 403 }) : Response.json({ siteEntry: [{ siteUrl: "sc-domain:vehilo.eu" }] }));
  await assert.rejects(getReport("fake"), /Google request failed/);
});

test("production federation uses short-lived read-only credentials for Search Console", async t => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.startsWith("https://sts.googleapis.com/")) {
      assert.equal(init.body.get("subject_token"), "fake-vercel");
      assert.match(init.body.get("audience"), /vehilo-vercel\/providers\/vercel$/);
      return Response.json({ access_token: "fake-sts" });
    }
    if (url.startsWith("https://iamcredentials.googleapis.com/")) {
      assert.equal(init.headers.Authorization, "Bearer fake-sts");
      assert.deepEqual(JSON.parse(init.body), {
        scope: ["https://www.googleapis.com/auth/webmasters.readonly"], lifetime: "600s",
      });
      return Response.json({ accessToken: "fake-read" });
    }
    assert.equal(init.headers.Authorization, "Bearer fake-read");
    if (url.includes("urlInspection")) return Response.json({ inspectionResult: { indexStatusResult: { verdict: "NEUTRAL" } } });
    return Response.json(init.body ? {} : { siteEntry: [{ siteUrl: "sc-domain:vehilo.eu" }] });
  });
  const result = await serviceReport(async () => "fake-vercel", ["https://www.vehilo.eu/"]);
  assert.equal(result.source, "service");
  assert.equal(result.inspections[0].verdict, "NEUTRAL");
  assert.ok(!JSON.stringify(result).includes("fake-"));
});

test("federation errors identify the failed stage without exposing credentials", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  await assert.rejects(serviceReport(async () => "fake", []), { stage: "sts" });
  await assert.rejects(serviceReport(async () => { throw new Error("private"); }, []),
    { stage: "oidc", message: "Search Console federation failed" });
});

test("sitemap diagnostics use the selected property and isolate Google failures", async t => {
  let response = { sitemap: [
    { path: "https://www.vehilo.eu/other.xml" },
    { path: "https://www.vehilo.eu/sitemap.xml", lastDownloaded: "2026-12-20T10:00:00Z",
      warnings: "2", errors: "1", contents: [{type:"image", submitted:"40"}, {type:"web", submitted:"15"}] },
  ] };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("/sitemaps")) {
      assert.ok(url.endsWith("/sc-domain%3Avehilo.eu/sitemaps"));
      assert.equal(init.body, undefined);
      return response ? Response.json(response) : new Response(null, {status:503});
    }
    return Response.json(init.body ? { rows: [{ clicks: 4 }] } : { siteEntry: [{siteUrl:"sc-domain:vehilo.eu"}] });
  });
  assert.deepEqual((await getReport("fixture")).sitemap, {
    status:"processed", downloaded:"2026-12-20T10:00:00Z", submitted:15, errors:1, warnings:2,
  });
  response = {};
  assert.equal((await getReport("fixture")).sitemap.status, "missing");
  response = null;
  const report = await getReport("fixture");
  assert.equal(report.sitemap.status, "unavailable");
  assert.equal(report.totals.clicks, 4);
});

test("index history imports the last report and replaces same-day checks", () => {
  const snapshot = (day, verdict) => ({site:"sc-domain:vehilo.eu", updatedAt:day+"T10:00:00Z",
    inspections:[{verdict:"PASS"},{verdict}]});
  const first = withHistory(snapshot("2026-12-22","UNKNOWN"),snapshot("2026-12-21","NEUTRAL"));
  assert.equal(first.history[1].unknown,1);
  const next = withHistory(snapshot("2026-12-22","PASS"),first);
  assert.deepEqual(next.history.map(h=>h.indexed),[1,2]);
});
