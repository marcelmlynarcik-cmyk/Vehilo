import type { Database } from "@/types/database";

export const exportLabels = {
  vehicles: "Vozidla",
  energy_entries: "Tankování a nabíjení",
  expenses: "Výdaje",
  service_entries: "Servis",
  reminders: "Připomínky",
  documents: "Dokumenty",
};

export type ExportTable = keyof typeof exportLabels;
type Tables = Database["public"]["Tables"];
type Columns = { [K in ExportTable]: Partial<Record<keyof Tables[K]["Row"], string>> };

const columns: Columns = {
  vehicles: {
    name: "Vozidlo", brand: "Značka", model: "Model", generation: "Generace", trim: "Výbava",
    year: "Rok", vin: "VIN", license_plate: "SPZ", powertrain_type: "Pohon", fuel_type: "Palivo",
    transmission: "Převodovka", body_type: "Karoserie", engine: "Motor", power: "Výkon",
    battery_capacity_kwh: "Baterie (kWh)", fuel_tank_size: "Nádrž", lpg_cng_tank_size: "Nádrž LPG/CNG",
    purchase_date: "Datum koupě", purchase_mileage: "Nájezd při koupi", current_mileage: "Nájezd",
    purchase_price: "Kupní cena", current_value: "Aktuální hodnota", currency: "Měna",
    insurance_provider: "Pojišťovna", primary_driver: "Hlavní řidič", status: "Stav", notes: "Poznámky",
  },
  energy_entries: {
    date: "Datum", mileage: "Nájezd", entry_type: "Typ", fuel_type: "Palivo", quantity: "Množství",
    quantity_unit: "Jednotka", unit_price: "Cena za jednotku", total_price: "Celková cena",
    full_tank: "Plná nádrž", full_charge: "Plné nabití", fuel_station: "Stanice",
    charging_location: "Místo nabíjení", charging_type: "Typ nabíjení", charging_provider: "Provozovatel",
    battery_before_percent: "Baterie před (%)", battery_after_percent: "Baterie po (%)",
    driving_type: "Typ jízdy", notes: "Poznámky",
  },
  expenses: {
    date: "Datum", category: "Kategorie", description: "Popis", amount: "Částka", currency: "Měna",
    mileage: "Nájezd", payment_method: "Způsob platby", notes: "Poznámky",
  },
  service_entries: {
    date: "Datum", mileage: "Nájezd", service_type: "Typ servisu", provider: "Servis",
    description: "Popis", parts_changed: "Vyměněné díly", labor_cost: "Práce", parts_cost: "Díly",
    total_cost: "Celkem", currency: "Měna", warranty_until_date: "Záruka do", warranty_until_mileage: "Záruka do km", notes: "Poznámky",
  },
  reminders: {
    title: "Název", category: "Kategorie", type: "Typ", status: "Stav", due_date: "Termín",
    next_due_date: "Další termín", next_due_mileage: "Další nájezd", notify_before_days: "Dní předem",
    notify_before_km: "Km předem", last_done_date: "Naposledy splněno", last_done_mileage: "Nájezd při splnění",
    interval_days: "Interval dní", interval_months: "Interval měsíců", interval_years: "Interval let",
    interval_km: "Interval km", repeat_interval: "Opakování", notes: "Poznámky",
  },
  documents: {
    name: "Název", category: "Kategorie", issue_date: "Vydáno", expiration_date: "Platnost do",
    status: "Stav", notes: "Poznámky",
  },
};

function cell(value: unknown) {
  if (value == null) return "";
  if (typeof value === "number") return String(value).replace(".", ",");
  if (typeof value === "boolean") return value ? '"Ano"' : '"Ne"';
  // Keep formula-like user text literal in spreadsheets.
  const text = String(value).replace(/^([\s\u0000-\u001f]*[=+@-])/u, "'$1");
  return '"' + text.replaceAll('"', '""') + '"';
}

type Row = Record<string, unknown>;
export function garageCsv(table: ExportTable, rows: Row[], vehicles: Row[], t = (label: string) => label) {
  const cars = new Map(vehicles.map(car => [car.id, car]));
  const fields = Object.entries(columns[table]);
  const headers = fields.map(([, title]) => title);
  if (table !== "vehicles") headers.unshift("Vozidlo", "SPZ");
  if (table === "energy_entries") headers.push("Měna vozidla");
  const lines = [headers.map(t).map(cell).join(";")];
  for (const row of rows) {
    const values = fields.map(([key]) => row[key]);
    const car = cars.get(row.vehicle_id);
    if (table !== "vehicles") values.unshift(car?.name, car?.license_plate);
    if (table === "energy_entries") values.push(car?.currency);
    lines.push(values.map(cell).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
