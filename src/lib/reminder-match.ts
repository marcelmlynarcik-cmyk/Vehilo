import type { Reminder } from "@/types/domain";
import { addMonths } from "@/lib/calendar-date";
import { engineServices, regularServices, oilAndFilters } from "@/lib/record-reminder";

export type CompletionRecord = {
  user_id: string;
  vehicle_id: string;
  date: string;
  mileage?: number | null;
  description: string;
  category?: string;
  service_type?: string;
};

function clean(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();
}

function task(text: string) {
  const name = clean(text);
  if (/\bstk\b|technick[aey] kontrol/.test(name)) return "stk";
  if (/d[ia]+lnicn\w* znamk/.test(name)) return "vignette";
  if (/poist|pojist|\bpzp\b|ruceni/.test(name)) {
    if (/havar/.test(name)) return "insurance-collision";
    if (/pzp|ruceni|povinn/.test(name)) return "insurance-liability";
    return "insurance";
  }
  if (/prezut|prezuv|pneu/.test(name)) {
    if (/zimn|jesen|podzim/.test(name)) return "winter";
    if (/letn|jar/.test(name)) return "summer";
    if (/prezut|prezuv/.test(name)) return "tires";
  }
  if (
    /\bolej[ae]?\b/.test(name) &&
    /vymen|motorov|olej a filtry/.test(name) &&
    !/prevod|dsg|haldex|automat|diferencial|doliti|doplnen|kontrol|unik|bez olej/.test(name)
  )
    return "oil";
  return null;
}

export function matchesRecord(row: CompletionRecord, r: Reminder) {
  if (r.status === "done" || r.document_id || row.user_id !== r.user_id || row.vehicle_id !== r.vehicle_id)
    return false;
  const kind = row.service_type ?? row.category ?? "";
  const label = clean(r.title);
  if (!label) return false;
  const description = clean(row.description);
  const source =
    kind === oilAndFilters
      ? "oil"
      : kind === "Olej a filtry"
        ? task(description)
        : task(kind + " " + description);
  if ((source === "winter" || source === "summer") && !/prezut|prezuv|vymena/.test(description)) return false;
  if (source === "oil" && label === "olej") return true;
  const target =
    task(r.title) ?? (/prevod|dsg|haldex|automat|diferencial|filtr/.test(label) ? null : task(r.category));
  if (source && target) {
    if ((source === "winter" || source === "summer") && target === "tires") return true;
    if (source === "tires" && (target === "summer" || target === "winter")) {
      const month = Number(row.date.slice(5, 7));
      return target === (month >= 2 && month <= 7 ? "summer" : "winter");
    }
    if (source.startsWith("insurance") && target.startsWith("insurance"))
      return source === target || source === "insurance" || target === "insurance";
    return source === target;
  }

  return (
    label === description ||
    (([...regularServices, ...engineServices].includes(kind) || /^(vymena|servis )/.test(clean(kind))) &&
      label === clean(kind))
  );
}

export function canComplete(row: CompletionRecord, r: Reminder, today: string) {
  return (
    matchesRecord(row, r) &&
    row.date <= today &&
    (!r.last_done_date || row.date > r.last_done_date) &&
    (row.mileage == null || r.last_done_mileage == null || row.mileage >= r.last_done_mileage)
  );
}

export function nextOccurrence(r: Reminder, date: string, mileage: number | null) {
  const months = (r.interval_years ?? 0) * 12 + (r.interval_months ?? 0);
  const days = r.interval_days ?? 0;
  const time = addMonths(Date.parse(date), months) + days * 86400000;
  const nextDate =
    (months > 0 || days > 0) && Number.isFinite(time) && time > Date.parse(date)
      ? new Date(time).toISOString().slice(0, 10)
      : null;
  const nextKm = r.interval_km && r.interval_km > 0 && mileage != null ? mileage + r.interval_km : null;
  return { nextDate, nextKm };
}

export function completionPreview(row: CompletionRecord, r: Reminder) {
  const { nextDate, nextKm } = nextOccurrence(r, row.date, row.mileage ?? null);
  const repeat = !!(nextDate || nextKm) && !(r.interval_km && row.mileage == null);
  return JSON.stringify([
    row.date,
    row.mileage ?? null,
    r.title,
    r.next_due_date ?? r.due_date,
    r.next_due_mileage,
    nextDate,
    nextKm,
    repeat,
  ]);
}

export function pragueToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
}
