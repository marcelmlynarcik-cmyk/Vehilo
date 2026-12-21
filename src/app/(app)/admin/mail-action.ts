"use server";

import { testMonthlyEmail } from "@/lib/monthly-email";
import { requireAdmin } from "@/lib/admin";
import { mail } from "@/lib/mail";
import { getTranslator } from "@/lib/i18n/server";

export async function checkMail(_: string, form: FormData) {
  const admin = await requireAdmin();
  if (!admin.email) return "failed";
  if (form.get("mode") === "report" && admin.userId) {
    return testMonthlyEmail(admin.userId).catch(() => "failed");
  }
  const t = await getTranslator();
  return mail(admin.email, null, t.locale === "sk-SK" ? "sk" : "cs", form.get("mode") === "test" ? "test" : "verify");
}
