import { consumptionRise, costRise, serviceAlerts } from "@/lib/calculations/smart-alerts";
import { financialCalendar } from "@/lib/calculations/financial-calendar";
import { addMonths } from "@/lib/calendar-date";
import type { EnergyEntry, GarageData, ServiceEntry, Vehicle } from "@/types/domain";
import { calculateConsumptionSummaries } from "@/lib/calculations/energy";
import { getMileageProgress } from "@/lib/calculations/reminders";
import { regularServices, engineServices, oilAndFilters, reminderDraft } from "@/lib/record-reminder";

const day = 86400000;
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" });
const windows = [
  [0, 30, 5],
  [30, 90, 3],
  [90, 180, 2],
];

function median(values: number[]) {
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return (values[mid] + values[Math.floor((values.length - 1) / 2)]) / 2;
}

type Reading = { date: string | null; mileage: number | null };
function driving(readings: Reading[], today: number) {
  const dates = new Map<number, number>();
  for (const { date, mileage } of readings) {
    if (!date || mileage == null || !Number.isFinite(mileage) || mileage < 0) continue;
    const time = Date.parse(date);
    if (time <= today) dates.set(time, Math.max(mileage, dates.get(time) ?? 0));
  }
  const points = [...dates].sort(([a], [b]) => a - b);
  const latest = points.at(-1);
  const age = latest ? (today - latest[0]) / day : Infinity;
  const buckets = windows.map(() => ({ km: 0, days: 0 }));
  let intervals = 0;
  let conflict = false;
  for (let i = 1; i < points.length; i++) {
    const [start, a] = points[i - 1];
    const [end, b] = points[i];
    if (end <= today - 180 * day) continue;
    if (b < a) {
      conflict = true;
      continue;
    }
    if (end - start > 180 * day) continue;
    intervals++;
    // Split a measured interval across windows without counting any day twice.
    windows.forEach(([from, to], index) => {
      const overlap = Math.min(end, today - from * day) - Math.max(start, today - to * day);
      if (overlap <= 0) return;
      buckets[index].days += overlap / day;
      buckets[index].km += ((b - a) * overlap) / (end - start);
    });
  }
  let sum = 0,
    weight = 0,
    days = 0;
  buckets.forEach((bucket, i) => {
    if (!bucket.days) return;
    days += bucket.days;
    sum += (windows[i][2] * bucket.km) / bucket.days;
    weight += windows[i][2];
  });
  const reason = conflict
    ? "Zkontrolujte záznamy. Stav tachometru klesl."
    : latest && age > 60
      ? "Poslední stav je starší než 60 dní. Doplňte čerstvý záznam."
      : days < 7
        ? "Doplňte alespoň dva stavy tachometru s odstupem 7 až 180 dní."
        : !sum
          ? "Zatím není zaznamenaný žádný přírůstek kilometrů."
          : null;
  const daily = reason ? null : sum / weight;
  const confidence = !daily
    ? "Nedostatek dat"
    : intervals >= 5 && days >= 90 && age <= 14
      ? "Vysoká"
      : intervals >= 2 && days >= 30 && age <= 30
        ? "Střední"
        : "Nízká";
  return { daily, confidence, reason, days, intervals, last: latest?.[1] ?? 0, conflict };
}

function normalize(text = "") {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ");
}

const oilTask = "Výměna motorového oleje";

function engineOil(text: string) {
  // A standalone oil noun excludes "olejový filtr" on its own.
  return (
    /\bolej[ae]?\b/.test(text) &&
    !/\b(prevod\w*|dsg|atf|automat\w*|diferencial\w*|haldex\w*|servo\w*|hydraul\w*|rozvodovk\w*)\b/.test(text)
  );
}

