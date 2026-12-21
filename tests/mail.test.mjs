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
