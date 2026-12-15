import { addMonths } from "@/lib/calendar-date";
import type { Reminder } from "@/types/domain";

type Price = { cost: number; currency: string };
type Event = {
  title: string;
  time: number | null;
  price: Price | null;
  source: string;
  repeat?: Pick<Reminder, "interval_days" | "interval_months" | "interval_years" | "interval_km">;
};
type Item = {
  title: string;
  time: number;
  source: string;
  cents: number | null;
  currency: string | null;
  energy: boolean;
};

export function financialCalendar(
  today: number,
  events: Event[],
  energy: { title: string; cost: number | null }[],
  currency: string,
) {
  const months = Array.from({ length: 12 }, (_, i) => ({
    start: addMonths(today, i),
    end: addMonths(today, i + 1),
    items: [] as Item[],
  }));
  const totals = new Map<string, { reserve: number; energy: number }>();
  function include(item: Item) {
    const month = months.find((m) => item.time >= m.start && item.time < m.end);
    if (!month) return;
    month.items.push(item);
    if (item.cents == null || !item.currency) return;
    const total = totals.get(item.currency) ?? { reserve: 0, energy: 0 };
    total[item.energy ? "energy" : "reserve"] += item.cents;
    totals.set(item.currency, total);
  }
  for (const item of events) {
    if (item.time == null || item.time < today) continue;
    const r = item.repeat;
    const period = (r?.interval_years || 0) * 12 + (r?.interval_months || 0);
    const days = r?.interval_days || 0;
    for (let i = 0; i < 366; i++) {
      const time = addMonths(item.time, period * i) + days * i * 86400000;
      if (time >= months[11].end) break;
      include({
        time,
        title: item.title,
        source: i ? "Opakování" : item.source,
        energy: false,
        cents: item.price ? Math.round(item.price.cost * 100) : null,
        currency: item.price?.currency ?? null,
      });
      if (!r || r.interval_km || period < 0 || days < 0 || (!period && !days)) break;
    }
  }
  for (const month of months) {
    for (const item of energy) {
      if (item.cost == null) continue;
      include({
        title: item.title,
        source: "Odhad za období",
        time: month.start,
        currency,
        energy: true,
        cents: Math.round((item.cost * 100 * (month.end - month.start)) / (30 * 86400000)),
      });
    }
    month.items.sort((a, b) => a.time - b.time);
  }
  return { months, totals: [...totals].map(([currency, value]) => ({ currency, ...value })) };
}
