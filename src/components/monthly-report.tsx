import Link from "next/link";
import { monthlyReports, pragueDay, shiftMonth } from "@/lib/calculations/monthly";
import { translator } from "@/lib/i18n/messages";
import type { GarageData } from "@/types/domain";

export function MonthlyReport({ data, requested }: { data: GarageData; requested?: string }) {
  const latest = shiftMonth(pragueDay(new Date()).slice(0,7), -1);
  const month = requested && /^20\d\d-(0[1-9]|1[012])$/.test(requested) && requested <= latest ? requested : latest;
  const reports = monthlyReports(data, month);
  if (!reports.length) return null;
  const t = translator(data.profile?.language);
  const sk = t.locale === "sk-SK";
  const label = (m: string) => new Date(m + "-01").toLocaleDateString(t.locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const units = { liters: "l", gallons: "gal", kWh: "kWh", kg: "kg" };
  const nav = (step: number, title: string) => <Link className="rounded-xl border px-4 py-2 text-teal-300" aria-label={title}
    href={"/statistics?month=" + shiftMonth(month, step) + "#monthly"}>{step < 0 ? "←" : "→"}</Link>;
  return <section id="monthly" className="scroll-mt-32 space-y-4 rounded-3xl border bg-card p-4">
    <h2 className="text-xl font-bold">{sk ? "Mesačný prehľad" : "Měsíční přehled"}</h2>
    <div className="flex items-center justify-between font-semibold">
      {month > "2000-01" ? nav(-1, sk ? "Predošlý mesiac" : "Předchozí měsíc") : <span/>}
      {label(month)}
      {month < latest ? nav(1, sk ? "Ďalší mesiac" : "Další měsíc") : <span className="w-12"/>}
    </div>
    {reports.map(({ vehicle, current: c, previous, delta }) => {
      const max = Math.max(c.total ?? 0, previous.total ?? 0, 1);
      return <article key={vehicle.id} className="space-y-3 border-t pt-3 text-sm [overflow-wrap:anywhere]">
        <h3 className="font-bold">{vehicle.name}</h3>
        {!c.count ? <p>{sk ? "Bez záznamov v tomto mesiaci." : "Bez záznamů v tomto měsíci."}</p> : <>
          {[c, previous].map(row => row.total == null ? null :
            <details key={row.month}>
              <summary className="cursor-pointer">
                {label(row.month)} · <strong>{t.currency(row.total, row.currency, 2)}</strong>
                <span className="mt-1 block h-2 rounded-full bg-white/10">
                  <span className={row === c ? "block h-full rounded-full bg-teal-400" : "block h-full rounded-full bg-sky-400"}
                    style={{width: Math.max(0, row.total / max * 100) + "%"}}/>
                </span>
              </summary>
              {["Palivo a energie", "Servis", "Výdaje"].map((name,i) =>
                <p className="mt-2 text-muted-foreground" key={name}>{sk ? ["Palivo a energia","Servis","Výdavky"][i] : name} · {t.currency(row.parts[i]/100,row.currency,2)}</p>)}
            </details>)}
          <p className="text-muted-foreground">{c.total == null || (previous.count && previous.total == null)
            ? (sk ? "Rôzne meny nesčítavame." : "Různé měny nesčítáme.")
            : delta == null ? (sk ? "Chýbajú porovnateľné údaje." : "Chybí srovnatelné údaje.")
            : (delta > 0 ? "+" : "") + t.currency(delta,c.currency,2) + (sk ? " oproti minulému mesiacu" : " oproti minulému měsíci")}</p>
          <div className="flex flex-wrap gap-3 font-semibold text-teal-300">
            {c.km != null && <span>{c.km.toLocaleString(t.locale)} km</span>}
            {c.perKm != null && <span>{t.currency(c.perKm,c.currency,2)}/km</span>}
            {c.consumption.map(x => <span key={x.unit}>{x.value.toLocaleString(t.locale,{maximumFractionDigits:2})} {units[x.unit]}/100 km</span>)}
          </div>
        </>}
      </article>;
    })}
    <p className="text-xs text-muted-foreground">{sk
      ? "Kilometre a cenu za km odhadujeme z odpočtov v mesiaci. Spotreba vyžaduje dve plné tankovania alebo nabitia. Kliknutím na sumu rozbalíš náklady."
      : "Kilometry a cenu za km odhadujeme z odečtů v měsíci. Spotřeba vyžaduje dvě plná tankování nebo nabití. Kliknutím na částku rozbalíš náklady."}</p>
    <Link href="/settings#notifications" className="block text-sm text-teal-300">{sk ? "Nastaviť mesačné upozornenia" : "Nastavit měsíční upozornění"} →</Link>
  </section>;
}
