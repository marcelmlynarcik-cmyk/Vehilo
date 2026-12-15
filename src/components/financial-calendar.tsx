import type { financialCalendar } from "@/lib/calculations/financial-calendar";
import { formatCurrency } from "@/lib/calculations/costs";
import { Card, CardContent } from "@/components/ui/card";

type Budget = ReturnType<typeof financialCalendar>;
const date = (time: number) => new Date(time).toLocaleDateString("cs-CZ", { timeZone: "UTC" });
const money = (cents: number, currency: string) => formatCurrency(cents / 100, currency, 2);

export function FinancialCalendar({ budget: { months, totals } }: { budget: Budget }) {
  const amounts = months.map((month) =>
    totals.map(({ currency }) => ({
      currency,
      value: month.items.filter((i) => i.currency === currency).reduce((sum, i) => sum + (i.cents ?? 0), 0),
    })),
  );
  const peak = Math.max(1, ...amounts.map((row) => row[0]?.value ?? 0));
  return (
    <Card>
      <CardContent className="space-y-4">
        <h3 className="text-lg font-bold">Finanční kalendář · 12 měsíců</h3>
        <p className="text-muted-foreground">
          Od {date(months[0].start)} do {date(months[11].end - 1)}. Součty zahrnují jen položky se známou
          cenou. Rezerva pokrývá servis a další plánované platby bez paliva a nabíjení.
        </p>
        {!totals.length && <p>Pro odhad nákladů doplňte ceny k záznamům v garáži.</p>}
        {totals.map(({ currency, reserve, energy }) => (
          <dl key={currency} className="grid gap-3 rounded-xl border bg-teal-500/5 p-4 sm:grid-cols-3">
            <div>
              <dt>Odhad za 12 měsíců</dt>
              <dd className="text-lg font-bold">{money(reserve + energy, currency)}</dd>
            </div>
            <div>
              <dt>Měsíční rezerva</dt>
              <dd className="text-lg font-bold text-teal-300">
                {reserve ? money(Math.ceil(reserve / 12), currency) : "—"}
              </dd>
            </div>
            <div>
              <dt>Palivo a energie za měsíc</dt>
              <dd className="text-lg font-bold">{energy ? money(energy / 12, currency) : "—"}</dd>
            </div>
          </dl>
        ))}
        <p className="text-xs text-muted-foreground">
          Rezerva je průměr na měsíc. U brzkých plateb může být potřeba více. Rozbalením období zobrazíte
          položky.
        </p>
        {months.map((month, i) => (
          <details key={month.start} className="border-t pt-3">
            <summary className="cursor-pointer">
              <span className="font-semibold">
                {date(month.start)} – {date(month.end - 1)}
              </span>
              <span className="block text-teal-300">
                {amounts[i]
                  .filter((a) => a.value)
                  .map((a) => money(a.value, a.currency))
                  .join(" · ") || (month.items.length ? "Cena neznámá" : "Bez plánovaných plateb")}
              </span>
              {totals.length === 1 && (
                <span className="mt-2 block h-1.5 rounded-full bg-white/10">
                  <span
                    className="block h-full rounded-full bg-teal-400"
                    style={{ width: (amounts[i][0].value / peak) * 100 + "%" }}
                  />
                </span>
              )}
            </summary>
            {month.items.map((item, j) => (
              <div key={j} className="mt-3 flex flex-wrap justify-between gap-2 rounded-lg bg-white/5 p-3">
                <div>
                  {item.title}
                  <div className="text-xs text-muted-foreground">
                    {!item.energy && date(item.time) + " · "}
                    {item.source}
                  </div>
                </div>
                <strong>
                  {item.cents != null && item.currency ? money(item.cents, item.currency) : "Cena neznámá"}
                </strong>
              </div>
            ))}
          </details>
        ))}
        <p className="text-xs text-muted-foreground">
          Ceny vycházejí z mediánu záznamů ve stejné měně. Palivo a nabíjení počítáme podle délky období. U
          kilometrových limitů zahrnujeme jen nejbližší výměnu. Návrhy nejsou uložené připomínky.
        </p>
      </CardContent>
    </Card>
  );
}