function isOilChange(text: string) {
  if (
    !engineOil(text) ||
    /\b(dopl\w*|dol[iye]\w*|unik\w*|bez vymeny|nevymenen\w*|kontrol[ay]|bez olej[ae]|nakup|planovana|odlozena)\b/.test(
      text,
    )
  )
    return false;
  return (
    /\b(vymena|vymenen[ayoe]?)\b/.test(text) ||
    /\b\d{1,2}\s*w\s*-?\s*\d{2}\b/.test(text) ||
    /\bolej\s*(?:a|\+|,)\s*(?:olejovy )?filtr[y]?\b/.test(text)
  );
}

function maintenanceTask(row: ServiceEntry) {
  if (row.service_type === oilAndFilters) return oilTask;
  if (regularServices.includes(row.service_type) || engineServices.includes(row.service_type))
    return row.service_type;
  if (row.service_type === "Pneumatiky") return null;
  const text = normalize(row.description || row.service_type);
  if (isOilChange(text) && engineOil(normalize(row.service_type) + " " + text)) return oilTask;
  if (/^(vymena )?rozvod(ov|u|y)$/.test(text)) return "Výměna rozvodů";
  for (const kind of ["Palivový", "Vzduchový", "Kabinový"]) {
    const stem = normalize(kind).slice(0, -1);
    if ([stem + "y filtr", "vymena " + stem + "eho filtru", "vymena " + stem + "eho filtra"].includes(text)) {
      return "Výměna " + kind.toLowerCase().slice(0, -1) + "ého filtru";
    }
  }
  return null;
}

function servicePrice(rows: Pick<ServiceEntry, "total_cost" | "currency">[]) {
  const currency = rows[0]?.currency;
  const cost = median(
    rows
      .filter((row) => row.currency === currency && row.total_cost > 0)
      .map((row) => Number(row.total_cost)),
  );
  return cost && currency ? { cost, currency } : null;
}

