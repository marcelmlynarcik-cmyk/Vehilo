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
  assert.deepEqual(requests, [[], ["query"], ["page"]]);
  assert.equal(report.totals.clicks, 20);
  assert.deepEqual(report.pages, []);
});

test("unrelated Google properties never receive analytics requests", async t => {
  const mock = t.mock.method(globalThis, "fetch", async () => Response.json({ siteEntry: [{ siteUrl: "https://other.invalid/" }] }));
  await assert.rejects(getReport("fake"), SiteMissing);
  assert.equal(mock.mock.callCount(), 1);
});
