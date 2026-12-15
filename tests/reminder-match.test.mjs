import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(name, context, next) {
    if (name.startsWith("@/")) {
      return { shortCircuit: true, url: new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href };
    }
    return next(name, context);
  },
});
const { matchesRecord, canComplete, nextOccurrence, completionPreview } = await import(
  "../src/lib/reminder-match.ts"
);
const row = {
  vehicle_id: "car",
  user_id: "u",
  date: "2026-10-10",
  mileage: 30000,
  service_type: "Olej a filtry",
  description: "Výměna filtrů a oleje",
};
const reminder = {
  vehicle_id: "car",
  user_id: "u",
  title: "Výměna motorového oleje",
  category: "Olej a filtry",
  status: "upcoming",
  interval_km: 15000,
  interval_months: 12,
};

test("only active reminders belonging to the owner and vehicle can be completed once", () => {
  assert(canComplete(row, reminder, row.date));
  for (const change of [
    { vehicle_id: "other" },
    { user_id: "other" },
    { status: "done" },
    { document_id: "doc" },
    { last_done_date: row.date },
    { last_done_mileage: 31000 },
  ]) {
    assert(!canComplete(row, { ...reminder, ...change }, row.date));
  }
  assert(!canComplete(row, reminder, "2026-10-09"));
});

test("oil, filter-only and transmission jobs stay distinct", () => {
  assert(!matchesRecord({ ...row, description: "Kabinový filtr" }, reminder));
  assert(!matchesRecord({ ...row, description: "Výmena oleja v prevodovke" }, reminder));
  assert(!matchesRecord(row, { ...reminder, title: "Výměna oleje DSG" }));
  assert(matchesRecord({ ...row, service_type: "Výměna oleje a filtrů", description: "5W-30" }, reminder));
});

test("season, insurance type, inspection and vignette match in Czech and Slovak", () => {
  const match = (kind, description, title) =>
    matchesRecord({ ...row, service_type: kind, description }, { ...reminder, title, category: "Servis" });
  assert(match("Pneumatiky", "Prezutie", "Přezutí na zimní pneumatiky"));
  assert(!match("Pneumatiky", "Prezutie", "Přezutí na letní pneumatiky"));
  assert(!match("Pneumatiky", "Nákup zimních pneumatik", "Přezutí na zimní pneumatiky"));
  assert(match("STK", "Kontrola", "Technická kontrola STK"));
  assert(match("Dálniční známka", "Rok", "Diaľničná známka"));
  assert(match("Pojištění", "PZP", "Povinné ručení"));
  assert(!match("Pojištění", "PZP", "Havarijní pojištění"));
});

test("preview and renewal use record date, mileage, clamped month end and detect changed terms", () => {
  assert.deepEqual(nextOccurrence(reminder, "2024-02-29", 30000), { nextDate: "2025-02-28", nextKm: 45000 });
  assert.deepEqual(nextOccurrence({ ...reminder, interval_months: 1 }, "2026-01-31", null), {
    nextDate: "2026-02-28",
    nextKm: null,
  });
  assert.notEqual(
    completionPreview(row, reminder),
    completionPreview(row, { ...reminder, interval_km: 12000 }),
  );
});
