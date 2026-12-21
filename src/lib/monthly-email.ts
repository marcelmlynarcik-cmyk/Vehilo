import "server-only";
import sharp from "sharp";
import { monthlyReports, pragueDay, shiftMonth } from "@/lib/calculations/monthly";
import { predictions } from "@/lib/calculations/predictions";
import { translator } from "@/lib/i18n/messages";
import { reportGarage } from "@/lib/data/report-garage";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendContent } from "@/lib/mail";
import type { GarageData, Profile, Vehicle } from "@/types/domain";

type Client = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
const escape = (s: string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");

async function photo(db: Client, owner: string, vehicle: Vehicle) {
  const path = vehicle.photo_url;
  if (!path?.startsWith(owner + "/vehicles/" + vehicle.id + "/") || !/^[\w./-]+$/.test(path) || path.includes("..")) return;
  const { data } = await db.storage.from("vehicle-photos").download(path);
  if (!data || data.size > 10_000_000) return;
  return sharp(Buffer.from(await data.arrayBuffer()), { limitInputPixels: 40000000 })
    .rotate().resize(480, 270, { fit: "cover" }).jpeg({ quality: 78 }).toBuffer();
}

export async function monthlyContent(data: GarageData, now: Date, loadPhoto: (v: Vehicle) => Promise<Buffer | undefined>) {
  const month = shiftMonth(pragueDay(now).slice(0,7), -1);
  const t = translator(data.profile?.language);
  const sk = t.locale === "sk-SK";
  const fmt = (n: number) => n.toLocaleString(t.locale, { maximumFractionDigits: 2 });
  const units = { liters: "l", gallons: "gal", kWh: "kWh", kg: "kg" };
  const period = new Date(month + "-01").toLocaleDateString(t.locale, { month:"long",year:"numeric",timeZone:"UTC" });
  const title = sk ? "Mesačný prehľad" : "Měsíční přehled";
  const subject = title + " · " + period;
  const url = "https://www.vehilo.eu/statistics?month=" + month + "#monthly";
  const settings = "https://www.vehilo.eu/settings#notifications";
  const forecasts = predictions(data, now);
  const cards: string[] = [];
  const text = [subject];
  const attachments: { cid: string; filename: string; content: Buffer }[] = [];
  for (const { vehicle, current: c, delta } of monthlyReports(data, month)) {
    const forecast = forecasts.find(f => f.vehicle.id === vehicle.id);
    const due = (forecast?.alerts.service ?? []).filter(d =>
      (d.time == null || d.time >= forecast!.today) && (d.km == null || d.km >= 0));
    if (!c.count && !due.length) continue;
    const total = !c.count ? (sk ? "Bez záznamov" : "Bez záznamů") : c.total == null
      ? (sk ? "Rôzne meny nesčítavame" : "Různé měny nesčítáme") : t.currency(c.total,c.currency,2);
    const rows: string[] = [];
    if (delta != null) rows.push((delta > 0 ? "+" : "") + t.currency(delta,c.currency,2) +
      (sk ? " oproti minulému mesiacu" : " oproti minulému měsíci"));
    if (c.total != null) c.parts.forEach((value,i) => rows.push(
      (sk ? ["Palivo a energia","Servis","Výdavky"] : ["Palivo a energie","Servis","Výdaje"])[i] + " · " + t.currency(value/100,c.currency,2)));
    if (c.km != null) rows.push((sk ? "Podľa odpočtov" : "Podle odečtů") + " · " + fmt(c.km) + " km" +
      (c.perKm == null ? "" : " · " + t.currency(c.perKm,c.currency,2) + "/km"));
    for (const x of c.consumption) rows.push((sk ? "Spotreba" : "Spotřeba") + " · " + fmt(x.value) + " " + units[x.unit] + "/100 km");
    const dates = due.map(d => [
      d.suggestionId ? t(d.title) : d.title,
      d.time == null ? null : (d.byMileage ? "odhad " : "") + new Date(d.time).toLocaleDateString(t.locale,{timeZone:"UTC"}),
      d.km == null ? null : (sk ? "ostáva " : "zbývá ") + fmt(d.km) + " km",
    ].filter(Boolean).join(" · "));
    const content = attachments.length < 10 && await loadPhoto(vehicle).catch(() => undefined);
    const cid = "vehicle-" + cards.length + "@vehilo.eu";
    if (content) attachments.push({cid,filename:"auto-" + cards.length + ".jpg",content});
    text.push([vehicle.name,total,...rows,...dates].join("\n"));
    cards.push(`<div style="background:#122631;border:1px solid #28434a;border-radius:16px;margin:16px 0;padding:16px;word-break:break-word">
      ${content ? '<img width="440" style="width:100%;border-radius:12px" alt="" src="cid:' + cid + '">' : ""}
      <h2 style="margin:8px 0;font-size:20px">${escape(vehicle.name)}</h2>
      <strong style="color:#42e1bd;font-size:23px">${escape(total)}</strong>
      ${rows.map(s=>'<p style="margin:6px 0;color:#d4e4ed">'+escape(s)+'</p>').join("")}
      ${dates.length ? '<h3 style="color:#ffcb78;font-size:16px;margin-bottom:6px">'+(sk?"Blíži sa":"Blíží se")+'</h3>'+dates.map(escape).join("<br>") : ""}
    </div>`);
  }
  if (!cards.length) return null;
  const action = sk ? "Otvoriť štatistiky" : "Otevřít statistiky";
  const off = sk ? "Vypnúť e-maily v nastaveniach" : "Vypnout e-maily v nastavení";
  text.push(action+" – "+url,off+" – "+settings);
  const html = `<!doctype html><html lang="${sk?"sk":"cs"}"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;background:#061016;color:white;font:15px/1.5 Arial,sans-serif">
    <div style="max-width:520px;margin:auto;padding:16px">
    <div style="background:#10222c url('https://www.vehilo.eu/mail/garage.jpg') left center / cover;border-radius:16px;padding:24px 12px;text-align:right">
      <img src="https://www.vehilo.eu/mail/vehilo.png" width="100" alt="Vehilo" style="padding:8px;background:white;color:#10222c;border-radius:10px">
      <h1 style="font-size:21px;margin:16px 0 0;text-shadow:0 1px 5px #000">${title}</h1><b style="color:#42e1bd">${period}</b>
    </div>${cards.join("")}
    <a href="${url}" style="display:block;border-radius:12px;padding:13px;background:#34d7bb;color:#05221e;font-weight:bold;text-align:center;text-decoration:none">${action} →</a>
    <p style="text-align:center"><a style="color:#c3d6df;font-size:13px" href="${settings}">${off}</a></p></div></body></html>`;
  return { month, attachments, content: { subject, html, text: text.join("\n\n") } };
}

export async function deliverReport(db: Client, profile: Profile, now: Date, test = false) {
  if (!test && !profile.monthly_email) return "skipped";
  const garage = await reportGarage(db, profile);
  const report = await monthlyContent(garage, now, v => photo(db, profile.id, v));
  if (!report) return "empty";
  // A profile address is editable. Send private garage data only to the verified Auth address.
  const { data: { user } } = await db.auth.admin.getUserById(profile.id);
  if (!user?.email_confirmed_at || !user.email || user.id !== profile.id) return "failed";
  const { month, content, attachments } = report;
  if (test) return sendContent(user.email, content, "test", attachments);
  const key = { user_id: profile.id, month: month + "-01" };
  const { error } = await db.from("monthly_emails").insert(key);
  if (error) return error.code === "23505" ? "skipped" : "failed";
  const result = await sendContent(user.email, content, "report", attachments);
  const status = result === "accepted" ? "accepted" : "failed";
  await db.from("monthly_emails").update({status}).match(key).throwOnError();
  return status;
}

export async function testMonthlyEmail(id: string) {
  const db = getSupabaseAdminClient();
  if (!db) return "config";
  const {data} = await db.from("profiles").select("*").eq("id",id).single();
  return data ? deliverReport(db, data, new Date(), true) : "empty";
}

export async function monthlyBatch(now: Date) {
  const db = getSupabaseAdminClient();
  if (!db) throw new Error("Missing admin client");
  const totals = { accepted: 0, skipped: 0, failed: 0 };
  let cursor = "";
  while (true) {
    let query = db.from("profiles").select("*").eq("monthly_email",true).order("id").limit(4);
    if (cursor) query = query.gt("id",cursor);
    const { data } = await query.throwOnError();
    await Promise.all(data.map(async profile => {
      const result = await deliverReport(db, profile, now).catch(() => "failed");
      if (result === "accepted") totals.accepted++;
      else if (result === "skipped" || result === "empty") totals.skipped++;
      else totals.failed++;
    }));
    if (data.length < 4) return totals;
    cursor = data[data.length-1].id;
  }
}
