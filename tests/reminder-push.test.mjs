// Run with Node 24: node --test tests/reminder-push.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import { randomBytes } from "node:crypto";
import webpush from "web-push";
import { calculateStatus, daysUntil } from "../src/lib/reminder-status.ts";

registerHooks({
  resolve(name, context, next) {
    if (name.startsWith("@/")) {
      return { shortCircuit: true, url: new URL("../src/" + name.slice(2) + ".ts", import.meta.url).href };
    }
    if (name === "server-only" || name === "next/server") {
      return { shortCircuit: true, url: "data:text/javascript,export function after(){}" };
    }
    return next(name, context);
  },
});

const keys = webpush.generateVAPIDKeys();
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: "https://local.invalid",
  SUPABASE_SECRET_KEY: "local-test",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: keys.publicKey,
  VAPID_PRIVATE_KEY: keys.privateKey,
  CRON_SECRET: "test-only",
});
const { GET } = await import("../src/app/api/cron/reminder-push/route.ts");
const run = (token = "test-only") => GET(new Request("https://local.invalid", {
  headers: { authorization: `Bearer ${token}` },
}));

test("Prague midnight, daylight saving and combined deadlines", () => {
  assert.equal(daysUntil("2026-03-30", new Date("2026-03-28T23:10Z")), 1);
  assert.equal(daysUntil("2026-10-25", new Date("2026-10-24T22:10Z")), 0);
  const base = { dueDate: null, dueMileage: 1100, currentMileage: 1000, notifyBeforeKm: 100 };
  assert.equal(calculateStatus(base), "due_soon");
  assert.equal(calculateStatus({ ...base, currentMileage: 999 }), "upcoming");
  assert.equal(calculateStatus({ ...base, dueDate: "2000-01-01" }), "overdue");
  assert.equal(calculateStatus({ ...base, dueMileage: 1000, notifyBeforeKm: null }), "due_soon");
});

test("cron rejects an invalid token", async () => {
  assert.equal((await run("wrong")).status, 401);
});

// Exercise the real Supabase query builder against an in-memory PostgREST fixture.
function setup(t, count = 1) {
  const db = {
    profiles: [{ id: "u", language: "cs" }],
    vehicles: [{ id: "v", user_id: "u", current_mileage: 1000, name: "Auto" }],
    reminders: Array.from({ length: count }, (_, i) => ({
      id: String(i).padStart(4, "0"), user_id: "u", vehicle_id: "v", title: "STK",
      status: "upcoming", next_due_mileage: i === count - 1 ? 1000 : 9999,
    })),
    push_subscriptions: [{ id: "s", user_id: "u", enabled: true, subscription: {
      endpoint: "https://push.invalid/test",
      keys: { p256dh: webpush.generateVAPIDKeys().publicKey, auth: randomBytes(16).toString("base64url") },
    } }],
    reminder_push_notifications: [],
  };
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    assert.equal(url.host, "local.invalid");
    const table = db[url.pathname.split("/").pop()];
    const body = init.body && JSON.parse(init.body);
    if (init.method === "POST") {
      if (table === db.smart_alert_events) {
        const fresh = body.filter(b => !table.some(r => r.channel === b.channel && r.user_id === b.user_id && r.alert_key === b.alert_key));
        table.push(...fresh);
        return Response.json(fresh);
      }
      if (table.some(row => row.notification_key === body.notification_key &&
          row.reminder_id === body.reminder_id && row.push_subscription_id === body.push_subscription_id)) {
        return Response.json({ code: "23505" }, { status: 409 });
      }
      const row = { ...body, id: String(table.length), success: false, error: null };
      table.push(row);
      return Response.json(row);
    }
    const rows = table.filter(row => Array.from(url.searchParams).every(([key, filter]) => {
      if (filter.startsWith("eq.")) return String(row[key]) === filter.slice(3);
      if (filter.startsWith("neq.")) return String(row[key]) !== filter.slice(4);
      if (filter.startsWith("gt.")) return row[key] > filter.slice(3);
      if (filter === "not.is.null") return row[key] != null;
      if (filter.startsWith("in.(")) return filter.slice(4,-1).split(",").includes(row[key]);
      return true;
    })).slice(0, Number(url.searchParams.get("limit") ?? table.length));
    if (init.method === "PATCH") rows.forEach(row => Object.assign(row, body));
    return Response.json(rows);
  });
  const send = t.mock.method(webpush, "sendNotification", async (subscription, payload) => {
    assert.ok(webpush.generateRequestDetails(subscription, payload).body.length);
    assert.equal(JSON.parse(payload).url, db.profiles[0].monthly_push ? "/statistics?month=2026-12#monthly" : db.profiles[0].smart_push ? "/predictions" : "/reminders");
  });
  return { db, send };
}

test("two checks, one delivery, and a distinct overdue alert", async t => {
  const { db, send } = setup(t);
  const responses = await Promise.all([run(), run()]);
  assert.deepEqual(responses.map(r => r.status), [200, 200]);
  assert.equal(send.mock.callCount(), 1);
  db.vehicles[0].current_mileage++;
  assert.equal((await run()).status, 200);
  assert.equal(send.mock.callCount(), 2);
  assert.equal(db.reminders[0].status, "overdue");
});

