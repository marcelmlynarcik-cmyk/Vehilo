"use server";

import { revalidatePath } from "next/cache";
import { sendContent } from "@/lib/mail";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function changeShare(_: string, form: FormData) {
  const db = await getSupabaseServerClient();
  if (!db) return "failed";
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const op = field("op");
  const item = field("item");
  if (!["invite", "resend", "accept", "remove", "mode", "expense", "energy"].includes(op))
    return "invalid";
  const email = field("email").toLowerCase();
  if ((op === "invite" || op === "resend") && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))
    return "invalid";
  const payload = {
    email,
    share: field("share"),
    mode: field("mode"),
    date: field("date"),
    amount: field("amount"),
    km: field("km"),
    description: field("description"),
    category: field("category"),
    quantity: field("quantity"),
    full: field("full") === "on",
    kind: field("kind"),
  };
  const { data, error } = await db
    .rpc("family_change", { op, item, payload })
    .retry(false);
  if (error || !data) return "failed";
  if (data === "saved") revalidatePath("/(app)", "layout");
  if (data === "accepted" || data === "removed") {
    revalidatePath("/dashboard");
    revalidatePath("/vehicles");
  }
  revalidatePath("/family");
  if (data !== "invited") return data;
  const sk = field("lang") === "sk";
  const subject = sk
    ? "Pozvánka do rodinnej garáže Vehilo"
    : "Pozvánka do rodinné garáže Vehilo";
  const message = sk
    ? "Majiteľ vozidla ťa pozýva do svojej garáže. Prihlás sa cez Google touto e-mailovou adresou a v menu otvor Rodinnú garáž. Ak pozvanie nepoznáš, ignoruj ho."
    : "Majitel vozidla tě zve do své garáže. Přihlas se přes Google touto e-mailovou adresou a v nabídce otevři Rodinnou garáž. Pokud pozvání nepoznáváš, ignoruj ho.";
  const link = "https://www.vehilo.eu/family";
  const result = await sendContent(
    email,
    {
      subject,
      text: message + "\n" + link,
      html: `<div style="background:#07141e;color:white;font:16px/1.6 Arial;padding:24px">
    <img width="104" alt="Vehilo" style="background:white;padding:10px;border-radius:10px" src="https://www.vehilo.eu/mail/vehilo.png">
    <h2>${subject}</h2><p>${message}</p>
    <a style="display:inline-block;background:#34d7bb;color:#05221e;padding:12px 20px;border-radius:12px;font-weight:bold" href="${link}">Rodinná garáž →</a></div>`,
    },
    "report",
  ).catch(() => "failed");
  return result === "accepted" ? "invited" : "unsent";
}
