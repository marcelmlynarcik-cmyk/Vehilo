import type { GarageData, Vehicle } from "@/types/domain";

const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" });
const cents = (n: number) => Math.round(n * 100);

export function ownership(data: GarageData, v: Vehicle, now = new Date()) {
  const today = calendar.format(now);
  const start = v.purchase_date;
  const days = start && start <= today && v.status === "active"
    ? (Date.parse(today) - Date.parse(start)) / 86400000 : null;
  const km = v.purchase_mileage != null && v.current_mileage > v.purchase_mileage
    ? v.current_mileage - v.purchase_mileage : null;
  const parts = [0,0,0];
  let mixed = false;
  let records = 0;
  function add(row: { vehicle_id:string; date:string; currency?:string }, index:number, amount:number) {
    if (row.vehicle_id !== v.id || row.date > today || (start && row.date < start)) return;
    if (row.currency && row.currency !== v.currency) mixed = true;
    records++;
    parts[index] += cents(amount);
  }
  data.energyEntries.forEach(r => add(r,0,r.total_price));
  data.serviceEntries.forEach(r => add(r,1,r.total_cost));
  data.expenses.forEach(r => add(r,2,r.amount));
  const operating = mixed ? null : parts.reduce((sum,n) => sum+n,0)/100;
  const loss = v.purchase_price == null || v.current_value == null ? null
    : (cents(v.purchase_price)-cents(v.current_value))/100;
  const total = loss == null || operating == null ? null : (cents(operating)+cents(loss))/100;
  const basis = total ?? operating;
  const daily = basis != null && days && days > 0 ? basis/days : null;
  const annual = daily == null ? null : daily*365.2425;
  const scenario = !mixed && records && days && days >= 90 && km ? {
    km: Math.round(km*365.2425/days),
    energyRate: parts[0]/100/km,
    other: (parts[1]+parts[2])/100*365.2425/days,
  } : null;
  return { currency:v.currency, purchase:v.purchase_price, value:v.current_value, start,
    parts:parts.map(n=>n/100), km, days, records, mixed, loss, operating, total,
    perKm: basis != null && km ? basis/km : null, daily, annual, scenario };
}

export function simulate(s: NonNullable<ReturnType<typeof ownership>["scenario"]>, km:number) {
  return Math.round((s.energyRate*km+s.other)*100)/100;
}

export function fleetOwnership(data:GarageData, currency:string, now=new Date()) {
  const cars = data.vehicles.map(v=>ownership(data,v,now));
  const comparable = cars.every(c=>c.currency===currency && !c.mixed);
  const total = comparable && cars.every(c=>c.total!=null) ? cars.reduce((n,c)=>n+cents(c.total!),0)/100 : null;
  const km = comparable && cars.every(c=>c.km!=null) ? cars.reduce((n,c)=>n+c.km!,0) : 0;
  return {total, perKm: total!=null && km ? total/km : null,
    operatingRate: km ? cars.reduce((n,c)=>n+c.operating!,0)/km : null};
}
