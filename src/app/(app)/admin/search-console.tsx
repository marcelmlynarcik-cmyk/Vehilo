import { configured, type Report } from "@/lib/gsc";
import { Button } from "@/components/ui/button";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const messages = new Map([
  ["ok", "Přehled byl aktualizován."],
  ["removed", "Přístupové údaje a přehled byly z Vehila odstraněny. Oprávnění můžete odebrat i v účtu Google."],
  ["failed", "Aktualizace se nezdařila. Zkontrolujte konfiguraci a zkuste účet znovu propojit."],
  ["missing", "Vybraný účet nemá přístup k webu Vehilo v Search Console."],
  ["cancelled", "Propojení bylo zrušeno."],
]);

export async function SearchConsole({ id, status }: { id: string; status?: string }) {
  const db = getSupabaseAdminClient();
  const result = await db?.from("gsc_connections").select("report").eq("admin_id", id).maybeSingle();
  const report = result?.data?.report as Report | undefined;
  const total = report?.totals;
  const format = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
  const date = (value: string) => new Date(value).toLocaleDateString("cs-CZ", { timeZone: "UTC" });
  return (
    <section id="seo" className="scroll-mt-32 space-y-3 rounded-2xl border border-border p-4 text-sm">
      <h2 className="text-lg font-bold">Google Search Console</h2>
      {status && <p role="status">{messages.get(status)}</p>}
      {report && <>
        <p>{report.site} · {date(report.startDate)} – {date(report.endDate)}</p>
        {total ? (
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Object.entries({
              Kliknutí: format(total.clicks), Zobrazení: format(total.impressions),
              CTR: format(total.ctr * 100) + " %", "Průměrná pozice": format(total.position),
            }).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-white/5 p-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        ) : <p>Za toto období zatím Google nevrátil žádná data.</p>}
        {[report.queries, report.pages].map((rows, i) => rows.length > 0 && (
          <details key={i}>
            <summary className="cursor-pointer py-2">{i ? "Stránky" : "Vyhledávací dotazy"} podle kliknutí</summary>
            {rows.map(row => (
              <p key={row.keys?.[0]} className="flex justify-between gap-3 border-t py-2">
                <span className="[overflow-wrap:anywhere]">{row.keys?.[0]}</span><strong>{format(row.clicks)}</strong>
              </p>
            ))}
          </details>
        ))}
      </>}
      {!configured || !db ? <p>Čeká na konfiguraci serveru.</p> : result?.error ?
        <p>Úložiště přehledu není dostupné.</p> :
        <p className="text-muted-foreground">Pouze čtení pro Vehilo. Posledních 28 dní s třídenním odstupem. Data se obnoví na vyžádání.</p>}
      <form method="post" action="/api/admin/google/callback" className="flex flex-wrap gap-2">
        {report && configured && <Button type="submit" name="action" value="refresh">Aktualizovat</Button>}
        {configured && db && !result?.error && <Button type="submit" name="action" value="connect" variant="outline">
          {report ? "Znovu propojit" : "Propojit s Googlem"}
        </Button>}
        {report && <Button type="submit" name="action" value="disconnect" variant="outline">Odpojit</Button>}
      </form>
    </section>
  );
}
