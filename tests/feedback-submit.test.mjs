import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  resolve(name, context, next) {
    const mocks = {
      "@/lib/supabase/server": "export const getSupabaseServerClient=async()=>globalThis.feedbackSession",
      "@/lib/supabase/admin": "export const getSupabaseAdminClient=()=>globalThis.feedbackDb",
      "@/lib/feedback-image": "export const feedbackImage=async()=>null",
    };
    if (Object.hasOwn(mocks, name)) return { shortCircuit: true, url: "data:text/javascript," + mocks[name] };
    if (name === "@/lib/feedback") return { shortCircuit: true, url: new URL("../src/lib/feedback.ts", import.meta.url).href };
    return next(name, context);
  },
});
const { submitFeedback } = await import("../src/app/(app)/feedback/actions.ts");
hooks.deregister();

test("a lost response can be retried only for the same owner and content", async () => {
  let user = null;
  let stored;
  let count = 0;
  globalThis.feedbackSession = { auth: { getUser: async () => ({ data: { user } }) } };
  globalThis.feedbackDb = {
    from(table) {
      assert.equal(table, "feedback");
      const filters = {};
      return {
        select() { return this; },
        eq(key, value) { filters[key] = value; return this; },
        neq() { return this; },
        gte() { return { count }; },
        insert(row) {
          if (stored) return { error: { code: "23505" } };
          stored = row;
          return { error: { code: "network" } };
        },
        maybeSingle() {
          return { data: filters.user_id === stored.user_id && filters.id === stored.id ? stored : null };
        },
      };
    },
  };
  const form = new FormData();
  form.set("id", crypto.randomUUID());
  form.set("user_id", "forged");
  form.set("category", "bug");
  form.set("message", "  ");
  assert.equal(await submitFeedback(form), "login");
  user = { id: "owner" };
  assert.equal(await submitFeedback(form), "invalid");
  form.set("message", "App failed");
  count = 5;
  assert.equal(await submitFeedback(form), "limit");
  count = 0;
  assert.equal(await submitFeedback(form), "failed");
  assert.equal(stored.user_id, "owner");
  assert.equal(await submitFeedback(form), "saved");
  user = { id: "other" };
  assert.equal(await submitFeedback(form), "failed");
  user = { id: "owner" };
  form.set("message", "Different");
  assert.equal(await submitFeedback(form), "failed");
});
