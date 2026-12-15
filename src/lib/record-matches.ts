import type { getSupabaseServerClient } from "@/lib/supabase/server";
import { matchesRecord, type CompletionRecord } from "@/lib/reminder-match";

export async function recordMatches(
  client: NonNullable<Awaited<ReturnType<typeof getSupabaseServerClient>>>,
  record: CompletionRecord,
) {
  const { data, error } = await client
    .from("reminders")
    .select("*")
    .eq("user_id", record.user_id)
    .eq("vehicle_id", record.vehicle_id)
    .neq("status", "done");
  if (error) return null;
  return data.filter((r) => matchesRecord(record, r));
}
