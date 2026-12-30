import { SharedCars } from "@/components/app-shell/shared-cars";
import { loadShares } from "@/lib/data/family";
import { fleetOwnership } from "@/lib/calculations/ownership";
import { getTranslator } from "@/lib/i18n/server";
import { InstallGuide } from "@/components/settings/install-guide";
import { GarageRecovery } from "@/components/app-shell/garage-recovery";
import Link from "next/link";
import { ArrowUpRight, Car, Plus, Bell, FileText } from "lucide-react";
import { GarageSwitcher } from "@/components/app-shell/garage-switcher";
import { PredictionSummary } from "@/components/predictions";
import { Button } from "@/components/ui/button";
import { ChartCard } from "@/components/charts/basic-charts";
import { loadGarageData } from "@/lib/data/garage";
import { garageView } from "@/lib/calculations/garage-view";
import {
  buildCostCategorySeries,
  buildMonthlyTotalCostSeries,
  calculateCurrentMonthCost,
  calculateRecordedCost,
  } from "@/lib/calculations/costs";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ vehicle?: string }>;
}) {
  const t = await getTranslator();
  const { data: garage, error, authenticated } = await loadGarageData();
  if (error) return <GarageRecovery dashboard />;
  const id = (await searchParams).vehicle;
  const data = garageView(garage, id);
  const selected = garage.vehicles.find((v) => v.id === id);
  const currency = data.profile?.currency ?? "CZK";
  const first = !garage.vehicles.length;
  const shares = first && authenticated ? await loadShares() : [];
  const incoming = shares?.some(s => !s.owner);
  const hasCosts = data.expenses.length + data.serviceEntries.length + data.energyEntries.length > 0;
  const costPerKm = fleetOwnership(data,currency).operatingRate;
  const urgent = data.reminders.filter((r) => r.status === "overdue" || r.status === "due_soon").length;
  const expiring = data.documents.filter(
    (d) => d.status === "expired" || d.status === "expiring_soon",
  ).length;
  const names = new Map<string, number>();
  for (const v of garage.vehicles) names.set(v.name, (names.get(v.name) ?? 0) + 1);
  const options = garage.vehicles.map((v) => ({
    id: v.id,
    name:
      (names.get(v.name) ?? 0) > 1
        ? v.name +
          " · " +
          (v.license_plate || [v.brand, v.model, v.year].filter(Boolean).join(" ")) +
          " · " +
          v.id.slice(-4)
        : v.name,
  }));
  return (
    <div className="space-y-5">
      {first && authenticated && <SharedCars shares={shares} sk={t.locale === "sk-SK"} />}
      {authenticated && !incoming && <InstallGuide />}
      <section
        className="relative isolate overflow-hidden rounded-[26px] border bg-cover bg-[center_66%] p-5 sm:p-7"
        style={{
          backgroundImage:
            "linear-gradient(100deg,rgba(5,11,16,.98),rgba(5,11,16,.33)),url('/pozadie/Garage_hero.png')",
        }}
      >
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-teal-300">
          <Car size={18} />
          {t("Moje garáž")}
        </p>
        <h1 className="break-words text-3xl font-extrabold tracking-tight sm:text-4xl">
          {incoming ? (t.locale === "sk-SK" ? "Vlastné vozidlo je voliteľné" : "Vlastní vozidlo je volitelné") : first ? t("Přidejte první vozidlo") : (selected?.name ?? t("Přehled garáže"))}
        </h1>
        {first && !incoming && (
          <p className="mt-3 max-w-lg text-base leading-relaxed text-slate-200">
            {t("Začněte názvem, značkou, modelem a stavem tachometru. Potom můžete zapsat první tankování, servis nebo termín STK.")}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {options.length > 1 && <GarageSwitcher vehicles={options} selected={selected?.id ?? ""} />}
          <Button asChild variant={first ? "default" : "outline"}>
            <Link href="/vehicles/new">
              <Plus />
              {t("Přidat vozidlo")}
            </Link>
          </Button>
        </div>
        {!first && (
          <dl className="mt-5 grid gap-3 rounded-2xl border bg-background/75 p-4 sm:grid-cols-3">
            {[
              [t("Tento měsíc"), t.currency(calculateCurrentMonthCost(data), currency)],
              [t("Provoz celkem"), t.currency(calculateRecordedCost(data), currency)],
              [t("Provoz na km"), hasCosts && costPerKm != null && costPerKm > 0 ? t.currency(costPerKm, currency, 2) : "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-2 sm:block">
                <dt className="text-sm text-slate-300">{label}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      {!first && (
        <>
          {(urgent > 0 || expiring > 0) && (
            <div className="flex flex-wrap gap-3">
              {urgent > 0 && (
                <Button asChild variant="outline">
                  <Link href="/reminders">
                    <Bell className="text-amber-300" />
                    {t("Blízké a prošlé termíny ·")} {urgent}
                  </Link>
                </Button>
              )}
              {expiring > 0 && (
                <Button asChild variant="outline">
                  <Link href="/documents">
                    <FileText className="text-amber-300" />
                    {t("Končí platnost ·")} {expiring}
                  </Link>
                </Button>
              )}
            </div>
          )}
          <PredictionSummary data={data} />
          {hasCosts ? (
            <div className="grid gap-4 xl:grid-cols-2">
              <ChartCard
                title={t("Měsíční výdaje")}
                type="bar"
                data={buildMonthlyTotalCostSeries(data)}
                valueLabel="Náklady"
              />
              <ChartCard
                title={t("Výdaje podle kategorií")}
                type="pie"
                data={buildCostCategorySeries(data).map(point => ({ ...point, name: t(point.name) }))}
                valueLabel="Náklady"
              />
            </div>
          ) : (
            <p className="rounded-2xl border bg-card p-5">
              {t("Přes tlačítko + zadejte tankování, servis nebo výdaj. Tady pak uvidíte přehled nákladů.")}
            </p>
          )}
          <Button asChild variant="outline">
            <Link href="/statistics">
              {t("Statistiky celé garáže")} <ArrowUpRight />
            </Link>
          </Button>
        </>
      )}
    </div>
  );
}
