import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const mocks = {
  "next/cache": "export function revalidatePath() {}",
  "@/lib/mail": "export const sendContent=(...args)=>globalThis.mail(...args)",
  "@/lib/supabase/server": "export const getSupabaseServerClient=async()=>globalThis.familyDb",
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (Object.hasOwn(mocks, name))
      return { shortCircuit: true, url: "data:text/javascript," + mocks[name] };
    return next(name, context);
  },
});
const { changeShare } = await import("../src/app/(app)/family/actions.ts");
hooks.deregister();

function submit(op, data, lang = "sk") {
  const form = new FormData();
  const email = "driver@example.invalid";
  const share = op === "resend" ? "existing" : "";
  for (const [k,v] of Object.entries({ op, lang, email, share, item: "car" })) form.set(k,v);
  globalThis.familyDb = {
    rpc(name, args) {
      assert.equal(name, "family_change");
      assert.deepEqual([args.item,args.op,args.payload.share,args.payload.email], ["car",op,share,email]);
      return { retry(flag) { assert.equal(flag,false); return { data }; } };
    },
  };
  return changeShare("",form);
}

test("SMTP failure followed by a successful resend to the original address", async () => {
  const deliveries = [];
  globalThis.mail = async (address, content) => {
    deliveries.push([address,content.subject]);
    if (deliveries.length === 1) throw Error("SMTP unavailable");
    return "accepted";
  };
  assert.equal(await submit("invite","invited"),"unsent");
  assert.equal(await submit("resend","invited","cs"),"invited");
  assert.deepEqual(deliveries, [
    ["driver@example.invalid","Pozvánka do rodinnej garáže Vehilo"],
    ["driver@example.invalid","Pozvánka do rodinné garáže Vehilo"],
  ]);
});

test("rejected invites and resends never contact SMTP", async () => {
  let calls = 0;
  globalThis.mail = async () => { calls++; };
  assert.equal(await submit("invite","duplicate"),"duplicate");
  for (const result of ["denied","limit"])
    assert.equal(await submit("resend",result),result);
  assert.equal(calls,0);
});
