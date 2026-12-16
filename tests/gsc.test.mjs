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
const { seal, unseal, getReport, SiteMissing } = await import("../src/lib/gsc.ts");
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
