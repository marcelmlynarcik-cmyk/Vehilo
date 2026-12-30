import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type Share = {
  id: string;
  vehicle: string;
  car: string;
  owner: boolean;
  accepted: boolean;
  active: boolean;
  email: string;
  mode: "drive" | "read";
  expires: string;
  power: string;
  currency: string;
  km: number | null;
};

export const loadShares = cache(async (): Promise<Share[] | null> => {
  const db = await getSupabaseServerClient();
  if (!db) return null;
  const { data, error } = await db.rpc("family_list");
  return error || !Array.isArray(data) ? null : data as unknown as Share[];
});
