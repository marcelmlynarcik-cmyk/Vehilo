import { inactivitySummary } from "@/lib/inactivity";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { MailPanel } from "./mail-panel";
import { SearchConsole } from "./search-console";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Car,
  UserPlus,
  FileText,
  Fuel,
  ReceiptText,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { MetricCard } from "@/components/shared/metric-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ChartCard } from "@/components/charts/basic-charts";
import { PageHeader } from "@/components/shared/page-header";
import { requireAdmin } from "@/lib/admin";
import { loadAdminOverview } from "@/lib/data/admin";

const metricIcons = {
  devices: Activity,
  accepted: ShieldCheck,
  failed: AlertTriangle,
  pending: Activity,
  profiles: Users,
  registrations: UserPlus,
  vehicles: Car,
  expenses: ReceiptText,
  energy_entries: Fuel,
  service_entries: Wrench,
  reminders: Activity,
  documents: FileText,
} as const;

const pushKeys = new Set(["devices", "accepted", "failed", "pending"]);

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ gsc?: string }> }) {
  const adminState = await requireAdmin();
  const overview = await loadAdminOverview();

  function renderMetrics(push: boolean) {
    const metrics = overview.metrics.filter(({ key }) => pushKeys.has(key) === push);
    const order = ["profiles", "registrations", "vehicles", "reminders"];
    if (!push) metrics.sort((a, b) => (order.indexOf(a.key) + 1 || 10) - (order.indexOf(b.key) + 1 || 10));
    if (!metrics.length) return null;
    return (
      <section className="space-y-3">
        <h2 className="text-lg font-bold">{push ? "Push připomínky" : "Využití aplikace"}</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {metrics.map((metric) => (
            <MetricCard
              key={metric.key}
              title={metric.label}
              value={metric.value?.toLocaleString("cs-CZ") ?? "—"}
              description={metric.description}
              icon={metricIcons[metric.key as keyof typeof metricIcons] ?? BarChart3}
            />
          ))}
        </div>
        {push && (
          <p className="text-xs text-muted-foreground">
            Přijetí službou nepotvrzuje zobrazení připomínky na zařízení.
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Administrace" description="Uživatelé, viditelnost ve vyhledávání a provoz Vehila." />
      <nav aria-label="Sekce administrace" className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        {[
          ["/admin/feedback", "Zpětná vazba →"],
          ["#seo", "Google a indexace"],
          ["#accounts", "Účty a registrace"],
          ["#notifications", "Push a e-maily"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="flex min-h-12 items-center justify-center rounded-xl border bg-card px-2 text-center font-semibold text-teal-300 hover:bg-muted">{label}</Link>
        ))}
      </nav>

      {overview.errors.length > 0 && (
        <Alert>
          <AlertTriangle />
          <AlertTitle>
            {overview.hasAdminDataSource ? "Některá data se nepodařilo načíst" : "Statistiky nejsou dostupné"}
          </AlertTitle>
          <AlertDescription className="[overflow-wrap:anywhere]">
            {Array.from(new Set(overview.errors)).join(" ")}
          </AlertDescription>
        </Alert>
      )}

      {renderMetrics(false)}
      {adminState.userId && <SearchConsole id={adminState.userId} status={(await searchParams).gsc} />}
      <section id="accounts" className="scroll-mt-32 space-y-3">
        <h2 className="text-lg font-bold">Účty a registrace</h2>
      {overview.hasAdminDataSource && (
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="Registrace za 30 dní"
            type="bar"
            data={overview.newUsersByDay}
            emptyLabel="Denní data nejsou dostupná."
            valueLabel="Noví uživatelé"
          />
          <ChartCard
            title="Registrace za 12 měsíců"
            type="bar"
            data={overview.newUsersByMonth}
            emptyLabel="Měsíční data nejsou dostupná."
            valueLabel="Noví uživatelé"
          />
        </div>
      )}


        <InactiveAccounts />
      </section>
      <div id="notifications" className="scroll-mt-32">{renderMetrics(true)}</div>


      <MailPanel />
      <details className="rounded-2xl border border-border p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Technické údaje</summary>
        <div className="mt-3 space-y-1 text-muted-foreground [overflow-wrap:anywhere]">
          <p>Správce · {adminState.email}</p>
          <p>Prostředí · {process.env.NODE_ENV === "production" ? "Produkční sestavení" : "Vývoj"}</p>
          <p>Admin klient Supabase · {overview.hasAdminDataSource ? "Nastaven" : "Chybí konfigurace"}</p>
        </div>
      </details>
    </div>
  );
}

async function InactiveAccounts() {
  const db = getSupabaseAdminClient();
  const summary = db ? await inactivitySummary(db).catch(() => null) : null;
  const nearest = summary?.nearest;
  return <section className="rounded-2xl border p-4 text-sm">
    <h2 className="mb-3 text-lg font-bold">Neaktivní účty</h2>
    {!summary ? <p>Statistiky nejsou dostupné.</p> : <>
      <div className="grid grid-cols-2 gap-3">
        {[[ "Bez aktivity 6+ měsíců", summary.inactive ],["Plánovaný výmaz do 30 dnů",summary.planned]].map(([label,count])=>
          <div className="rounded-xl bg-muted/40 p-3" key={label}>{label}<strong className="block text-xl">{count}</strong></div>)}
      </div>
      {nearest && <p>Nejbližší termín · {new Date(nearest).toLocaleDateString("cs-CZ",{timeZone:"Europe/Prague"})}</p>}
      <p className="mt-2 text-muted-foreground">Bez vozidel 12 měsíců, s vozidly 24 měsíců. Výmaz vyžaduje obě upozornění. Správci jsou vynecháni.</p>
    </>}
  </section>;
}
