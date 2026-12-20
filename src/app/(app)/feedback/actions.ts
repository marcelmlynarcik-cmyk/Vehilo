"use server";

import { isCategory } from "@/lib/feedback";
import { feedbackImage } from "@/lib/feedback-image";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function submitFeedback(form: FormData) {
  const client = await getSupabaseServerClient();
  const user = client && (await client.auth.getUser()).data.user;
  if (!user) return "login";
  const db = getSupabaseAdminClient();
  if (!db) return "failed";
  const id = form.get("id");
  const category = form.get("category");
  const text = form.get("message");
  if (typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ||
      !isCategory(category) || typeof text !== "string" || !text.trim() || text.length > 3000) return "invalid";

  const { count, error } = await db.from("feedback").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).neq("id", id).gte("created_at", new Date(Date.now() - 3600000).toISOString());
  if (error || count == null) return "failed";
  if (count >= 5) return "limit";

  const file = form.get("image");
  const image = file instanceof File ? await feedbackImage(file) : null;
  if (file !== null && !image) return "image";

  const report = { id, user_id: user.id, category, message: text.trim(), image };
  const result = await db.from("feedback").insert(report);
  if (!result.error) return "saved";
  // A retry after a lost response must match this user's original submission.
  if (result.error.code === "23505") {
    const { data } = await db.from("feedback").select("category,message,image").eq("id", id)
      .eq("user_id", user.id).maybeSingle();
    if (data?.category === category && data.message === report.message && data.image === image) return "saved";
  }
  return "failed";
}
