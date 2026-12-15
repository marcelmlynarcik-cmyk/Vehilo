import test from "node:test";
import assert from "node:assert/strict";
import { garageView } from "../src/lib/calculations/garage-view.ts";

test("dashboard filters every data source by vehicle ID even with identical names", () => {
  const sources = ["expenses", "serviceEntries", "energyEntries", "documents", "reminders"];
  const vehicles = ["first", "second"].map(id => ({ id, name: "Golf" }));
  const rows = vehicles.map(v => ({vehicle_id: v.id}));
  const garage = {vehicles, ...Object.fromEntries(sources.map(key => [key, rows]))};
  const selected = garageView(garage, "second");
  assert.deepEqual(selected.vehicles, [vehicles[1]]);
  for (const key of sources) assert.deepEqual(selected[key], [rows[1]]);
  assert.equal(garageView(garage), garage);
  assert.equal(garageView(garage, "unknown"), garage);
  assert.equal(garage.vehicles.length, 2);
});
