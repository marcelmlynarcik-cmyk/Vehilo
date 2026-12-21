import "server-only";
import nodemailer from "nodemailer";
import type { User } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { welcomeContent } from "@/lib/welcome";

export async function mail(to: string, name: string | null, language: string, mode: "verify" | "test" | "welcome") {
  return sendContent(to, welcomeContent(name, language), mode);
}

export async function sendContent(to: string, content: ReturnType<typeof welcomeContent>, mode: "verify" | "test" | "welcome" | "report", attachments: { cid: string; content: Buffer; filename: string }[] = []) {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_PORT } = process.env;
  if (host !== "smtp.forpsi.com" || SMTP_PORT !== "465" || user !== "info@vehilo.eu" || !pass) return "config";
  try {
    const transport = nodemailer.createTransport({
      host, port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    if (mode === "verify") {
      await transport.verify();
      return "verified";
    }
    if (mode === "test") content.subject = "[TEST] " + content.subject;
    const sent = await transport.sendMail({ from: { name: "Vehilo", address: user }, to: { name: "", address: to }, ...content, attachments });
    return sent.accepted.length ? "accepted" : "failed";
  } catch (error) {
    return (error as {code?: string})?.code === "EAUTH" ? "auth" : "failed";
  }
}

export async function welcomeNewUser(user: User, locale: string) {
  const age = Date.now() - Date.parse(user.created_at);
  if (!user.email || !user.email_confirmed_at || !(age >= -60000 && age <= 300000)) return;
  const db = getSupabaseAdminClient();
  if (!db) return;
  // Claim before SMTP. Never replay a delivery whose acknowledgement might have been lost.
  const claim = await db.from("welcome_emails").insert({ user_id: user.id });
  if (claim.error) {
    if (claim.error.code !== "23505") console.warn("Welcome claim failed");
    return;
  }
  const meta = user.user_metadata;
  const name = meta.full_name ?? meta.name;
  const result = await mail(user.email, typeof name === "string" ? name : null, locale, "welcome");
  const status = result === "accepted" ? "accepted" : "failed";
  if (status === "failed") console.warn("Welcome SMTP", result);
  await db.from("welcome_emails").update({ status }).eq("user_id", user.id);
}
