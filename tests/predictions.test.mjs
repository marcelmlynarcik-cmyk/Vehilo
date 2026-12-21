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

test("Czech and Slovak oil changes share history across word order, brands and grades", () => {
  const oil = (days,km,description) => ({...row(days,km),service_type:"Olej a filtry",description,currency:"CZK",total_cost:"2806.00"});
  const serviceEntries = [
    oil(-90,10000,"Výměna filtrů a oleje"),
    oil(-60,20000,"Výmena oleja a filtrov"),
    oil(-30,30000,"Výmena motorového oleja Castrol 5W-30 + filter"),
    oil(-10,49000,"Olej 0W20 + filtr"),
    ...["Olejový filtr","Výmena olejového filtra","Výměna oleje DSG","Výmena oleja v prevodovke",
      "Doplnenie oleja 5W30","Kontrola oleje","Výměna filtrů bez oleje"].map(description=>oil(-5,49500,description)),
  ];
  const [s] = forecast({serviceEntries,expenses:[row(0,50000)]}).suggestions;
  assert.equal(s.count,4);
  assert.equal(s.average,13000);
  assert.equal(s.interval,10000);
  assert.equal(s.remaining,9000);
  assert.equal(s.price.cost,2806);
  assert.equal(s.draft.lastMileage,49000);
  assert.equal(forecast({serviceEntries,reminders:[{vehicle_id:"a",title:"Výměna oleje a filtru"}]}).suggestions.length,0);
  assert.equal(forecast({serviceEntries,expenses:[row(0,60000)]}).suggestions[0].remaining,-1000);
});

test("explicit oil and filter service counts with a custom description and keeps its reminder category", () => {
  const serviceEntries = [-60,-30,0].map((day,i)=>({
    ...row(day,10000*(i+1)), service_type:"Výměna oleje a filtrů", description:"Castrol",
  }));
  const [s] = forecast({serviceEntries}).suggestions;
  assert.equal(s.draft.category,"Olej a filtry");
  assert.equal(s.target,40000);
  assert.equal(forecast({serviceEntries,reminders:[{vehicle_id:"a",title:"Výměna oleje a filtrů"}]}).suggestions.length,0);
});

test("service date uses the same daily rate as reminders and requires a future target and recent readings", () => {
  const serviceEntries = [-60,-30,0].map((day,i)=>({
    ...row(day,10000+300*i), service_type:"Vzduchový filtr",description:"Výměna vzduchového filtru",
  }));
  const [s] = forecast({serviceEntries,expenses:[row(0,10615)]}).suggestions;
  assert.equal(s.estimated,Date.parse(date(28)));
  const stale = serviceEntries.map((r,i)=>({...r,date:date(-150+i*30)}));
  assert.equal(forecast({serviceEntries:stale}).suggestions[0].estimated,null);
  const oil = serviceEntries.map(r=>({...r,service_type:"Výměna oleje a filtrů"}));
  assert.equal(forecast({serviceEntries:oil,expenses:[row(0,10900)]}).suggestions[0].estimated,null);
});

test("front and rear brake jobs get separate plans after one visit",()=>{
  const serviceEntries=["předních","zadních"].map((side,i)=>({...row(-10,300),id:String(i),service_type:"Výměna "+side+" brzdových destiček"}));
  const result=forecast({serviceEntries});
  assert.equal(result.plans.length,2);
  assert.equal(result.suggestions.length,0);
});

test("insurance repeats only from consistent history, with active reminder taking precedence",()=>{
  const expenses=[-65,-34,-6].map(d=>({...row(d,100),category:"Pojištění",currency:"CZK",amount:123}));
  const f=forecast({expenses});
  assert.equal(f.renewals[0].period,1);
  assert.equal(f.budget.months.length,12);
  assert.equal(f.budget.totals[0].reserve,12*12300);
  const existing=forecast({expenses,reminders:[{vehicle_id:"a",title:"Pojistka",due_date:date(30)}]});
  assert.equal(existing.renewals.length,0);
  assert.equal(existing.budget.totals[0].reserve,12300);
  assert.equal(forecast({expenses:expenses.slice(1)}).budget.totals.length,0);
});

test("rolling budget clamps month ends, separates currencies and excludes the next year",async()=>{
  const {financialCalendar}=await import("../src/lib/calculations/financial-calendar.ts");
  const start=Date.parse("2027-01-31");
  const event={title:"Insurance",time:start,price:{cost:10,currency:"EUR"},repeat:{interval_months:1}};
  const budget=financialCalendar(start,[event,{...event,time:Date.parse("2028-01-31")}],[{title:"Fuel",cost:30}],"CZK");
  assert.deepEqual(budget.totals,[{currency:"EUR",reserve:12000,energy:0},{currency:"CZK",reserve:0,energy:36500}]);
  assert.equal(budget.months[1].start,Date.parse("2027-02-28"));
  assert.equal(budget.months[2].start,Date.parse("2027-03-31"));
});

