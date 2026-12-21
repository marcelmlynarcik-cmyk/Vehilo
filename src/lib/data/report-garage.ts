import "server-only";
import type { GarageData, Profile } from "@/types/domain";
import type { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function reportGarage(db: NonNullable<ReturnType<typeof getSupabaseAdminClient>>, profile: Profile) {
  const user = profile.id;
  async function rows(table: "vehicles" | "expenses" | "service_entries" | "energy_entries" | "reminders") {
    const result = [];
    for (let start = 0; ; start += 500) {
      const { data } = await db.from(table).select("*").eq("user_id", user)
        .order("id").range(start, start + 499).throwOnError();
      result.push(...data);
      if (data.length < 500) return result;
    }
  }
  const [vehicles, expenses, energyEntries, serviceEntries, reminders] = await Promise.all([
    rows("vehicles"), rows("expenses"), rows("energy_entries"), rows("service_entries"), rows("reminders"),
  ]);
  return { profile, vehicles, expenses, energyEntries, serviceEntries, reminders, documents: [] } as GarageData;
}
