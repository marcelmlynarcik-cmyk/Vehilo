"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { cleanRetiredFiles } from "@/lib/inactivity";

export async function deleteAccount(_: string, form: FormData) {
  const confirmation = String(form.get("confirmation") ?? "").trim().toLowerCase();
  if (!confirmation || form.get("intent") !== "delete") return "mismatch";
  const client = await getSupabaseServerClient();
  if (!client) return "failed";
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user?.email || !user.email_confirmed_at) return "session";
  if (confirmation !== user.email.toLowerCase()) return "mismatch";

  const result = await client.rpc("delete_own_account", { confirmation }).retry(false);
  if (result.error || result.data !== true) return "failed";
  after(async () => {
    const db = getSupabaseAdminClient();
    if (db) await cleanRetiredFiles(db, user.id).catch(() => console.warn("File cleanup deferred"));
  });
  await client.auth.signOut({ scope: "local" }).catch(() => null);
  redirect(form.get("language") === "sk" ? "/?auth=deleted-sk" : "/?auth=deleted");
}