test("confirmed failure can be retried once successfully", async t => {
  const { send } = setup(t);
  send.mock.mockImplementationOnce(async () => { throw Object.assign(new Error("busy"), { statusCode: 503 }); });
  assert.equal((await run()).status, 500);
  assert.equal((await run()).status, 200);
  assert.equal((await run()).status, 200);
  assert.equal(send.mock.callCount(), 2);
});

test("expired endpoint is disabled", async t => {
  const { db, send } = setup(t);
  send.mock.mockImplementationOnce(async () => { throw Object.assign(new Error("gone"), { statusCode: 410 }); });
  await run();
  assert.equal(db.push_subscriptions[0].enabled, false);
  await run();
  assert.equal(send.mock.callCount(), 1);
});

test("document deadline beyond the first 500 records", async t => {
  const { db, send } = setup(t, 501);
  Object.assign(db.reminders.at(-1), {
    title: "Platnost dokumentu: Pojištění", next_due_date: "2000-01-01", next_due_mileage: null,
  });
  assert.equal((await run()).status, 200);
  assert.equal(send.mock.callCount(), 1);
  assert.match(send.mock.calls[0].arguments[1], /Pojištění/);
});

test("completed reminders and other owners do not receive pushes", async t => {
  const { db, send } = setup(t);
  db.reminders[0].status = "done";
  await run();
  db.reminders[0].status = "upcoming";
  db.vehicles[0].user_id = "another";
  await run();
  assert.equal(send.mock.callCount(), 0);
});

test("service worker displays the push and opens the reminders page", async t => {
  const events = {};
  const showNotification = t.mock.fn();
  const openWindow = t.mock.fn();
  t.after(() => { delete globalThis.self; });
  globalThis.self = {
    addEventListener: (name, handler) => { events[name] = handler; },
    location: { origin: "https://local.invalid" },
    registration: { showNotification },
    clients: { matchAll: async () => [], openWindow },
  };
  await import("../public/sw.js");
  const payload = { title: "STK", body: "Termín", url: "/reminders" };
  let pending;
  const waitUntil = value => { pending = value; };
  events.push({ waitUntil, data: { json: () => payload } });
  await pending;
  const [title, options] = showNotification.mock.calls[0].arguments;
  assert.equal(title, payload.title);
  assert.equal(options.body, payload.body);
  events.notificationclick({ waitUntil, notification: { close() {}, data: options.data } });
  await pending;
  assert.equal(openWindow.mock.calls[0].arguments[0], "https://local.invalid/reminders");
});

test("push uses the owner's Slovak preference without rewriting their reminder", async t => {
  const { db, send } = setup(t);
  db.profiles[0].language = "sk";
  db.reminders[0].title = "Přehled";
  await run();
  const payload = JSON.parse(send.mock.calls[0].arguments[1]);
  assert.equal(payload.title, "Pripomienka sa blíži");
  assert.match(payload.body, /Auto: Přehled/);
});

test("smart digest requires opt-in and reserves each device once across concurrent daily jobs", async t => {
  const { db, send } = setup(t, 0);
  db.vehicles[0].status = "active";
  db.smart_alert_events = [];
  db.service_entries = [];
  db.energy_entries = [];
  const now = new Date(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date()));
  db.expenses = Array.from({ length: 7 }, (_, i) => ({
    id: String(i), vehicle_id: "v", user_id: "u", currency: "CZK", category: "Servis", title: "Test",
    date: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0,10),
    amount: i ? 100 : 130,
  }));
  await run();
  assert.equal(send.mock.callCount(), 0);
  Object.assign(db.profiles[0], { smart_push: true, language: "sk" });
  await Promise.all([run(), run()]);
  assert.equal(send.mock.callCount(), 1);
  assert.match(JSON.parse(send.mock.calls[0].arguments[1]).body, /Mesačné.*30 %/);
  db.push_subscriptions.push({ ...db.push_subscriptions[0], id: "another" });
  await run();
  assert.equal(send.mock.callCount(), 2);
});

test("monthly digest uses Prague midnight, previous year, separate consent and one delivery", async t => {
  const { deliverSmartAlerts } = await import("../src/lib/push/smart-delivery.ts");
  const { db, send } = setup(t, 0);
  db.vehicles[0].status = "active";
  db.smart_alert_events = [];
  db.service_entries = [];
  db.energy_entries = [];
  db.expenses = [{ user_id: "u", vehicle_id: "v", currency: "EUR", amount: 125, date: "2026-12-10" }];
  const first = new Date("2026-12-31T23:05Z");
  await deliverSmartAlerts(first);
  db.profiles[0].monthly_push = true;
  await deliverSmartAlerts(new Date("2026-12-31T22:59Z"));
  assert.equal(send.mock.callCount(), 0);
  await Promise.all([deliverSmartAlerts(first), deliverSmartAlerts(first)]);
  assert.equal(send.mock.callCount(), 1);
  assert.match(JSON.parse(send.mock.calls[0].arguments[1]).body, /125 EUR/);
  await deliverSmartAlerts(new Date("2027-02-01T07:00Z"));
  assert.equal(send.mock.callCount(), 1);
});
