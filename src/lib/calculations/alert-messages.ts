import type { predictions } from "@/lib/calculations/predictions";
import type { Profile } from "@/types/domain";

export function serviceLimit(profile: Profile | null) {
  const limits: Record<string, number> = { CZK: 5000, EUR: 200, USD: 220, GBP: 180, PLN: 850 };
  return profile?.service_alert_limit ?? limits[profile?.currency ?? "CZK"] ?? 5000;
}

type Forecast = ReturnType<typeof predictions>[number];

export function smartMessages(f: Forecast, profile: Profile | null) {
  const sk = profile?.language === "sk";
  const month = new Date(f.today).toISOString().slice(0, 7);
  const items: { key: string; body: string }[] = [];
  function add(key: string, text: string) {
    items.push({ key: f.vehicle.id + ":" + key, body: f.vehicle.name + " · " + text });
  }
  if (f.alerts.costs) {
    add("cost:" + month, (sk ? "Mesačné náklady nad priemerom o " : "Měsíční náklady nad průměrem o ") + f.alerts.costs.percent + " %");
  }
  for (const e of f.energy) {
    if (e.rise) add([e.type, e.unit, month].join(":"), (sk ? "Vyššia spotreba o " : "Vyšší spotřeba o ") + e.rise.percent + " %");
  }
  for (const item of f.alerts.service) {
    if ((item.time != null && item.time < f.today) || (item.km != null && item.km < 0)) continue;
    const due = f.deadlines.find(d => d === item);
    const price = due?.price ?? f.suggestions.find(s => s.id === item.suggestionId)?.price;
    if (!price || price.currency !== (profile?.currency ?? "CZK") || price.cost < serviceLimit(profile)) continue;
    add("service:" + (due ? due.id + ":" + due.cycle : item.suggestionId),
      (sk ? "Blíži sa servis · odhad " : "Blíží se servis · odhad ") + Math.round(price.cost) + " " + price.currency);
  }
  return items;
}
