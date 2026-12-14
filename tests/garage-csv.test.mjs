import assert from "node:assert/strict";
import test from "node:test";
import { exportLabels, garageCsv } from "../src/lib/garage-csv.ts";

test("CSV preserves Czech text, quotes, semicolons and decimal values", () => {
  const csv = garageCsv("expenses", [{
    vehicle_id: "car", description: 'Olej; "filtr"\nÚdržba', amount: 125.75, mileage: 0,
  }], [{ id: "car", name: "Škoda", license_plate: "1A" }]);
  assert.ok(csv.startsWith('\uFEFF"Vozidlo";"SPZ"'));
  assert.ok(csv.includes('"Škoda";"1A"'));
  assert.ok(csv.includes('"Olej; ""filtr""\nÚdržba";125,75;;0;'));
  assert.ok(csv.endsWith("\r\n"));
});

test("export omits private file paths and account identifiers in every category", () => {
  for (const key of Object.keys(exportLabels)) {
    const row = { user_id: "private", photo_url: "private", file_url: "private",
      receipt_url: "private", invoice_url: "private", notes: "poznámka" };
    const csv = garageCsv(key, [row], []);
    assert.ok(!csv.includes("private"));
    assert.ok(csv.includes("poznámka"));
  }
});

test("user-entered formulas stay literal and booleans use Czech labels", () => {
  const csv = garageCsv("energy_entries", [{ notes: "  =1+1", full_tank: true, full_charge: false }], []);
  assert.ok(csv.includes("'  =1+1"));
  assert.ok(csv.includes('"Ano";"Ne"'));
});
