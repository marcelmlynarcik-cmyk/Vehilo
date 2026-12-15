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
const { predictions } = await import("../src/lib/calculations/predictions.ts");
const now = new Date("2026-03-30T12:00Z");
const date = days => new Date(+now + days * 86400000).toISOString().slice(0,10);
const row = (days, mileage) => ({ vehicle_id: "a", date: date(days), mileage });
const vehicle = { id:"a", status:"active", current_mileage: 0, powertrain_type:"diesel", fuel_tank_size:50 };
const forecast = (extra = {}) => predictions({
  vehicles:[vehicle], expenses:[], reminders:[], serviceEntries:[], energyEntries:[], ...extra,
}, now)[0];

test("weights non-overlapping windows and isolates vehicles, duplicate days and future readings", () => {
  const expenses = [row(-180,0),row(-90,900),row(-30,2100),row(0,3000),row(0,2800),
    row(1,5000),{...row(-5,4000), vehicle_id:"b"}];
  assert.equal(forecast({expenses}).drive.daily,23);
  assert.equal(forecast({expenses:[row(-40,0),row(0,400)]}).drive.daily,10);
  assert.equal(forecast({vehicles:[{...vehicle,status:"sold"}]}),undefined);
});

test("insufficient, old, reversed or stationary readings preserve calendar due dates", () => {
  for (const expenses of [[],[row(-1,0),row(0,500)],[row(-100,0),row(-70,500)],
    [row(-20,500),row(0,400)],[row(-10,300),row(0,300)]]) {
    const result = forecast({expenses, reminders:[{vehicle_id:"a",due_date:date(8),next_due_mileage:1000}]});
    assert.equal(result.drive.daily,null);
    assert.equal(result.deadlines[0].time,Date.parse(date(8)));
  }
});

test("earlier of calendar and mileage wins across DST and completed reminders disappear", () => {
  const r = {vehicle_id:"a",next_due_mileage:400,last_done_mileage:0};
  const { deadlines } = forecast({expenses:[row(-30,0),row(0,300)],
    reminders:[{...r,due_date:date(15)},{...r,due_date:date(7)},{...r,status:"done"}]});
  assert.deepEqual(deadlines.map(d=>d.time),[Date.parse(date(7)),Date.parse(date(10))]);
  assert.equal(deadlines[1].progress,75);
});

test("partial fills count, prices use the median and range stops after a partial fill", () => {
  const fuel = (days, km, quantity, full_tank) => ({...row(days,km),quantity,full_tank,
    total_price:quantity*35,entry_type:"fuel",quantity_unit:"liters"});
  const energyEntries = [fuel(-30,0,50,true),fuel(-15,300,10,false),fuel(0,600,20,true)];
  const [e] = forecast({energyEntries}).energy;
  assert.equal(e.cost,1050);
  assert.equal(e.range,900);
  assert.equal(forecast({energyEntries:[...energyEntries,fuel(0,650,2,false)]}).energy[0].range,null);
  const dual = forecast({energyEntries:[...energyEntries,...energyEntries.map(entry=>({...entry,entry_type:"lpg"}))]});
  assert.equal(dual.energy.length,2);
  assert.equal(dual.energy[0].range,null);
});

test("suggestions require repeated service, avoid duplicate reminders and separate currencies", () => {
  const serviceEntries = [row(-60,100),row(-30,500),row(0,1100)].map((s,i)=>({
    ...s,service_type:"Motor",description:"Výmena motorového oleja",currency:i ? "CZK":"EUR",total_cost:i ? 500 : 20,
  }));
  const [s] = forecast({serviceEntries}).suggestions;
  assert.equal(s.target,1600);
  assert.equal(s.price.cost,500);
  assert.equal(forecast({serviceEntries,reminders:[{vehicle_id:"a",title:"Výměna motorového oleje"}]}).suggestions.length,0);
});

test("broad categories and mixed tasks never trigger mileage advice", () => {
  for (const service_type of ["Motor", "Karoserie a skla", "Brzdy", "Pneumatiky"]) {
    const serviceEntries = [row(-60,100),row(-30,500),row(0,1100)].map(s=>({...s,service_type}));
    assert.deepEqual(forecast({serviceEntries}).suggestions,[]);
    const descriptions = ["Výmena rozvodov","Výmena motorového oleja","Výmena rozvodov"];
    assert.deepEqual(forecast({serviceEntries:serviceEntries.map((s,i)=>({...s,description:descriptions[i]}))}).suggestions,[]);
  }
});

test("tire seasons roll forward independently and respect existing reminders", () => {
  const expenses = [{...row(-30,100),category:"Pneumatiky"}];
  assert.deepEqual(forecast({expenses}).seasons.map(s=>s.time),["2026-04-01","2026-10-15"].map(Date.parse));
  const reminders = [{vehicle_id:"a",title:"Přezutí na letní pneumatiky",category:"Pneumatiky"}];
  assert.deepEqual(forecast({expenses,reminders}).seasons.map(s=>s.time),[Date.parse("2026-10-15")]);
  const [later] = predictions({vehicles:[vehicle],expenses,serviceEntries:[],energyEntries:[],reminders:[]},new Date("2026-12-01"));
  assert.equal(later.seasons[0].time,Date.parse("2027-04-01"));
});