test("smart consumption compares complete distance-weighted intervals including partial refills", () => {
  const fuel = (days, km, quantity, full = true) => ({
    ...row(days,km), full_tank:full, quantity, quantity_unit:"liters", entry_type:"fuel", total_price:0,
  });
  const energyEntries = [
    fuel(-60,0,50), fuel(-50,500,25), fuel(-40,1000,25), fuel(-30,1500,25),
    fuel(-25,1700,10,false),fuel(-20,2000,20), fuel(-10,2500,30), fuel(-2,3000,30),fuel(0,3200,20,false),
  ];
  assert.deepEqual(forecast({energyEntries}).energy[0].rise, { previous:5, recent:6, percent:20, count:3 });
  assert.equal(forecast({energyEntries:energyEntries.slice(1)}).energy[0].rise,null);
  assert.equal(forecast({energyEntries:energyEntries.map(r=>({...r,quantity:r.full_tank ? 25 : 1}))}).energy[0].rise,null);
});

test("cost alerts cross year boundaries, exclude future and other vehicles and require six comparable months", () => {
  const expenses = ["2025-09","2025-10","2025-11","2025-12","2026-01","2026-02"].map(month =>
    ({vehicle_id:"a",date:month+"-01",amount:1000,currency:"CZK"}));
  const serviceEntries = [{...row(0,100),service_type:"Servis",description:"Oprava",total_cost:1300,currency:"CZK"}];
  const mixed = [...expenses,{...row(1,1),amount:500},{...row(0,10),vehicle_id:"b",amount:500}];
  assert.deepEqual(forecast({expenses:mixed,serviceEntries}).alerts.costs,
    {current:1300,average:1000,currency:"CZK",percent:30});
  assert.equal(forecast({expenses:expenses.slice(1),serviceEntries}).alerts.costs,null);
  assert.equal(forecast({expenses,serviceEntries:[{...serviceEntries[0],total_cost:1299}]}).alerts.costs,null);
  assert.equal(forecast({expenses,serviceEntries:[{...serviceEntries[0],currency:"EUR"}]}).alerts.costs,null);
});

test("oil alerts use the projected date and yield to an active reminder", () => {
  const serviceEntries = [-90,-60,-30].map((d,i)=>({...row(d,10000*(i+1)),id:String(i),
    service_type:"Výměna oleje a filtrů",description:"",currency:"CZK",total_cost:0}));
  const expenses = [row(0,39000)];
  const result = forecast({serviceEntries,expenses});
  assert.equal(result.alerts.service[0].km,1000);
  assert.equal(result.alerts.service[0].time,result.suggestions[0].estimated);
  assert.ok(result.alerts.service[0].time > +now);
  const reminder = {id:"r",vehicle_id:"a",category:"Olej a filtry",title:"Výměna oleje",next_due_mileage:40000};
  const active = forecast({serviceEntries,expenses,reminders:[reminder,{...reminder,id:"r2"}]});
  assert.equal(active.suggestions.length,0);
  assert.equal(active.alerts.service.length,1);
  assert.equal(forecast({serviceEntries,expenses,reminders:[{...reminder,next_due_mileage:60000}]}).alerts.service.length,0);
});

test("duplicate reminder checks normalize title spacing while respecting changed targets", async () => {
  const { sameReminder } = await import("../src/lib/reminder-duplicate.ts");
  const a = {title:"Výměna oleje",next_due_mileage:40000};
  assert.ok(sameReminder(a,{...a,title:" výměna   Oleje "}));
  assert.ok(!sameReminder(a,{...a,next_due_mileage:50000}));
  assert.ok(!sameReminder(a,{...a,next_due_date:"2026-04-04"}));
});

test("expensive service messages respect currency, threshold, overdue dates and renewal cycles", async () => {
  const { smartMessages } = await import("../src/lib/calculations/alert-messages.ts");
  const f = forecast({});
  const due = { id: "r", cycle: "first", time: f.today, price: { cost: 200, currency: "EUR" } };
  f.deadlines = f.alerts.service = [due];
  const messages = (profile = {}) => smartMessages(f, { currency: "EUR", ...profile });
  assert.equal(messages({ currency: "CZK", service_alert_limit: 1 }).length, 0);
  assert.equal(messages({ service_alert_limit: 201 }).length, 0);
  const first = messages()[0].key;
  due.cycle = "second";
  assert.notEqual(messages()[0].key, first);
  due.time--;
  assert.equal(messages().length, 0);
});

test("monthly costs, consumption, partial readings and incomparable currency", async () => {
  const { monthlyReports } = await import("../src/lib/calculations/monthly.ts");
  const data = { vehicles: [{ ...vehicle, currency: "EUR" }], expenses: [
    { ...row(-40, 100), amount: 110, currency: "EUR" }, { ...row(-1, null), amount: 20, currency: "EUR" }
  ], energyEntries: [0,1].map(i => ({ ...row(-20+i*10, 200+i*500), total_price: 40,
    quantity: 25, full_tank: true, quantity_unit: "liters", entry_type: "fuel" })), serviceEntries: [] };
  const report = () => monthlyReports(data,"2026-03")[0];
  assert.equal(report().delta,-10);
  assert.equal(report().current.perKm,0.2);
  assert.equal(report().current.consumption[0].value,5);
  data.expenses[1].currency = "CZK";
  assert.equal(report().current.total,null);
  assert.equal(report().delta,null);
  data.energyEntries.pop();
  assert.equal(report().current.km,null);
});
