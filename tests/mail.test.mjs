import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import nodemailer from "nodemailer";
import { welcomeContent } from "../src/lib/welcome.ts";
registerHooks({resolve(name, context, next) {
  if (name === "server-only") return { shortCircuit:true, url:"data:text/javascript,export {}" };
  if (name.startsWith("@/")) return { shortCircuit:true, url:new URL("../src/"+name.slice(2)+".ts",import.meta.url).href };
  return next(name,context);
}});
const { mail, welcomeNewUser } = await import("../src/lib/mail.ts");
test("welcome content escapes names and has both locales and a plain text link",()=>{
  const sk=welcomeContent("<img>", "sk");
  assert.match(sk.html,/&lt;img&gt;/);
  assert.match(sk.subject,/Vitaj/);
  assert.match(sk.text,/vehilo.eu\/vehicles\/new/);
  assert.match(welcomeContent(null,"cs").subject,/Vítej/);
});
test("verify does not send and repeated OAuth callbacks claim only one welcome",async t=>{
  Object.assign(process.env,{SMTP_HOST:"smtp.forpsi.com",SMTP_PORT:"465",SMTP_PASSWORD:"dummy",SMTP_USER:"info@vehilo.eu",NEXT_PUBLIC_SUPABASE_URL:"https://local.invalid",SUPABASE_SECRET_KEY:"dummy"});
  let claims=0;
  t.mock.method(globalThis,"fetch",async (_,init)=>{
    if(init.method==="POST" && claims++)return Response.json({code:"23505"},{status:409});
    return Response.json([]);
  });
  const sendMail=t.mock.fn(async()=>({accepted:["a@example.invalid"]}));
  t.mock.method(nodemailer,"createTransport",()=>({verify:async()=>true,sendMail}));
  const user={email:"a@example.invalid",id:"u",user_metadata:{},created_at:new Date().toISOString(),email_confirmed_at:"yes"};
  assert.equal(await mail(user.email,null,"cs","verify"),"verified");
  await welcomeNewUser({...user,email_confirmed_at:null},"sk");
  await welcomeNewUser({...user,created_at:"2020-01-01"},"sk");
  assert.equal(sendMail.mock.callCount(),0);
  assert.equal(claims,0);
  await Promise.all([welcomeNewUser(user,"sk"),welcomeNewUser(user,"sk")]);
  assert.equal(sendMail.mock.callCount(),1);
  assert.match(sendMail.mock.calls[0].arguments[0].subject,/Vitaj/);
});

const { monthlyContent, deliverReport } = await import("../src/lib/monthly-email.ts");
const january = new Date("2027-01-01T08:00Z");
const profile = { id:"u", language:"sk", monthly_email:true, email:"edited@example.invalid" };
const vehicle = { id:"v", status:"active", name:"Golfík <a>", currency:"EUR", current_mileage:5500 };
const expenses = ["2026-11-07","2026-12-01","2026-12-31"].map((date,i)=>({
  id:String(i), vehicle_id:"v", user_id:"u", date, mileage:4500+500*i, amount: i ? 50 : 120,
  currency:"EUR", category:"Servis", title:"Oprava",
}));
const garage = {profile,vehicles:[vehicle],expenses,serviceEntries:[],energyEntries:[],reminders:[]};
test("December report includes private inline image, costs, upcoming STK and safe text",async()=>{
  const reminder = {id:"r",vehicle_id:"v",title:"STK & <test>",category:"STK/MOT",status:"upcoming",due_date:"2027-01-12"};
  const r = await monthlyContent({...garage, reminders:[reminder]},january,async()=>Buffer.from("photo"));
  assert.equal(r.month,"2026-12");
  assert.match(r.content.html,/Golfík &lt;a&gt;/);
  assert.match(r.content.html,/STK &amp; &lt;test&gt;/);
  assert.match(r.content.html,/cid:vehicle-0@vehilo.eu/);
  assert.equal(r.attachments.length,1);
  assert.match(r.content.text,/-20,00/);
  assert.match(r.content.text,/500 km/);
  assert.match(r.content.text,/0,20/);
  assert.match(r.content.text,/statistics\?month=2026-12/);
  assert.equal(await monthlyContent({...garage,expenses:[]},january,async()=>undefined),null);
  const cs=await monthlyContent({...garage,profile:{language:"cs"}},january,async()=>{throw Error()});
  assert.match(cs.content.subject,/Měsíční/);
  assert.equal(cs.attachments.length,0);
});
test("monthly email requires consent, verified Auth address and one claim, independent admin test",async t=>{
  Object.assign(process.env,{SMTP_HOST:"smtp.forpsi.com",SMTP_PORT:"465",SMTP_PASSWORD:"dummy",SMTP_USER:"info@vehilo.eu"});
  const sendMail=t.mock.fn(async()=>({accepted:["verified@example.invalid"]}));
  t.mock.method(nodemailer,"createTransport",()=>({sendMail}));
  let claims=0;
  const tables={vehicles:[{...vehicle,photo_url:"other/vehicles/v/a.jpg"}],expenses};
  const db={
    auth:{admin:{getUserById:async()=>({data:{user:{id:"u",email_confirmed_at:"yes",email:"verified@example.invalid"}}})}},
    from(table){
      return {
        select(){return this},eq(k,v){assert.equal(k,"user_id");assert.equal(v,"u");return this},
        order(){return this},range(){return this},throwOnError(){return {data:tables[table]??[]}},
        insert(key){assert.deepEqual(key,{user_id:"u",month:"2026-12-01"});return {error:claims++?{code:"23505"}:null}},
        update(){return this},match(){return this},
      };
    },
  };
  assert.equal(await deliverReport(db,{...profile,monthly_email:false},january),"skipped");
  const results=await Promise.all([deliverReport(db,profile,january),deliverReport(db,profile,january)]);
  assert.deepEqual(results.sort(),["accepted","skipped"]);
  assert.equal(sendMail.mock.callCount(),1);
  assert.equal(sendMail.mock.calls[0].arguments[0].to.address,"verified@example.invalid");
  assert.equal(await deliverReport(db,profile,january,true),"accepted");
  assert.equal(claims,2);
});
