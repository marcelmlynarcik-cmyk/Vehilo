import Link from "next/link";
import { driverGroups, type DriverTotal } from "@/lib/calculations/family-month";
import { shiftMonth } from "@/lib/calculations/monthly";

export function DriverSummary({ rows, month, latest, car, sk }: {
  rows: DriverTotal[] | null; month: string; latest: string; car: string; sk: boolean;
}) {
  const locale = sk ? "sk-SK" : "cs-CZ";
  const label = new Date(month + "-01").toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const href = (step: number) => "/family?car=" + car + "&month=" + shiftMonth(month, step) + "#drivers";
  const money = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 });
  return (
    <section id="drivers" className="scroll-mt-24 space-y-3 rounded-3xl border bg-card p-5">
      <h2 className="text-xl font-bold">{sk ? "Náklady podľa vodiča" : "Náklady podle řidiče"}</h2>
      <p className="text-sm text-muted-foreground">
        {sk ? "Podľa toho, kto záznam pridal. Zahŕňa výdavky, tankovanie a nabíjanie bez servisu." :
          "Podle toho, kdo záznam přidal. Zahrnuje výdaje, tankování a nabíjení bez servisu."}
      </p>
      <div className="flex items-center justify-between font-semibold">
        {month > "1900-01" ? <Link className="rounded-xl border px-4 py-3" aria-label={sk ? "Predošlý mesiac" : "Předchozí měsíc"} href={href(-1)}>←</Link> : <span />}
        {label}
        {month < latest ? <Link className="rounded-xl border px-4 py-3" aria-label={sk ? "Ďalší mesiac" : "Další měsíc"} href={href(1)}>→</Link> : <span />}
      </div>
      {!rows ? <p role="alert">{sk ? "Prehľad sa nepodarilo načítať." : "Přehled se nepodařilo načíst."}</p> :
        !rows.length ? <p>{sk ? "Tento mesiac bez záznamov." : "Tento měsíc bez záznamů."}</p> :
        Array.from(driverGroups(rows), ([currency, group]) => (
          <div key={currency} className="space-y-4 border-t pt-3">
            <p className="font-bold">{sk ? "Spolu" : "Celkem"} · {money(group.total / 100)} {currency}</p>
            {group.drivers.map((d, index) => {
              const name = d.owner ? (sk ? "Majiteľ" : "Majitel") : d.author || (sk ? "Vodič" : "Řidič");
              const share = group.total ? Math.round(100 * d.amount / group.total) : 0;
              return (
                <div key={index} className="space-y-2 text-sm">
                  <div className="flex flex-wrap justify-between gap-1 font-semibold">
                    <span className="[overflow-wrap:anywhere]">{name}</span>
                    <span>{money(d.amount / 100)} {currency}{group.total > 0 && " · " + share + " %"}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-teal-300" style={{width: share + "%"}} />
                  </div>
                  <p className="text-muted-foreground">{sk ? "Výdavky" : "Výdaje"} {money(d.costs)} {currency} · {sk ? "Palivo a energia" : "Palivo a energie"} {money(d.energy)} {currency}</p>
                </div>
              );
            })}
          </div>
        ))}
    </section>
  );
}