function energyForecast(entries: EnergyEntry[], vehicle: Vehicle, mileage: number, daily: number | null, today: number) {
  const groups = new Map<string, EnergyEntry[]>();
  for (const row of entries) {
    const key = row.entry_type + row.quantity_unit;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return [...groups.values()].map((rows) => {
    rows.sort((a, b) => a.mileage - b.mileage || a.date.localeCompare(b.date));
    const last = rows.at(-1)!;
    const summary = calculateConsumptionSummaries(rows)[0];
    const price = median(
      rows
        .filter((r) => r.quantity > 0 && r.total_price >= 0)
        .slice(-5)
        .map((r) => r.total_price / r.quantity),
    );
    const amount = daily && summary ? (daily * 30 * summary.value) / 100 : null;
    const cost = amount != null && price != null ? amount * price : null;
    // A partial refill or a second power source makes the remaining range ambiguous.
    const capacity =
      last.entry_type === "fuel" &&
      last.quantity_unit === "liters" &&
      ["petrol", "diesel", "hybrid"].includes(vehicle.powertrain_type)
        ? vehicle.fuel_tank_size
        : null;
    const range =
      daily && groups.size === 1 && summary && capacity && capacity > 0 && last.full_tank
        ? Math.max(0, (capacity * 90) / summary.value - (mileage - last.mileage))
        : null;
    return { type: last.entry_type, unit: last.quantity_unit, summary, price, amount, cost, range, rise: consumptionRise(rows, today) };
  });
}

export function predictions(data: GarageData, now = new Date()) {
  const today = Date.parse(calendar.format(now));
  return data.vehicles
    .filter((v) => v.status === "active")
    .map((vehicle) => {
      const belongs = (row: { vehicle_id: string; date: string }) =>
        row.vehicle_id === vehicle.id && Date.parse(row.date) <= today;
      const entries = data.energyEntries.filter(belongs);
      const services = data.serviceEntries.filter(belongs).sort((a, b) => b.date.localeCompare(a.date));
      const drive = driving(
        [
          { date: vehicle.purchase_date, mileage: vehicle.purchase_mileage },
          ...entries,
          ...services,
          ...data.expenses.filter(belongs),
        ],
        today,
      );
      const mileage = Math.max(vehicle.current_mileage, drive.last);
      const { daily } = drive;
      function estimatedDate(km: number) {
        if (km <= 0) return today;
        if (!daily) return null;
        const days = Math.ceil(km / daily);
        return days <= 36500 ? today + days * day : null;
      }
      const active = data.reminders.filter((r) => r.vehicle_id === vehicle.id && r.status !== "done");
      const tasks = new Map<string, ServiceEntry[]>();
      for (const row of services) {
        const task = maintenanceTask(row);
        if (!task) continue;
        if (!tasks.has(task)) tasks.set(task, []);
        tasks.get(task)!.push(row);
      }
      const hasTires =
        services.some((s) => s.service_type === "Pneumatiky") ||
        data.expenses.some((e) => belongs(e) && e.category === "Pneumatiky");
      const seasons = hasTires
        ? [
            { title: "Přezutí na letní pneumatiky", month: 4, day: 1, match: /letni|letne|jar/ },
            { title: "Přezutí na zimní pneumatiky", month: 10, day: 15, match: /zimn|podzim|jesen/ },
          ]
            .flatMap(({ title, month, day, match }) => {
              const year = new Date(today).getUTCFullYear();
              let time = Date.UTC(year, month - 1, day);
              if (time < today) time = Date.UTC(year + 1, month - 1, day);
              const duplicate = active.some((r) => {
                const label = normalize(r.title);
                if (r.category !== "Pneumatiky" && !/prezut|prezuv|pneu/.test(label)) return false;
                if (/letni|letne|jar|zimn|podzim|jesen/.test(label)) return match.test(label);
                const due = r.next_due_date ?? r.due_date;
                if (!due) return false;
                const m = Number(due.slice(5, 7));
                return (m >= 2 && m <= 7) === (month === 4);
              });
              return duplicate ? [] : [{ title, time }];
            })
            .sort((a, b) => a.time - b.time)
        : [];
      const expenses = data.expenses.filter(belongs).sort((a, b) => b.date.localeCompare(a.date));
      const types = ["Dálniční známka", "Pojištění", "STK", "Emise"];
      function expenseKind(text: string) {
        const label = normalize(text);
        if (/dialnicn|dalnicn/.test(label)) return types[0];
        if (/poist|pojist|pzp|ruceni/.test(label)) return types[1];
        if (/\bstk\b|technick[aey] kontrol/.test(label)) return types[2];
        if (/emis/.test(label)) return types[3];
      }
      const payments = types.map((kind) => {
        const rows = expenses.filter((e) => expenseKind(e.category) === kind);
        const latest = rows[0];
        const price = latest
          ? servicePrice(rows.map((e) => ({ currency: e.currency, total_cost: e.amount })))
          : null;
        return { kind, rows, price };
      });
      const tirePrice = servicePrice(
        services.filter(
          (s) => s.service_type === "Pneumatiky" && /prezut|prezuv/.test(normalize(s.description)),
        ),
      );
      const deadlines = active
        .map((r) => {
          const date = r.next_due_date ?? r.due_date;
          const fixed = date ? Date.parse(date) : null;
          const km = r.next_due_mileage == null ? null : r.next_due_mileage - mileage;
          const estimate = km == null ? null : estimatedDate(km);
          const byMileage = estimate != null && (fixed == null || estimate < fixed);
          const progress =
            r.last_done_mileage != null &&
            r.next_due_mileage != null &&
            r.next_due_mileage > r.last_done_mileage
              ? getMileageProgress(r, mileage)
              : null;
          const kind = expenseKind(r.title) ?? expenseKind(r.category);
          const task = engineOil(normalize(r.title)) ? oilTask : r.title;
          const price =
            payments.find((p) => p.kind === kind)?.price ??
            (/prezut|prezuv/.test(normalize(r.title)) ? tirePrice : servicePrice(tasks.get(task) ?? []));
          return {
            id: r.id,
            cycle: [date, r.next_due_mileage].join(":"),
            title: r.title,
            time: byMileage ? estimate : fixed,
            byMileage,
            km,
            progress,
            price,
          };
        })
        .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
      const suggestions = [...tasks].flatMap(([type, rows]) => {
        const latest = rows[0];
        const draft = { ...reminderDraft(latest), title: type };
        if (
          rows.length < 3 ||
          draft.dueDate ||
          active.some(
            (r) =>
              normalize(r.title) === normalize(type) ||
              (type === oilTask ? engineOil(normalize(r.title)) : r.title === latest.service_type),
          )
        )
          return [];
        const gaps = rows.slice(1).map((row, i) => rows[i].mileage - row.mileage);
        if (gaps.some((gap, i) => gap <= 0 || rows[i].date === rows[i + 1].date)) return [];
        const interval = Math.round(median(gaps)!);
        const remaining = latest.mileage + interval - mileage;
        if (remaining <= 0 && type !== oilTask) return [];
        return [
          {
            id: latest.id,
            draft,
            type,
            interval,
            count: rows.length,
            average: Math.round(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length),
            remaining,
            estimated: remaining > 0 ? estimatedDate(remaining) : null,
            target: latest.mileage + interval,
            price: servicePrice(rows),
          },
        ];
      });
      const energy = drive.conflict
        ? []
        : energyForecast(entries, vehicle, mileage, daily, today).map((item) => ({
            ...item,
            refill: item.range == null ? null : estimatedDate(item.range),
          }));
      const plans = [...tasks].flatMap(([title, rows]) => {
        if (
          suggestions.some((s) => s.type === title) ||
          active.some(
            (r) =>
              normalize(r.title) === normalize(title) ||
              r.title === rows[0].service_type ||
              (title === oilTask && engineOil(normalize(r.title))),
          )
        )
          return [];
        return [{ title, id: rows[0].id, count: rows.length }];
      });
      const renewals = payments.flatMap(({ kind, rows, price }) => {
        if (!rows.length || active.some((r) => (expenseKind(r.title) ?? expenseKind(r.category)) === kind))
          return [];
        // Require two consistent intervals before extrapolating a payment.
        const first = Date.parse(rows[0].date);
        const period =
          rows.length >= 3
            ? [1, 3, 6, 12, 24].find((n) =>
                [1, 2].every(
                  (i) =>
                    Math.abs(addMonths(Date.parse(rows[i].date), n) - Date.parse(rows[i - 1].date)) <=
                    7 * day,
                ),
              )
            : undefined;
        const time = period ? addMonths(first, period) : null;
        return [
          {
            title: kind,
            price,
            time: time != null && time >= today ? time : null,
            id: rows[0].id,
            period,
            source: "Odhad z plateb",
          },
        ];
      });
      const budget = financialCalendar(
        today,
        [
          ...deadlines.map((d) => ({
            ...d,
            source: d.byMileage ? "Podle nájezdu" : "Připomínka",
            repeat: active.find((r) => r.id === d.id && r.next_due_mileage == null),
          })),
          ...seasons.map((s) => ({ ...s, price: tirePrice, source: "Sezónní návrh" })),
          ...suggestions.map((s) => ({
            title: s.type,
            time: s.estimated,
            price: s.price,
            source: "Podle nájezdu",
          })),
          ...renewals.map((r) => ({
            ...r,
            repeat: r.period
              ? { interval_months: r.period, interval_days: null, interval_years: null, interval_km: null }
              : undefined,
          })),
        ],
        energy.map((e) => ({
          title: { fuel: "Palivo", charging: "Nabíjení", lpg: "LPG", cng: "CNG" }[e.type],
          cost: e.cost,
        })),
        data.profile?.currency ?? "CZK",
      );
      const alerts = {
        service: serviceAlerts(active, deadlines, drive.conflict ? [] : suggestions, today),
        costs: costRise(data, vehicle.id, today),
      };
      return { today, vehicle, drive, mileage, deadlines, suggestions, seasons, energy, plans, renewals, budget, alerts };
    });
}
