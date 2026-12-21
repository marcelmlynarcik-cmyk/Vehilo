"use server";

import { retryTransient } from "@/lib/data/garage-read";
import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const allowedCurrencies = new Set(["CZK", "EUR", "USD", "GBP", "PLN"]);
const allowedDistanceUnits = new Set(["kilometers", "miles"]);
const allowedFuelVolumeUnits = new Set(["liters", "gallons"]);
const allowedEnergyUnits = new Set(["kWh"]);
const allowedConsumptionFormats = new Set(["L/100 km", "MPG", "km/L"]);
const allowedElectricConsumptionFormats = new Set(["kWh/100 km", "mi/kWh"]);
const allowedLanguages = new Set(["cs", "sk"]);
const allowedThemes = new Set(["light", "dark", "system"]);

function readAllowed(formData: FormData, key: string, allowed: Set<string>, fallback: string) {
  const value = formData.get(key);

  if (typeof value === "string" && allowed.has(value)) {
    return value;
  }

  return fallback;
}

function readNonNegativeInteger(formData: FormData, key: string, fallback: number) {
  const value = formData.get(key);

  if (typeof value !== "string" || !value.trim()) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export async function updatePreferences(formData: FormData) {
  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return { error: "Uložení nastavení není dostupné." };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Pro uložení nastavení ověřte přihlášení v nové kartě a zkuste to znovu." };
  }

  const limit = formData.get("service_alert_limit");
  const amount = limit ? Number(limit) : null;
  if (amount !== null && (!Number.isInteger(amount) || amount < 1 || amount > 100000000)) {
    return { error: "Zadejte kladnou částku do 100 000 000." };
  }
  const nameValue = formData.get("name");
  const name = typeof nameValue === "string" && nameValue.trim() ? nameValue.trim() : null;

  const payload: Database["public"]["Tables"]["profiles"]["Insert"] = {
    id: user.id,
    ...(formData.has("service_alert_limit") ? {
      ...(formData.has("monthly_present") ? { monthly_push: formData.get("monthly_push") === "on" } : {}),
      ...(formData.has("email_present") ? { monthly_email: formData.get("monthly_email") === "on" } : {}),
      smart_push: formData.get("smart_push") === "on",
      service_alert_limit: amount,
    } : {}),
    email: user.email ?? null,
    name,
    currency: readAllowed(formData, "currency", allowedCurrencies, "CZK"),
    distance_unit: readAllowed(formData, "distance_unit", allowedDistanceUnits, "kilometers"),
    fuel_volume_unit: readAllowed(formData, "fuel_volume_unit", allowedFuelVolumeUnits, "liters"),
    energy_unit: readAllowed(formData, "energy_unit", allowedEnergyUnits, "kWh"),
    consumption_format: readAllowed(formData, "consumption_format", allowedConsumptionFormats, "L/100 km"),
    electric_consumption_format: readAllowed(
      formData,
      "electric_consumption_format",
      allowedElectricConsumptionFormats,
      "kWh/100 km",
    ),
    language: readAllowed(formData, "language", allowedLanguages, "cs"),
    theme: readAllowed(formData, "theme", allowedThemes, "system"),
    default_reminder_notify_before_days: readNonNegativeInteger(formData, "default_reminder_notify_before_days", 14),
  };

  // Replaying the same snapshot targets the same authenticated profile, even after a lost response.
  const result = await retryTransient(signal => supabase.from("profiles")
    .upsert(payload, { onConflict: "id" }).select("id").abortSignal(signal).single().retry(false));
  if (result.error || result.data?.id !== user.id) {
    console.warn("Profile save failed", { status: result.status, code: result.error?.code });
    return { error: "Nepodařilo se potvrdit uložení nastavení. Zkuste to znovu." };
  }

  revalidatePath("/(app)", "layout");
  return { error: "" };
}
