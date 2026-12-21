"use server";

import { requireAdmin } from "@/lib/admin";
import { mail } from "@/lib/mail";
import { getTranslator } from "@/lib/i18n/server";

export async function checkMail(_: string, form: FormData) {
  const admin = await requireAdmin();
  if (!admin.email) return "failed";
  const t = await getTranslator();
  return mail(admin.email, null, t.locale === "sk-SK" ? "sk" : "cs", form.get("mode") === "test" ? "test" : "verify");
}
