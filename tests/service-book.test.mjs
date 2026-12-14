import test from "node:test";
import assert from "node:assert/strict";
import { bookPreview } from "../src/lib/service-book.ts";

const entry = {
  id: "1", date: "2026-03-29", mileage: 5000, description: "Výměna oleje",
  parts_changed: "Filtr", service_type: "Údržba", currency: "CZK", total_cost: 123.25,
  notes: "PRIVATE", invoice_url: "PRIVATE",
};
const book = {
  name: "Auto", mileage: 6000, entries: [entry, { ...entry, id: "2", total_cost: 0.5 },
    { ...entry, id: "3", currency: "EUR", total_cost: 80 }],
  reminders: [{ title: "Olej", next_due_mileage: 15000 },
    { title: "STK", next_due_date: "2027-04-15", next_due_mileage: 18000 }],
};

test("costs are summed in cents separately per currency", () => {
  const view = bookPreview(book, true);
  assert.match(view.total, /123,75.*Kč.*80,00.*€/);
  assert.equal(view.upcoming[0].title, "STK");
  assert.match(view.upcoming[0].when, /2027 nebo 18.*km/);
  assert.match(view.upcoming[1].when, /15.*km/);
});

test("sale copy excludes price fields, private notes and invoice links", () => {
  const view = bookPreview(book, false);
  assert.equal(view.total, null);
  assert.ok(view.history.every(row => row.price === null));
  assert.doesNotMatch(JSON.stringify(view), /PRIVATE|123[.,]25|Kč|€/);
  assert.match(view.history[0].details, /Filtr/);
});

test("empty service history has no invented costs or intervals", () => {
  const view = bookPreview({ ...book, entries: [], reminders: [] }, true);
  assert.equal(view.total, "");
  assert.equal(view.history.length + view.upcoming.length, 0);
});
