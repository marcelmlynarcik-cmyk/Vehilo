import { fleetOwnership } from "@/lib/calculations/ownership";
import { MonthlyReport } from "@/components/monthly-report";
import { getTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ChartCard } from "@/components/charts/basic-charts";
import { MetricCard } from "@/components/shared/metric-card";
import { PageHeader } from "@/components/shared/page-header";
import {
  buildAverageDailyMileageByYearSeries,
  buildCumulativeTotalCostSeries,
  buildCostCategorySeries,
  buildCostTypeDistributionSeries,
  buildMileageMonthSeries,
  buildMonthlyTotalCostSeries,
  buildPurchaseVsCurrentValueSeries,
  buildServiceCostTrendSeries,
  buildVehicleDepreciationSeries,
  buildVehicleCostPer100KmSeries,
  buildVehicleCostSeries,
  calculateAverageMonthlyCost,
  calculateDailyOperatingCost,
  calculateRecordedCost,
  calculateTotalDepreciation,
  findMostExpensiveCategory,
  findMostExpensiveMonth,
  findMostExpensiveVehicle,
  } from "@/lib/calculations/costs";
import { buildConsumptionTrendSeries } from "@/lib/calculations/energy";
import { loadGarageData } from "@/lib/data/garage";

export default async function StatisticsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const t = await getTranslator();
  const { data } = await loadGarageData();
  if (!data.vehicles.length) return (
    <PageHeader title={t("Statistiky")} description={t("Přidejte první vozidlo. Po zapsání tankování, servisu nebo výdaje tu uvidíte své náklady a jejich vývoj.")}
      actions={<Link className="rounded-xl border px-4 py-3 font-semibold text-teal-300" href="/vehicles/new">{t("Přidat vozidlo")}</Link>} />
  );
  const currency = data.profile?.currency ?? "CZK";
  const fleet = fleetOwnership(data, currency);
  const monthlyTotalCosts = buildMonthlyTotalCostSeries(data);
  const cumulativeTotalCosts = buildCumulativeTotalCostSeries(data);
  const costCategories = buildCostCategorySeries(data).map(point => ({ ...point, name: t(point.name) }));
  const costDistribution = buildCostTypeDistributionSeries(data).map(point => ({ ...point, name: t(point.name) }));
  const mileageMonths = buildMileageMonthSeries(data);
  const dailyMileageByYear = buildAverageDailyMileageByYearSeries(data);
  const vehicleCosts = buildVehicleCostSeries(data);
  const vehicleCostPer100Km = buildVehicleCostPer100KmSeries(data);
  const serviceCostTrend = buildServiceCostTrendSeries(data);
  const depreciationByVehicle = buildVehicleDepreciationSeries(data.vehicles);
  const purchaseVsCurrentValue = buildPurchaseVsCurrentValueSeries(data.vehicles).map(point => ({ ...point, name: t(point.name) }));
  const consumptionTrend = buildConsumptionTrendSeries(data.energyEntries);
  const mostExpensiveMonth = findMostExpensiveMonth(data);
  const mostExpensiveCategory = findMostExpensiveCategory(data);
  const mostExpensiveVehicle = findMostExpensiveVehicle(data);

  return (
    <div className="space-y-6">
      <PageHeader title={t("Statistiky")} description={t("Pokročilá analytika skutečných nákladů, spotřeby, servisu, odpisů a porovnání vozidel.")} />
      <MonthlyReport data={data} requested={typeof month === "string" ? month : undefined} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard title={t("Provozní náklady")} value={t.currency(calculateRecordedCost(data), currency)} description={t("Výdaje, palivo a servis")} icon={BarChart3} />
        <MetricCard title={t("Denní provoz")} value={t.currency(calculateDailyOperatingCost(data), currency)} description={t("Od prvního záznamu")} icon={BarChart3} />
        <MetricCard title={t("Provoz na km")} value={fleet.operatingRate == null ? "—" : t.currency(fleet.operatingRate, currency, 2)+"/km"} description={t("Bez pořizovací ceny")} icon={BarChart3} />
        <MetricCard title={t("Vlastnické náklady")} value={fleet.total == null ? "—" : t.currency(fleet.total, currency)} description={t("Provoz + čistá pořizovací cena")} icon={BarChart3} />
        <MetricCard title={t("Celkem na km")} value={fleet.perKm == null ? "—" : t.currency(fleet.perKm, currency, 2)+"/km"} description={t("Včetně vlastnictví")} icon={BarChart3} />
        <MetricCard title={t("Měsíční průměr")} value={t.currency(calculateAverageMonthlyCost(data), currency)} description={t("Z reálných provozních záznamů")} icon={BarChart3} />
        <MetricCard title="Odpis hodnoty" value={t.currency(calculateTotalDepreciation(data.vehicles), currency)} description={t("Pořizovací minus aktuální hodnota")} icon={BarChart3} />
        <MetricCard title={t("Nejdražší měsíc")} value={mostExpensiveMonth ? t.currency(mostExpensiveMonth.value, currency) : "-"} description={mostExpensiveMonth?.name ?? t("Čeká na náklady")} icon={BarChart3} />
        <MetricCard title={t("Počet vozidel")} value={String(data.vehicles.length)} description={t("Pro porovnání")} icon={BarChart3} />
      </div>
      <details className="rounded-2xl border bg-card/40 p-4" open>
        <summary className="cursor-pointer py-1 font-semibold text-teal-300">{t("Vývoj nákladů")}</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <ChartCard title={t("Měsíční celkové náklady")} type="line" data={monthlyTotalCosts} valueLabel="Náklady" />
          <ChartCard title={t("Kategorie nákladů")} type="bar" data={costCategories} valueLabel="Náklady" />
          <ChartCard title={t("Rozložení nákladů")} type="pie" data={costDistribution} valueLabel="Náklady" />
        </div>
      </details>
      <details className="rounded-2xl border bg-card/40 p-4">
        <summary className="cursor-pointer py-1 font-semibold text-teal-300">{t("Spotřeba a nájezd")}</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <ChartCard title={t("Spotřeba paliva / energie")} type="line" data={consumptionTrend} valueLabel={t("Spotřeba")} />
          <ChartCard title={t("Nájezd po měsících")} type="bar" data={mileageMonths} valueLabel={t("Nájezd")} />
          <ChartCard title={t("Průměr km/den podle roku")} type="bar" data={dailyMileageByYear} valueLabel="Km/den" />
        </div>
      </details>
      <details className="rounded-2xl border bg-card/40 p-4">
        <summary className="cursor-pointer py-1 font-semibold text-teal-300">{t("Servis a provoz")}</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <ChartCard title={t("Kumulativní provozní náklady")} type="area" data={cumulativeTotalCosts} valueLabel="Náklady" />
          <ChartCard title={t("Cena na 100 km podle vozidla")} type="bar" data={vehicleCostPer100Km} valueLabel="Náklady" />
          <ChartCard title={t("Servisní náklady v čase")} type="line" data={serviceCostTrend} valueLabel="Náklady" />
        </div>
      </details>
      <details className="rounded-2xl border bg-card/40 p-4">
        <summary className="cursor-pointer py-1 font-semibold text-teal-300">{t("Porovnání vozidel a hodnoty")}</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <ChartCard title={t("Náklady podle vozidla")} type="bar" data={vehicleCosts} valueLabel="Náklady" />
          <ChartCard title={t("Odpis podle vozidla")} type="bar" data={depreciationByVehicle} valueLabel="Odpis" />
          <ChartCard title={t("Pořizovací vs aktuální hodnota")} type="bar" data={purchaseVsCurrentValue} valueLabel="Hodnota" />
        </div>
      </details>
      <Card>
        <CardContent className="p-5">
          <Badge variant="secondary" className="mb-3">{t("Nejvyšší náklady")}</Badge>
          <div className="grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
            <p>{t("Nejdražší kategorie:")} {mostExpensiveCategory ? `${mostExpensiveCategory.name} (${t.currency(mostExpensiveCategory.value, currency)})` : t("čeká na náklady")}.</p>
            <p>{t("Nejdražší vozidlo:")} {mostExpensiveVehicle ? `${mostExpensiveVehicle.name} (${t.currency(mostExpensiveVehicle.value, currency)})` : t("čeká na vozidla")}.</p>
            <p>{t("Nejdražší měsíc:")} {mostExpensiveMonth ? `${mostExpensiveMonth.name} (${t.currency(mostExpensiveMonth.value, currency)})` : t("čeká na náklady")}.</p>

          </div>
        </CardContent>
      </Card>
    </div>
  );
}
