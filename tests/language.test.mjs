import test from "node:test";
import assert from "node:assert/strict";
import { translator } from "../src/lib/i18n/messages.ts";
import { garageCsv } from "../src/lib/garage-csv.ts";

test("translations are isolated by language and default to Czech", () => {
  const sk = translator("sk");
  for (const language of [null, undefined, "cs", "unknown"]) {
    assert.equal(translator(language)("Přehled"), "Přehled");
    assert.equal(sk("Přehled"), "Prehľad");
  }
  assert.equal(sk("constructor"), "constructor");
  assert.equal(sk("Neznáma hodnota"), "Neznáma hodnota");
  assert.match(sk.currency(123, "CZK"), /CZK/);
  assert.match(sk.currency(123, "EUR"), /€/);
});

test("CSV translates headers without translating user data", () => {
  const csv = garageCsv("vehicles", [{ name: "Přehled", notes: "Nastavení" }], [], translator("sk"));
  assert.match(csv.split("\r\n")[0], /EČV/);
  assert.match(csv.split("\r\n")[1], /Přehled.*Nastavení/);
});
