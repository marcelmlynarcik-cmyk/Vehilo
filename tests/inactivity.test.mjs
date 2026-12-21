import { test } from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(name, context, next) {
  if(name==="server-only") return {shortCircuit:true,url:"data:text/javascript,export {}"};
  if(name==="@/lib/admin") return {shortCircuit:true,url:"data:text/javascript,export const isAdminEmail=e=>e==='admin@example.invalid'"};
  if(name==="@/lib/mail") return {shortCircuit:true,url:"data:text/javascript,export const sendContent=async()=>globalThis.mailStatus"};
  if(name.startsWith("@/")) return {shortCircuit:true,url:new URL("../src/"+name.slice(2)+".ts",import.meta.url).href};
  return next(name,context);
}});
const { notice,processAccount }=await import("../src/lib/inactivity.ts");
const { GET }=await import("../src/app/api/cron/inactivity/route.ts");
const row={address:"user@example.invalid",stage:"first",uid:"test",seen:"2025-01-01",deadline:"2027-01-01",lang:"sk"};

test("admin excluded and unauthorized job refused",async()=>{
  assert.equal(await processAccount({}, {...row,address:"admin@example.invalid",stage:"delete"}),false);
  assert.equal((await GET(new Request("https://example.invalid"))).status,401);
});
test("no notice credit after SMTP refusal or lost claim",async()=>{
  const changes=[];
  let claimed=true;
  const db={from(){return this},eq(){return this},or(){return this},is(){return this},select(){return this},
    update(change){changes.push(change);return this},throwOnError(){return {data:claimed?[{}]:[]}}};
  globalThis.mailStatus="failed";
  await assert.rejects(processAccount(db,row));
  assert.equal(changes.length,1);
  assert.equal(changes[0].first_at,undefined);
  globalThis.mailStatus="accepted";
  claimed=false;
  assert.equal(await processAccount(db,row),false);
  claimed=true;
  assert.equal(await processAccount(db,row),true);
  assert.ok(changes.at(-1).first_at);
});
test("both deletion warnings include the date and export link in both languages",()=>{
  for (const stage of ["first","final"]) for(const lang of ["cs","sk"]) {
    const message=notice(stage,lang,row.deadline);
    assert.match(message.html,/2027/);
    assert.match(message.text,/settings#export/);
    assert.match(message.html,/dashboard/);
  }
});
