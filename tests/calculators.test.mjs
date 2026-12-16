import test from "node:test";
import assert from "node:assert/strict";
import { calculate, calculators } from "../src/lib/calculators.ts";

test("published calculator examples match the explanations", () => {
  const values = calculators.map(tool => calculate(tool, tool.fields.map(field => field[1])).result);
  assert.deepEqual(values, [6.5, 3, 702, 6000]);
});

test("distance and years must be positive, invalid numbers are rejected", () => {
  for (const tool of calculators) {
    const values = tool.fields.map(field => field[1]);
    const index = tool.fields.findIndex(field => field[2]);
    for (const bad of ["0", "", "-2", "abc", "1e10", "0.1,2", "1.00001"]) {
      values[index] = bad;
      assert.deepEqual(calculate(tool, values), { invalid: index, result: null });
    }
  }
});

test("trip costs include fees and accept Czech decimal notation", () => {
  for (const rate of ["6.5", "6,5"]) {
    assert.equal(calculate(calculators[2], ["200", rate, "40", "80"]).result, 600);
  }
  assert.equal(calculate(calculators[1], ["100", "0", "0"]).result, 0);
});
