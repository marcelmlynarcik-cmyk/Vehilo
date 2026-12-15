import type { Expense, ServiceEntry } from "@/types/domain";

export const oilAndFilters = "Výměna oleje a filtrů";

type Source = Pick<Expense, "date" | "description" | "mileage" | "category">
  | Pick<ServiceEntry, "date" | "description" | "mileage" | "service_type">;

export function reminderDraft(record: Source) {
  const service = "service_type" in record;
  const kind = service ? record.service_type : record.category;
  const inspection = /\bSTK\b|technická kontrola/i.test(kind + " " + record.description);
  const category = inspection ? "STK/MOT"
    : kind === oilAndFilters ? "Olej a filtry"
    : ["Pojištění", "Pneumatiky", "Emise", "Brzdy", "Baterie", "Olej a filtry"].includes(kind)
      ? kind : service ? "Servis" : "Ostatní";
  let dueDate = "";
  if (inspection) {
    const date = new Date(record.date + "T00:00:00Z");
    const month = date.getUTCMonth();
    date.setUTCFullYear(date.getUTCFullYear() + 2);
    if (date.getUTCMonth() !== month) date.setUTCDate(0);
    dueDate = date.toISOString().slice(0, 10);
  }
  return {
    category, dueDate,
    title: inspection ? "Technická kontrola STK" : service ? kind : record.description,
    lastDate: record.date, lastMileage: record.mileage,
  };
}
