import test from "node:test";
import assert from "node:assert/strict";
import { reminderDraft } from "../src/lib/record-reminder.ts";

test("STK uses the inspection date, including an older expense", () => {
  assert.deepEqual(reminderDraft({
    date: "2026-07-10", category: "STK", description: "Kontrola", mileage: 420651,
  }), {
    category: "STK/MOT", title: "Technická kontrola STK", dueDate: "2028-07-10",
    lastDate: "2026-07-10", lastMileage: 420651,
  });
});

test("leap day STK suggestion stays in February", () => {
  assert.equal(reminderDraft({ service_type: "STK", date: "2024-02-29", description: "" }).dueDate, "2026-02-28");
});

test("other records leave the next date for the owner to choose", () => {
  const oil = reminderDraft({ service_type: "Výměna oleje", date: "2026-07-10", description: "Olej" });
  assert.equal(oil.dueDate, "");
  assert.equal(oil.title, "Výměna oleje");
  assert.equal(oil.category, "Servis");
  assert.equal(reminderDraft({ category: "Pojištění", description: "Povinné ručení" }).category, "Pojištění");
});
