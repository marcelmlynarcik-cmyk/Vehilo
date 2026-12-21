import "server-only";
import { isAdminEmail } from "@/lib/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendContent } from "@/lib/mail";
import type { Database } from "@/types/database";

type Account = Database["public"]["Functions"]["inactive_accounts"]["Returns"][number];
type Client = NonNullable<ReturnType<typeof getSupabaseAdminClient>>;

export function notice(stage: "hello"|"first"|"final", lang: string, deadline: string) {
  const sk = lang === "sk";
  const date = new Date(deadline).toLocaleDateString(sk ? "sk-SK":"cs-CZ",{timeZone:"Europe/Prague"});
  const subject = stage === "hello" ? (sk ? "Ako sa má tvoje auto?" : "Jak se má tvoje auto?")
    : stage === "first" ? (sk ? "Plánované vymazanie účtu Vehilo" : "Plánované smazání účtu Vehilo")
    : (sk ? "Posledné upozornenie pred vymazaním účtu" : "Poslední upozornění před smazáním účtu");
  const body = stage === "hello" ? (sk
    ? "Už pol roka sme ťa vo Vehile nevideli. Skontroluj si termín STK alebo doplň posledný servis."
    : "Už půl roku jsme tě ve Vehilu neviděli. Zkontroluj si termín STK nebo doplň poslední servis.")
    : (sk ? "Pre neaktivitu plánujeme od " + date + " natrvalo vymazať tvoj účet vrátane záznamov, fotiek a príloh."
      : "Kvůli neaktivitě plánujeme od " + date + " trvale smazat tvůj účet včetně záznamů, fotek a příloh.");
  const help = sk ? "Otvor Vehilo a prihlás sa, aby si účet zachoval. Údaje si môžeš exportovať v nastaveniach."
    : "Otevři Vehilo a přihlas se, aby ti účet zůstal. Údaje si můžeš exportovat v nastavení.";
  const home = "https://www.vehilo.eu/dashboard";
  const link = "https://www.vehilo.eu/settings#export";
  const action = sk ? "Otvoriť Vehilo" : "Otevřít Vehilo";
  const download = sk ? "Export údajov" : "Export dat";
  return {subject, text:[subject,body,help,home,link,"info@vehilo.eu"].join("\n\n"),
    html:`<div style="background:#07141e;color:#eef6fa;font:16px/1.6 Arial;padding:24px">
    <img width="104" alt="Vehilo" style="background:white;padding:10px;border-radius:10px" src="https://www.vehilo.eu/mail/vehilo.png">
    <h1 style="font-size:24px">${subject}</h1><p>${body}</p><p>${help}</p>
    <a style="display:inline-block;background:#34d7bb;color:#05221e;padding:12px 20px;border-radius:12px;font-weight:bold" href="${home}">${action} →</a>
    <p><a style="color:#42e1bd" href="${link}">${download}</a> · info@vehilo.eu</p></div>`};
}

export async function inactiveList(db: Client) {
  if (!process.env.VEHILO_ADMIN_EMAILS?.trim()) throw Error("Missing admin exclusions");
  const rows: Account[] = [];
  for (let start=0;;start+=500) {
    const {data} = await db.rpc("inactive_accounts").range(start,start+499).throwOnError();
    rows.push(...data.filter(row=>!isAdminEmail(row.address)));
    if (data.length<500) return rows;
  }
}

export async function inactivitySummary(db: Client) {
  const accounts = await inactiveList(db);
  const cutoff = Date.now() + 30*86400000;
  const planned = accounts.filter(a => Date.parse(a.deadline) <= cutoff);
  return {inactive:accounts.length, planned:planned.length, nearest:planned.map(a => a.deadline).sort()[0]};
}

export async function processAccount(db: Client, row: Account) {
  const {uid,stage,seen,address} = row;
  if (!stage || isAdminEmail(address)) return false;
  if (stage === "delete") {
    const {data} = await db.rpc("retire_account",{target:uid,expected:seen,expected_email:address}).throwOnError();
    return data;
  }
  const column = ({hello:"hello_at", first:"first_at", final:"final_at"} as const)[stage];
  const lease = new Date(Date.now()+3600000).toISOString();
  const {data} = await db.from("account_activity").update({lease_until:lease})
    .eq("user_id",uid).eq("active_at",seen).is(column,null)
    .or("lease_until.is.null,lease_until.lt."+new Date().toISOString()).select("user_id").throwOnError();
  if (!data.length) return false;
  const days = stage === "first" ? 30 : 7;
  const earliest = new Date(Math.max(Date.parse(row.deadline),Date.now()+days*86400000));
  const result = await sendContent(address, notice(stage,row.lang,earliest.toISOString()),"report");
  if (result !== "accepted") throw Error("SMTP unavailable");
  const update: Database["public"]["Tables"]["account_activity"]["Update"] = {lease_until:null};
  update[column] = new Date().toISOString();
  await db.from("account_activity").update(update)
    .eq("user_id",uid).eq("active_at",seen).eq("lease_until",lease).throwOnError();
  return true;
}

export async function runInactivity() {
  const db = getSupabaseAdminClient();
  if (!db) throw Error("Missing database");
  const totals = { sent:0, deleted:0, failed:0 };
  const rows = (await inactiveList(db)).filter(r=>r.stage);
  for (let i=0;i<rows.length;i+=4) {
    await Promise.all(rows.slice(i,i+4).map(async row=>{
      try {
        if (await processAccount(db,row)) totals[row.stage==="delete"?"deleted":"sent"]++;
      } catch { totals.failed++; }
    }));
  }
  totals.failed += await cleanRetiredFiles(db);
  return totals;
}

export async function cleanRetiredFiles(db: Client, owner?: string) {
  let failed = 0;
  let query = db.from("retired_files").select("*").limit(500);
  if (owner) query = query.like("path", owner + "/%");
  const {data:files} = await query.throwOnError();
  for (const bucket of new Set(files.map(f=>f.bucket))) {
    const paths = files.filter(f=>f.bucket===bucket).map(f=>f.path);
    const {error} = await db.storage.from(bucket).remove(paths);
    if (error) failed++;
    else await db.from("retired_files").delete().eq("bucket",bucket).in("path",paths).throwOnError();
  }
  return failed;
}
