import type { GarageData, Vehicle } from "@/types/domain";
import { calculateConsumptionSummaries } from "@/lib/calculations/energy";

export function pragueDay(now: Date) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(now);
}

export function shiftMonth(month: string, offset: number) {
  const d = new Date(month + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}

export function monthStats(data: GarageData, vehicle: Vehicle, month: string) {
  const matches = (r: { vehicle_id: string; date: string }) =>
    r.vehicle_id === vehicle.id && r.date.startsWith(month + "-");
  const fuel = data.energyEntries.filter(matches);
  const service = data.serviceEntries.filter(matches);
  const expenses = data.expenses.filter(matches);
  const records = [...fuel, ...service, ...expenses];
  const readings = records.flatMap(r => r.mileage == null ? [] : [{ date: r.date, km: Number(r.mileage) }])
    .sort((a,b) => a.date.localeCompare(b.date) || a.km - b.km);
  const valid = readings.length >= 2 && readings.every((r,i) => !i || r.km >= readings[i-1].km);
  const km = valid ? readings.at(-1)!.km - readings[0].km : null;
  const currencies = new Set([...expenses, ...service].map(r => r.currency));
  if (fuel.length) currencies.add(vehicle.currency || data.profile?.currency || "CZK");
  const cents = (n: number) => Math.round(Number(n) * 100);
  const parts = [
    fuel.reduce((sum,r) => sum + cents(r.total_price), 0),
    service.reduce((sum,r) => sum + cents(r.total_cost), 0),
    expenses.reduce((sum,r) => sum + cents(r.amount), 0),
  ];
  const total = currencies.size === 1 ? parts.reduce((a,b) => a+b, 0) / 100 : null;
  return { month, count: records.length, km, parts, currency: [...currencies][0], total,
    perKm: km && total != null ? total / km : null,
    consumption: valid ? calculateConsumptionSummaries(fuel) : [] };
}

export function monthlyReports(data: GarageData, month: string) {
  return data.vehicles.filter(v => v.status === "active").map(vehicle => {
    const current = monthStats(data, vehicle, month);
    const previous = monthStats(data, vehicle, shiftMonth(month, -1));
    const delta = current.total != null && previous.total != null && current.currency === previous.currency
      ? Math.round((current.total - previous.total) * 100) / 100 : null;
    return { vehicle, current, previous, delta };
  });
}

export function reportMessage(data: GarageData, month: string) {
  const reports = monthlyReports(data, month).filter(r => r.current.count);
  if (!reports.length) return [];
  const sk = data.profile?.language === "sk";
  const { current: c, vehicle, delta } = reports[0];
  const fmt = (n: number) => n.toLocaleString(sk ? "sk-SK" : "cs-CZ", { maximumFractionDigits: 2 });
  const units = { liters: "l", gallons: "gal", kWh: "kWh", kg: "kg" };
  const details = reports.length > 1 ? [reports.length + (sk ? " vozidiel" : " vozidel")] : [
    vehicle.name, c.km != null && fmt(c.km) + " km", c.total != null && fmt(c.total) + " " + c.currency,
    ...c.consumption.map(x => fmt(x.value) + " " + units[x.unit] + "/100 km"),
    c.perKm != null && fmt(c.perKm) + " " + c.currency + "/km",
    delta != null && (delta > 0 ? "+" : "") + fmt(delta) + " " + c.currency + (sk ? " oproti minulému mesiacu" : " oproti minulému měsíci"),
  ];
  return [{ key: "monthly:" + month, body: [sk ? "Mesačný prehľad" : "Měsíční přehled", month, ...details].filter(Boolean).join(" · ") }];
}
