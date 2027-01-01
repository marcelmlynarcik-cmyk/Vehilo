import { RefreshPanel } from "./refresh-panel";
import { ChartCard } from "@/components/charts/basic-charts";
import { configured, federationEnabled, type Report } from "@/lib/gsc";
import { Button } from "@/components/ui/button";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

function isStale(timestamp: string) {
  return Date.now() - Date.parse(timestamp) > 36 * 3600000;
}

const messages = new Map([
  ["access", "Přístup byl odmítnut. Zkontrolujte přihlášení správce."],
  ["network", "Výsledek se nepodařilo ověřit. Zkontrolujte připojení a čas poslední aktualizace."],
  ["oidc", "Vercel neposkytl identitu nasazení."],
  ["sts", "Google nepřijal identitu Vercelu. Zkontrolujte poskytovatele, audience a podmínky."],
  ["iam", "Zkontrolujte zapnutí IAM Service Account Credentials API a roli Workload Identity User u účtu vehiloseo."],
  ["search", "Servisní účet nedokázal načíst statistiky Vehila ze Search Console."],
  ["inspection", "Servisní účet nedokázal ověřit indexaci URL. Zkontrolujte jeho oprávnění v Search Console."],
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
  const previous = report?.previous;
  const map = report?.sitemap;
  const inspections = report?.inspections ?? [];
  const indexed = inspections.filter(item => item.verdict === "PASS").length;
  const metrics = [
    ["clicks", "Kliknutí"], ["impressions", "Zobrazení"],
    ["ctr", "Míra prokliku (CTR)"], ["position", "Průměrná pozice"],
  ] as const;
  const format = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
  const date = (value: string) => new Date(value).toLocaleDateString("cs-CZ", { timeZone: "UTC" });
  return (
    <section id="seo" className="scroll-mt-32 space-y-3 rounded-2xl border border-border p-4 text-sm">
      <h2 className="text-lg font-bold">Google Search Console</h2>
      <p className="text-muted-foreground">Výsledky za 28 dní s třídenním odstupem. Automatická kontrola denně kolem 10.00 UTC.</p>
      {report?.updatedAt && <p>Poslední aktualizace · {new Date(report.updatedAt).toLocaleString("cs-CZ", { timeZone: "Europe/Prague" })} (Praha)
        {isStale(report.updatedAt) && <span className="block text-amber-300">Data jsou starší než 36 hodin.</span>}
      </p>}
      <RefreshPanel initial={status} messages={messages} enabled={Boolean(report && (configured || federationEnabled))} />
      {report && <>
        {report.fallbackStage && <p className="text-amber-300">Použito záložní připojení. {messages.get(report.fallbackStage)}</p>}
        {inspections.length > 0 && (
          <details id="indexace" className="rounded-xl bg-teal-300/10 px-3">
            <summary className="cursor-pointer py-3 font-semibold text-teal-300">Google potvrdil indexaci {indexed} z {inspections.length} stránek</summary>
            {inspections.slice().sort((a,b) => Number(a.verdict === "PASS") - Number(b.verdict === "PASS")).map(item => (
              <div key={item.url} className="grid gap-1 border-t py-3 sm:grid-cols-2">
                <a className="text-teal-300 underline [overflow-wrap:anywhere]" href={item.url}>
                  {new URL(item.url).pathname === "/" ? "Úvod" : new URL(item.url).pathname}
                </a>
                <div>
                  <strong>{item.verdict === "PASS" ? "Indexováno" :
                    item.verdict === "FAIL" || item.verdict === "NEUTRAL" ? "Neindexováno" : "Neověřeno"}</strong>
                  {item.reason && <p className="text-muted-foreground">{item.reason}</p>}
                  {item.crawled && <p>Google stránku prošel {date(item.crawled)}</p>}
                </div>
              </div>
            ))}
          </details>
        )}
        <p>{report.site} · {date(report.startDate)} – {date(report.endDate)}</p>
        {previous && <p className="text-muted-foreground">Předchozí období · {date(previous.startDate)} – {date(previous.endDate)}</p>}
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {metrics.map(([key, label]) => {
            const value = (row: Report["totals"]) => !row ? "—" :
              key === "ctr" ? format(row.ctr * 100) + " %" : format(row[key]);
            return (
              <div key={key} className="rounded-xl bg-white/5 p-3 [overflow-wrap:anywhere]">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-xl font-bold">{value(report.totals)}</dd>
                {previous && <dd className="text-xs text-muted-foreground">Dříve {value(previous.totals)}</dd>}
              </div>
            );
          })}
        </dl>
        {!report.totals && <p>Za toto období zatím Google nevrátil žádná data.</p>}
        {!!report.history?.length && (
          <details>
            <summary className="cursor-pointer py-3 font-semibold">Vývoj indexace</summary>
            {report.history.slice().reverse().map(point => (
              <p key={point.day} className="border-t py-2 text-sm">
                {date(point.day)} · potvrzeno {point.indexed} z {point.total} · neověřeno {point.unknown}
              </p>
            ))}
          </details>
        )}
        {report.daily && report.totals && (
          <div className="grid min-w-0 gap-3 xl:grid-cols-2">
            {metrics.slice(0, 2).map(([key, label]) => (
              <ChartCard key={key} title={label + " po dnech"} type="bar" valueLabel={label}
                data={report.daily!.map(day => ({
                  name: date(day.date).replace(/\d{4}$/, "").trim(),
                  value: key === "clicks" ? day.clicks : day.impressions,
                }))} />
            ))}
          </div>
        )}
        <section className="space-y-2 rounded-xl border p-4 text-sm">
          <h3 className="font-semibold">Mapa webu · <a className="text-teal-300 underline" href="/sitemap.xml">sitemap.xml</a></h3>
          {!map ? <p>Stav se zobrazí po příští aktualizaci.</p> :
            map.status === "unavailable" ? <p>Stav mapy se nepodařilo načíst.</p> :
            map.status === "missing" ? <p>Google mapu v seznamu této služby nevrátil. Ověřte její odeslání v Search Console.</p> :
            <>
              <p>{map.status === "pending" ? "Čeká na zpracování" : map.status === "unread" ? "Bez potvrzeného stažení" : "Staženo"}
                {map.downloaded && " · poslední stažení " + date(map.downloaded)}</p>
              <p>Webové adresy podle Googlu: {map.submitted ?? "—"} · chyby: {map.errors} · upozornění: {map.warnings}</p>
            </>}
          <a className="inline-block py-1 text-teal-300 underline"
            href={"https://search.google.com/search-console/sitemaps?resource_id=" + encodeURIComponent(report.site)}>
            Otevřít mapy webu v Google Search Console
          </a>
        </section>
        {[report.queries, report.pages].map((rows, i) => rows.length > 0 && (
          <details key={i}>
            <summary className="cursor-pointer py-2">{i ? "Stránky" : "Vyhledávací dotazy"} podle kliknutí</summary>
            {rows.map(row => (
              <p key={row.keys?.[0]} className="grid gap-1 border-t py-2 sm:grid-cols-2">
                <span className="[overflow-wrap:anywhere]">{row.keys?.[0]}</span><span>{format(row.clicks)} kliknutí · {format(row.impressions)} zobrazení · pozice {format(row.position)}</span>
              </p>
            ))}
          </details>
        ))}
      </>}
      {(!configured && !federationEnabled) || !db ? <p>Čeká na konfiguraci serveru.</p> : result?.error ?
        <p>Úložiště přehledu není dostupné.</p> :
        null}
      <details className="border-t" open={!report}>
      <summary className="cursor-pointer py-3 font-semibold">Nastavení připojení ke Googlu</summary>
      {report && <p className="mb-3">Pouze čtení · {report.source === "service" ? "Servisní účet Vercel → Google" : "Google OAuth"}</p>}
      <form method="post" action="/api/admin/google/callback" className="flex flex-wrap gap-2">
        {federationEnabled && db && !result?.error && report?.source !== "service" && (
          <Button type="submit" name="action" value="service">Ověřit servisní účet</Button>
        )}
        {configured && db && !result?.error && <Button type="submit" name="action" value="connect" variant="outline">
          {report ? "Znovu propojit" : "Propojit s Googlem"}
        </Button>}
        {report && <Button type="submit" name="action" value="disconnect" variant="outline">Odpojit</Button>}
      </form>
      </details>
    </section>
  );
}
