import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === "@/lib/supabase/server") return { shortCircuit: true, url: "data:text/javascript,export const getSupabaseServerClient=async()=>globalThis.profileClient" };
    if (name === "next/cache") return { shortCircuit: true, url: "data:text/javascript,export function revalidatePath(){}" };
    if (name === "@/lib/data/garage-read") return { shortCircuit: true, url: new URL("../src/lib/data/garage-read.ts", import.meta.url).href };
    return next(name, context);
  },
});
const { updatePreferences } = await import("../src/app/(app)/settings/actions.ts");
hooks.deregister();

function mockProfile(results) {
  const writes = [];
  globalThis.profileClient = {
    auth: { getUser: async () => ({ data: { user: { id: "owner", email: "owner@example.com" } } }) },
    from(table) { assert.equal(table, "profiles"); return this; },
    upsert(payload, options) {
      assert.equal(options.onConflict, "id");
      writes.push(structuredClone(payload));
      return this;
    },
    select() { return this; },
    abortSignal() { return this; },
    single() { return this; },
    retry() { return Promise.resolve(results.shift()); },
  };
  return writes;
}

test("first save retries a lost reply using the same verified profile and preferences", async () => {
  const writes = mockProfile([{ status: 0 }, { status: 201, data: { id: "owner" } }]);
  const form = new FormData();
  form.set("id", "other");
  form.set("email", "other@example.com");
  form.set("name", " Eva ");
  form.set("currency", "EUR");
  form.set("language", "sk");
  assert.equal((await updatePreferences(form)).error, "");
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[0], writes[1]);
  assert.equal(writes[0].id, "owner");
  assert.equal(writes[0].email, "owner@example.com");
  assert.equal(writes[0].name, "Eva");
  assert.equal(writes[0].currency, "EUR");
  assert.equal(writes[0].language, "sk");
});

test("denied or unconfirmed saves never report success", async () => {
  for (const result of [{ status: 403, error: { message: "private" } }, { status: 200, data: null }]) {
    const writes = mockProfile([result]);
    const { error } = await updatePreferences(new FormData());
    assert.ok(error);
    assert.doesNotMatch(error, /private/);
    assert.equal(writes.length, 1);
  }
});

test("smart notifications require an explicit choice and a positive whole service limit", async () => {
  const writes = mockProfile([{ status: 200, data: { id: "owner" } }, { status: 200, data: { id: "owner" } }]);
  const form = new FormData();
  form.set("smart_push", "on");
  for (const key of ["email_present","monthly_present","monthly_email"]) form.set(key,"on");
  form.set("service_alert_limit", "-20");
  assert.ok((await updatePreferences(form)).error);
  assert.equal(writes.length, 0);
  form.set("service_alert_limit", "250");
  assert.equal((await updatePreferences(form)).error, "");
  assert.equal(writes[0].service_alert_limit, 250);
  assert.equal(writes[0].smart_push, true);
  assert.equal(writes[0].monthly_email, true);
  assert.equal(writes[0].monthly_push, false);
  form.delete("monthly_email");
  form.delete("smart_push");
  form.set("service_alert_limit", "");
  assert.equal((await updatePreferences(form)).error, "");
  assert.equal(writes[1].service_alert_limit, null);
  assert.equal(writes[1].smart_push, false);
  assert.equal(writes[1].monthly_email, false);
});
