import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

function worker(status) {
  const handlers = {};
  const writes = [];
  const origin = "https://fixture.invalid";
  vm.runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    self: { location: { origin }, addEventListener(name, fn) { handlers[name] = fn; } },
    URL,
    caches: {
      match: async () => undefined,
      open: async () => ({ put: async request => writes.push(request.url) }),
    },
    fetch: async () => new Response("asset", { status }),
  });
  return {
    writes,
    async get(path) {
      let response;
      handlers.fetch({
        request: new Request(new URL(path, origin)),
        respondWith(value) { response = value; },
      });
      return response;
    },
  };
}

test("PWA never stores transient failures, private routes or signed photos", async () => {
  for (const status of [404, 503, 206]) {
    const sw = worker(status);
    assert.equal((await sw.get("/_next/static/chunk.js")).status, status);
    assert.deepEqual(sw.writes, []);
  }
  const sw = worker(200);
  assert.equal(await sw.get("/dashboard?_rsc=abc"), undefined);
  assert.equal(await sw.get("https://storage.invalid/logo/photo?token=demo"), undefined);
  await sw.get("/_next/static/chunk.js");
  assert.deepEqual(sw.writes, ["https://fixture.invalid/_next/static/chunk.js"]);
});
