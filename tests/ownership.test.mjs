import { test } from "node:test";
import assert from "node:assert/strict";
import { ownership, fleetOwnership, simulate } from "../src/lib/calculations/ownership.ts";

const v = { id:"a", status:"active", currency:"CZK", purchase_price:150000, current_value:45000,
  purchase_date:"2018-01-01", purchase_mileage:100000, current_mileage:250000 };
const row = {vehicle_id:"a",date:"2020-03-10",currency:"CZK"};
const data = {vehicles:[v],expenses:[{...row,amount:22890},{...row,amount:500,date:"2017-12-31"},
  {...row,amount:999,date:"2026-01-02"},{...row,amount:100,vehicle_id:"b"}],
  energyEntries:[{...row,total_price:272667}],serviceEntries:[{...row,total_cost:116719}]};
const now = new Date("2025-12-31T23:10Z");
test("ownership charges only net loss and operating costs since purchase in Prague",()=>{
  const c=ownership(data,v,now);
  assert.equal(c.total,517276);
  assert.equal(c.km,150000);
  assert.equal(c.perKm.toFixed(2),"3.45");
  assert.equal(Math.round(c.annual/12),5388);
  assert.equal(Math.round(c.daily),177);
  assert.equal(fleetOwnership(data,"CZK",now).total,c.total);
  assert.equal(simulate(c.scenario,10000)-simulate(c.scenario,0),18177.8);
});
test("no invented purchase values, mileage, time or mixed currency totals",()=>{
  const partial={...v,purchase_mileage:null,current_value:null,purchase_date:null};
  const c=ownership(data,partial,now);
  assert.equal(c.total,null);
  assert.equal(c.perKm,null);
  assert.equal(c.annual,null);
  assert.equal(c.scenario,null);
  assert.equal(c.operating,412776);
  assert.equal(ownership({...data,expenses:[{...row,currency:"EUR",amount:2}]},v,now).total,null);
  assert.equal(fleetOwnership(data,"EUR",now).total,null);
  assert.equal(ownership(data,{...v,current_value:160000},now).total,402276);
  assert.equal(ownership(data,{...v,purchase_date:"2025-12-30"},now).scenario,null);
  assert.equal(ownership(data,{...v,status:"sold"},now).annual,null);
});
