import test from "node:test";
import assert from "node:assert/strict";
import { familyMonth, driverGroups } from "../src/lib/calculations/family-month.ts";

test("family month accepts historical months but ignores malformed and future values", () => {
  const today = "2026-01-02";
  assert.equal(familyMonth("2025-12",today),"2025-12");
  for (const month of [undefined,"2025-13","2025-00","2026-02","2025-01-01","bad"])
    assert.equal(familyMonth(month,today),"2026-01");
});

test("driver totals keep currencies and identically named drivers separate", () => {
  const totals = driverGroups([
    {currency:"EUR", costs:0.1, energy:0.2, author:"Alex"},
    {currency:"EUR", costs:1.75, energy:0, author:"Alex"},
    {currency:"CZK", costs:0, energy:0, author:null},
  ]);
  assert.equal(totals.size,2);
  assert.equal(totals.get("EUR").total,205);
  assert.equal(totals.get("CZK").total,0);
  assert.deepEqual(totals.get("EUR").drivers.map(row=>row.amount),[30,175]);
});
