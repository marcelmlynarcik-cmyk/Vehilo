import test from "node:test";
import assert from "node:assert/strict";
import { garageRead } from "../src/lib/data/garage-read.ts";

test("garage reads retry a temporary failure with a fresh timeout", async () => {
  const signals = [];
  const result = await garageRead(async signal => {
    signals.push(signal);
    return { status: signals.length === 1 ? 502 : 200 };
  });
  assert.equal(result.status, 200);
  assert.notEqual(signals[0], signals[1]);
});

test("persistent network failure stops after the second attempt", async () => {
  let calls = 0;
  await garageRead(async () => ({ status: 0, attempt: ++calls }));
  assert.equal(calls, 2);
});

test("successful, denied and rate-limited reads are not repeated", async () => {
  for (const status of [200, 401, 403, 429]) {
    let calls = 0;
    await garageRead(async () => ({ status, attempt: ++calls }));
    assert.equal(calls, 1);
  }
});

test("network rejection before a response retries once, application errors do not", async () => {
  let calls = 0;
  const result = await garageRead(async () => {
    if (++calls === 1) throw new TypeError("fetch failed");
    return { status: 200 };
  });
  assert.equal(result.status, 200);
  assert.equal(calls, 2);
  await assert.rejects(garageRead(async () => {
    calls++;
    throw new TypeError("invalid input");
  }), /invalid input/);
  assert.equal(calls, 3);
});
