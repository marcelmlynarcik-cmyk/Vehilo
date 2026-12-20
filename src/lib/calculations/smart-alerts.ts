import type { EnergyEntry, GarageData, Reminder } from "@/types/domain";
import { calculateConsumptionSummaries } from "@/lib/calculations/energy";

const day = 86400000;
export const alertLimits = { days: 30, km: 1500, consumption: 15, costs: 30 };

export function consumptionRise(rows: EnergyEntry[], today: number) {
  // Rows belong to one vehicle, energy type and unit, sorted by odometer.
  const full = rows.flatMap((row, i) => row.full_tank || row.full_charge ? [i] : []);
  if (full.length < 7) return null;
  const last = full.at(-1)!;
  const boundary = full.at(-4)!;
  if (today - Date.parse(rows[last].date) > 90 * day) return null;
  const measured = rows.slice(full[0], last + 1);
  if (measured.some((r, i) => !Number.isFinite(r.mileage) || !(r.quantity > 0) ||
    (i > 0 && (r.date < measured[i - 1].date || r.mileage <= measured[i - 1].mileage)))) return null;
  // The shared full tank closes the reference period and starts the recent period.
  const previous = calculateConsumptionSummaries(rows.slice(0, boundary + 1))[0];
  const recent = calculateConsumptionSummaries(rows.slice(boundary, last + 1))[0];
  if (!previous || previous.segmentCount < 3 || recent?.segmentCount !== 3 || previous.value <= 0) return null;
  const percent = 100 * (recent.value / previous.value - 1);
  if (percent + 1e-8 < alertLimits.consumption) return null;
  return { recent: recent.value, previous: previous.value, count: previous.segmentCount, percent: Math.round(percent) };
}

export function costRise(data: GarageData, id: string, today: number) {
  const currency = data.profile?.currency ?? "CZK";
  const now = new Date(today);
  const month = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
  const totals = Array<number>(7).fill(0);
  let incompatible = false;
  function add(row: { vehicle_id: string; date: string; currency?: string }, price: number) {
    if (row.vehicle_id !== id || Date.parse(row.date) > today) return;
    const age = month(now) - month(new Date(row.date));
    if (!Number.isInteger(age) || age < 0 || age > 6) return;
    if ((row.currency && row.currency !== currency) || !Number.isFinite(Number(price))) incompatible = true;
    totals[age] += Math.round(Number(price) * 100);
  }
  data.expenses.forEach(r => add(r, r.amount));
  data.serviceEntries.forEach(r => add(r, r.total_cost));
  const vehicleCurrency = data.vehicles.find(v => v.id === id)?.currency;
  data.energyEntries.forEach(r => add({ ...r, currency: vehicleCurrency }, r.total_price));
  const history = totals.slice(1);
  if (incompatible || history.some(value => value <= 0)) return null;
  const average = history.reduce((a, b) => a + b, 0) / 6;
  if (totals[0] * 100 < average * (100 + alertLimits.costs)) return null;
  return { current: totals[0] / 100, average: average / 100, currency, percent: Math.round(100 * (totals[0] / average - 1)) };
}

type Due = { suggestionId?: string; title: string; km: number | null; time: number | null; byMileage: boolean };
type Suggestion = { id: string; type: string; remaining: number; estimated: number | null };
export function serviceAlerts(
  reminders: Reminder[], deadlines: (Due & { id: string })[], suggestions: Suggestion[], today: number,
) {
  const alerts = new Map<string, Due>();
  function include(item: Due) {
    const key = item.title.trim().toLocaleLowerCase("cs").replace(/\s+/g, " ");
    if (alerts.has(key)) return;
    if ((item.km != null && item.km <= alertLimits.km) ||
        (item.time != null && item.time <= today + alertLimits.days * day)) alerts.set(key, item);
  }
  for (const item of deadlines) {
    const reminder = reminders.find(r => r.id === item.id);
    if (reminder && ["Servis", "Olej a filtry", "Brzdy", "Baterie", "STK/MOT", "Emise"].includes(reminder.category)) {
      include(item);
    }
  }
  for (const s of suggestions) {
    include({ suggestionId: s.id, title: s.type, km: s.remaining, time: s.estimated, byMileage: true });
  }
  return [...alerts.values()];
}
