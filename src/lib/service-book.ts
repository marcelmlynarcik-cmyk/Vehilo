import type { loadServiceBook } from "@/lib/data/vehicles";

export type ServiceBook = NonNullable<Awaited<ReturnType<typeof loadServiceBook>>>;

export function bookPreview(book: ServiceBook, showPrices: boolean, locale = "cs-CZ", t = (text: string) => text) {
  const km = (value: number) => Number(value).toLocaleString(locale) + " km";
  const date = (value: string) => new Date(value + "T00:00:00Z").toLocaleDateString(locale, { timeZone: "UTC" });
  const money = (value: number, currency: string) =>
    value.toLocaleString(locale, { style: "currency", currency });
  const totals = new Map<string, number>();
  const history = book.entries.map(entry => {
    const cents = Math.round(Number(entry.total_cost) * 100);
    totals.set(entry.currency, (totals.get(entry.currency) ?? 0) + cents);
    return {
      id: entry.id,
      when: date(entry.date),
      mileage: km(entry.mileage),
      title: t(entry.service_type),
      details: [
        entry.description,
        entry.parts_changed && `${t("Vyměněné díly")}: ${entry.parts_changed}`,
        entry.provider && `Servis: ${entry.provider}`,
      ].filter(Boolean).join("\n"),
      price: showPrices ? money(cents / 100, entry.currency) : null,
    };
  });

  const upcoming = book.reminders.map(item => ({
    ...item, due: item.next_due_date ?? item.due_date,
  })).filter(item => item.due || item.next_due_mileage != null)
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
      (a.next_due_mileage ?? Infinity) - (b.next_due_mileage ?? Infinity))
    .map(item => ({
      id: item.id,
      title: item.title,
      when: [item.due && date(item.due), item.next_due_mileage != null && km(item.next_due_mileage)]
        .filter(Boolean).join(" nebo "),
    }));

  return {
    history, upcoming,
    total: showPrices ? Array.from(totals, ([currency, cents]) => money(cents / 100, currency)).join(" · ") : null,
    mileage: km(book.mileage),
    name: book.name, model: book.model, plate: book.plate, vin: book.vin, photo: book.photo,
  };
}

export type BookPreview = ReturnType<typeof bookPreview>;
