import { getTranslator } from "@/lib/i18n/server";
import { CreateRecordDialog } from "@/components/shared/create-record-dialog";
import { RecordNotice } from "@/components/shared/record-notice";
import { BatteryCharging, Fuel, Pencil, Plus, Trash2, Zap } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChartCard } from "@/components/charts/basic-charts";
import { EnergyEntryForm } from "@/components/forms/energy-entry-form";
import { EmptyState } from "@/components/shared/empty-state";
import { MetricCard } from "@/components/shared/metric-card";
import { FirstVehicleHeader, PageHeader } from "@/components/shared/page-header";
import { formatCurrency, sumEnergyCost } from "@/lib/calculations/costs";
import {
  calculateFuelEnergyAdvancedStats,
  buildConsumptionTrendSeries,
  buildMonthlyCostPer100KmSeries,
  buildMonthlyEnergyCostSeries,
  buildUnitPriceEntrySeries,
  calculateCostPer100Km,
  calculateConsumptionSummaries,
  type ConsumptionSummary,
  type FuelEnergyAdvancedStats,
  type UnitValueStats,
  type ValueStats,
} from "@/lib/calculations/energy";
import { loadGarageData } from "@/lib/data/garage";
import type { EnergyEntry, Vehicle } from "@/types/domain";
import { createEnergyEntry, deleteEnergyEntry, updateEnergyEntry } from "./actions";

type FuelEnergyPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function FuelEnergyPage({ searchParams }: FuelEnergyPageProps) {
  const t = await getTranslator();
  const { data, error } = await loadGarageData();
  if (!error && !data.vehicles.length) return <FirstVehicleHeader title={t("Palivo a energie")} />;
  const query = await searchParams;
  const result = typeof query.result === "string" ? query.result : undefined;
  const currency = data.profile?.currency ?? "CZK";
  const defaultDate = formatDateInput(new Date());
  const openEnergyDialog = query.add === "energy";
  const filters = parseEnergyFilters(query);
  const filteredEnergyEntries = filterEnergyEntries(data.energyEntries, filters);
  const consumptionSummaries = calculateConsumptionSummaries(filteredEnergyEntries);
  const advancedStats = calculateFuelEnergyAdvancedStats(filteredEnergyEntries);
  const consumptionTrend = buildConsumptionTrendSeries(filteredEnergyEntries);
  const monthlyCostPer100Km = buildMonthlyCostPer100KmSeries(filteredEnergyEntries, currency);
  const unitPriceEntries = buildUnitPriceEntrySeries(filteredEnergyEntries, currency);
  const monthlyCosts = buildMonthlyEnergyCostSeries(filteredEnergyEntries);
  const yearlyCosts = buildYearlyEnergyCostSeries(t, filteredEnergyEntries, currency);
  const typeCosts = buildEnergyTypeCostSeries(filteredEnergyEntries);
  const vehicleCosts = buildVehicleEnergyCostSeries(filteredEnergyEntries, data.vehicles);
  const unitPriceTitle = formatUnitPriceTitle(filteredEnergyEntries);
  const energyYears = uniqueSorted(data.energyEntries.map((entry) => entry.date.slice(0, 4))).reverse();
  const energyTypes = uniqueSorted(data.energyEntries.map((entry) => entry.entry_type));

  return (
    <div key={result} className="space-y-6">
      {result && <RecordNotice result={result} />}
      <PageHeader
        title={t("Palivo a energie")}
        description={t("Spotřebu počítáme mezi plnými tankováními nebo nabitími. Započítáme i částečná doplnění mezi nimi.")}
        actions={<EnergyEntryDialog vehicles={data.vehicles} defaultDate={defaultDate} defaultOpen={openEnergyDialog} />}
      />
      {data.energyEntries.length > 0 && (
        <details className="rounded-2xl border bg-card px-4" open={Object.values(filters).some(v => v && v !== "all")}>
          <summary className="cursor-pointer py-4 font-semibold text-teal-300">{t("Filtry")} · {filteredEnergyEntries.length} z {data.energyEntries.length}</summary>
          <div className="pb-4">
          <form action="/fuel-energy" className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <FilterSelect
              name="vehicle"
              label="Vozidlo"
              value={filters.vehicle}
              allLabel="Všechna vozidla"
              options={data.vehicles.map((vehicle): [string, string] => [vehicle.id, vehicle.name])}
            />
            <FilterSelect
              name="type"
              label="Typ záznamu"
              value={filters.type}
              options={energyTypes.map((type): [string, string] => [type, formatEntryTypeLabel(type)])}
            />
            <FilterSelect
              name="year"
              label="Rok"
              value={filters.year}
              options={energyYears.map((year): [string, string] => [year, year])}
            />
            <div className="flex items-end gap-2">
              <Button type="submit" className="flex-1">{t("Filtrovat")}</Button>
              <Button asChild variant="outline" className="flex-1">
                <Link href="/fuel-energy">{t("Zrušit")}</Link>
              </Button>
            </div>
          </form>
          </div>
        </details>
      )}
      {data.energyEntries.length === 0 ? (
        <div id="records">
          <EmptyState icon={Fuel} title={t("Zatím žádné záznamy paliva ani energie")} description={t("Pro první tankování nebo nabíjení použijte tlačítko Přidat tankování / nabíjení nahoře na stránce.")} />
        </div>
      ) : filteredEnergyEntries.length === 0 ? (
        <div id="records">
          <EmptyState icon={Fuel} title={t("Žádné záznamy pro toto vozidlo")} description={t("Změňte filtr nebo přidejte tankování či nabíjení.")} />
        </div>
      ) : (
        <EnergyEntriesTable entries={filteredEnergyEntries} vehicles={data.vehicles} currency={currency} />
      )}
      {filteredEnergyEntries.length > 0 && (
        <details className="rounded-2xl border bg-card/40 p-4">
          <summary className="cursor-pointer py-1 font-semibold text-teal-300">{t("Souhrn a grafy")}</summary>
          <div className="mt-4 space-y-4">

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Celkové náklady" value={t.currency(sumEnergyCost(filteredEnergyEntries), currency)} description={t("Palivo, LPG, CNG a nabíjení")} icon={Fuel} />
        <MetricCard title={t("Průměrná spotřeba")} value={formatConsumptionSummaries(consumptionSummaries)} description={t("Mezi plnými záznamy")} icon={Zap} />
        <MetricCard title="Cena na 100 km" value={t.currency(calculateCostPer100Km(filteredEnergyEntries), currency)} description={t("Z reálných záznamů")} icon={BatteryCharging} />
        <MetricCard title="Záznamy" value={String(filteredEnergyEntries.length)} description={t("Tankování a nabíjení")} icon={Fuel} />
      </div>
      <FuelEnergyStatsPanel stats={advancedStats} currency={currency} />
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          title={t("Spotřeba mezi plnými záznamy")}
          type="line"
          data={consumptionTrend}
          emptyLabel="Čeká na další plnou nádrž"
          valueLabel={t("Spotřeba")}
        />
        <ChartCard
          title="Cena na 100 km"
          type="line"
          data={monthlyCostPer100Km}
          emptyLabel="Čeká na měsíce s více záznamy"
          valueLabel="Náklady"
        />
        <ChartCard title={t("Měsíční náklady")} type="bar" data={monthlyCosts} valueLabel="Náklady" />
        <ChartCard
          title={unitPriceTitle}
          type="line"
          data={unitPriceEntries}
          emptyLabel="Čeká na záznamy s množstvím"
          valueLabel="Cena za jednotku"
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard title={t("Náklady podle roku")} type="bar" data={yearlyCosts} valueLabel="Náklady" />
        <ChartCard title={t("Náklady podle typu")} type="pie" data={typeCosts.map(point => ({ ...point, name: t(point.name) }))} valueLabel="Náklady" />
        <ChartCard title={t("Náklady podle vozidla")} type="bar" data={vehicleCosts} valueLabel="Náklady" />
      </div>
          </div>
        </details>
      )}
    </div>
  );
}

async function FuelEnergyStatsPanel({ stats, currency }: { stats: FuelEnergyAdvancedStats; currency: string }) {
  const t = await getTranslator();
  const completionTotal = stats.refuelCompletion.full + stats.refuelCompletion.partial + stats.refuelCompletion.unknown;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Palivové statistiky")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <StatisticBlock
          label="Cena za jednotku"
          value={formatUnitStats(stats.unitPrices, (stat) => t.currency(stat.average, currency, 2), t("průměr"))}
          detail={formatUnitRange(t, stats.unitPrices, (value, unit) => `${t.currency(value, currency, 2)}/${formatUnit(unit)}`)}
        />
        <StatisticBlock
          label={t("Plné vs částečné")}
          value={`${stats.refuelCompletion.full} / ${stats.refuelCompletion.partial}`}
          detail={completionTotal > 0 ? `${completionTotal} záznamů celkem${stats.refuelCompletion.unknown > 0 ? `, ${stats.refuelCompletion.unknown} bez stavu` : ""}` : t("Zatím bez záznamů")}
        />
        <StatisticBlock
          label={t("Dny mezi záznamy")}
          value={formatValueStats(stats.daysBetweenEntries, (value) => `${formatNumber(value, t.locale)} dní`, t("průměr"))}
          detail={formatValueRange(t, stats.daysBetweenEntries, (value) => `${formatNumber(value, t.locale)} dní`)}
        />
        <StatisticBlock
          label={t("Km mezi plnými")}
          value={formatUnitStats(stats.fullTankDistances, (stat) => `${formatNumber(stat.average, t.locale)} km`, t("průměr"))}
          detail={formatUnitRange(t, stats.fullTankDistances, (value) => `${formatNumber(value, t.locale)} km`)}
        />
        <StatisticBlock
          label={t("Natankované množství")}
          value={formatUnitStats(stats.quantities, (stat) => `${formatNumber(stat.average, t.locale)} ${formatUnit(stat.unit)}`, t("průměr"))}
          detail={formatUnitRange(t, stats.quantities, (value, unit) => `${formatNumber(value, t.locale)} ${formatUnit(unit)}`)}
        />
        <StatisticBlock
          label={t("Cena plné nádrže")}
          value={formatUnitStats(stats.fullTankCosts, (stat) => t.currency(stat.average, currency), t("průměr"))}
          detail={formatUnitRange(t, stats.fullTankCosts, (value) => t.currency(value, currency))}
        />
      </CardContent>
    </Card>
  );
}

function StatisticBlock({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 rounded-[14px] border border-border bg-muted/20 px-4 py-3">
      <div className="text-xs font-semibold uppercase text-muted-foreground">{label}</div>
      <div className="mt-1 break-words text-lg font-bold tabular-num text-foreground">{value}</div>
      <div className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{detail}</div>
    </div>
  );
}

async function FilterSelect({
  name,
  label,
  value,
  options,
  allLabel = "Všechny",
}: {
  name: string;
  label: string;
  value: string;
  options: Array<[string, string]>;
  allLabel?: string;
}) {
  const t = await getTranslator();
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={`fuel-energy-filter-${name}`} className="text-xs text-muted-foreground">{label}</Label>
      <select
        id={`fuel-energy-filter-${name}`}
        name={name}
        defaultValue={value}
        aria-label={label}
        className="h-12 w-full min-w-0 rounded-[14px] border border-[rgba(148,163,184,0.34)] bg-[rgba(13,23,30,0.98)] px-3.5 text-sm text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(255,255,255,0.02)] outline-none transition-colors hover:border-[rgba(148,163,184,0.5)] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        <option value="all">{t(allLabel)}</option>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {name === "vehicle" ? optionLabel : t(optionLabel)}
          </option>
        ))}
      </select>
    </div>
  );
}

async function EnergyEntryDialog({
  vehicles,
  defaultDate,
  defaultOpen,
}: {
  vehicles: Vehicle[];
  defaultDate: string;
  defaultOpen: boolean;
}) {
  const t = await getTranslator();
  return (
    <CreateRecordDialog defaultOpen={defaultOpen}>
      <DialogTrigger render={<Button />}>
        <Plus className="mr-2 size-4" aria-hidden="true" />
        {t("Přidat tankování / nabíjení")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("Nový záznam paliva nebo energie")}</DialogTitle>
          <DialogDescription>
            {t("První plné tankování uloží výchozí bod. Přesná spotřeba se dopočítá po dalším plném záznamu.")}
          </DialogDescription>
        </DialogHeader>
        <EnergyEntryForm action={createEnergyEntry} vehicles={vehicles} defaultDate={defaultDate} />
      </DialogContent>
    </CreateRecordDialog>
  );
}

async function EnergyEntriesTable({
  entries,
  vehicles,
  currency,
}: {
  entries: EnergyEntry[];
  vehicles: Vehicle[];
  currency: string;
}) {
  const t = await getTranslator();
  const vehicleNames = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.name]));
  const visibleEntries = entries.slice(0, 10);
  const hiddenEntries = entries.slice(10);

  function renderEntries(rows:EnergyEntry[]) {
    return (
        <Table className="max-lg:block">
          <TableHeader className="max-lg:sr-only">
            <TableRow>
              <TableHead>{t("Datum")}</TableHead>
              <TableHead>Vozidlo</TableHead>
              <TableHead>Typ</TableHead>
              <TableHead className="text-right">{t("Množství")}</TableHead>
              <TableHead className="text-right">Cena</TableHead>
              <TableHead className="text-right">{t("Nájezd")}</TableHead>
              <TableHead className="text-right">{t("Akce")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="max-lg:block">
            {rows.map((entry) => (
              <TableRow key={entry.id} className="max-lg:grid max-lg:grid-cols-2 max-lg:gap-2 max-lg:p-4 max-lg:[&_td]:p-0 max-lg:[&_td]:whitespace-normal max-lg:[&_td]:[overflow-wrap:anywhere]">
                <TableCell>
                  <Link href={`/fuel-energy/${entry.id}`} className="text-[var(--accent)] hover:underline">
                    {formatDisplayDate(entry.date, t.locale)}
                  </Link>
                </TableCell>
                <TableCell className="max-lg:text-right">{vehicleNames.get(entry.vehicle_id) ?? "Vozidlo"}</TableCell>
                <TableCell>
                  <Link href={`/fuel-energy/${entry.id}`} className="hover:text-[var(--accent)]">
                    <Badge variant="outline" className="lg:whitespace-nowrap">{formatEntryType(entry)}</Badge>
                  </Link>
                </TableCell>
                <TableCell className="text-right">
                  {formatNumber(entry.quantity, t.locale)} {formatUnit(entry.quantity_unit)}
                </TableCell>
                <TableCell className="text-right max-lg:text-left max-lg:font-bold">{t.currency(entry.total_price, currency)}</TableCell>
                <TableCell className="text-right">{formatNumber(entry.mileage, t.locale)} km</TableCell>
                <TableCell className="flex flex-wrap justify-end gap-2 max-lg:col-span-2 max-lg:mt-1">
                  <EditEnergyEntryDialog entry={entry} vehicles={vehicles} />
                  <DeleteEnergyEntryDialog entry={entry} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
    );
  }

  return (
    <Card id="records">
      <CardHeader>
        <CardTitle>{t("Poslední tankování a nabíjení")}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {renderEntries(visibleEntries)}
        {hiddenEntries.length > 0 ? (
          <details className="group border-t border-border">
            <summary className="cursor-pointer list-none px-4 py-4 text-sm font-semibold text-[var(--accent)]">
              {t("Zobrazit dalších")} {hiddenEntries.length} {t("záznamů")}
            </summary>
            {renderEntries(hiddenEntries)}
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}

async function EditEnergyEntryDialog({ entry, vehicles }: { entry: EnergyEntry; vehicles: Vehicle[] }) {
  const t = await getTranslator();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Pencil className="mr-2 size-4" aria-hidden="true" />
        {t("Upravit")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("Upravit záznam")}</DialogTitle>
          <DialogDescription>
            {t("Změny se uloží do stejného záznamu a přepočítají celkovou cenu podle množství a ceny za jednotku.")}
          </DialogDescription>
        </DialogHeader>
        <EnergyEntryForm action={updateEnergyEntry} vehicles={vehicles} defaultDate={entry.date} entry={entry} />
      </DialogContent>
    </Dialog>
  );
}

async function DeleteEnergyEntryDialog({ entry }: { entry: EnergyEntry }) {
  const t = await getTranslator();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="destructive" size="sm" />}>
        <Trash2 className="mr-2 size-4" aria-hidden="true" />
        {t("Smazat")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Smazat záznam?")}</DialogTitle>
          <DialogDescription>
            {t("Tento záznam paliva nebo energie se odstraní ze statistik a historie vozidla.")}
          </DialogDescription>
        </DialogHeader>
        <form action={deleteEnergyEntry} className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <input type="hidden" name="id" value={entry.id} />
          <Button variant="destructive" type="submit" className="gap-2">
            <Trash2 className="size-4" aria-hidden="true" />
            {t("Smazat záznam")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function formatDateInput(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return formatter.format(date);
}

function formatDisplayDate(date: string, locale = "cs-CZ") {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function formatNumber(value: number, locale = "cs-CZ") {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Number(value));
}

function formatUnit(value: string) {
  const labels: Record<string, string> = {
    liters: "l",
    gallons: "gal",
    kWh: "kWh",
    kg: "kg",
  };

  return labels[value] ?? value;
}

function formatConsumptionSummaries(summaries: ConsumptionSummary[]) {
  if (summaries.length === 0) {
    return "0 /100 km";
  }

  return summaries
    .map((summary) => `${summary.value.toFixed(1)} ${formatUnit(summary.unit)}/100 km`)
    .join(" + ");
}

function formatValueStats(stats: ValueStats | null, formatValue: (value: number) => string, suffix: string) {
  if (!stats) {
    return "-";
  }

  return `${formatValue(stats.average)} ${suffix}`;
}

function formatValueRange(t: Awaited<ReturnType<typeof getTranslator>>, stats: ValueStats | null, formatValue: (value: number) => string) {
  if (!stats) {
    return t("Čeká na více záznamů");
  }

  return `Min ${formatValue(stats.min)} · max ${formatValue(stats.max)} · ${stats.count} intervalů`;
}

function formatUnitStats(stats: UnitValueStats[], formatStat: (stat: UnitValueStats) => string, suffix: string) {
  if (stats.length === 0) {
    return "-";
  }

  return stats.map((stat) => `${formatStat(stat)} ${suffix}`).join(" + ");
}

function formatUnitRange(t: Awaited<ReturnType<typeof getTranslator>>, stats: UnitValueStats[], formatValue: (value: number, unit: UnitValueStats["unit"]) => string) {
  if (stats.length === 0) {
    return t("Čeká na více záznamů");
  }

  return stats
    .map((stat) => `${formatUnit(stat.unit)}: min ${formatValue(stat.min, stat.unit)} · max ${formatValue(stat.max, stat.unit)} · ${stat.count} ${t("záznamů")}`)
    .join(" | ");
}

function formatEntryType(entry: EnergyEntry) {
  if (entry.entry_type === "charging") {
    return entry.full_charge ? "Nabíjení - plné" : "Nabíjení";
  }

  const label = formatEntryTypeLabel(entry.entry_type);
  return entry.full_tank ? `${label} - plná` : label;
}

function formatEntryTypeLabel(entryType: string) {
  const labels: Record<string, string> = {
    charging: "Nabíjení",
    fuel: "Palivo",
    lpg: "LPG",
    cng: "CNG",
  };

  return labels[entryType] ?? "Záznam";
}

function formatUnitPriceTitle(entries: EnergyEntry[]) {
  const units = [...new Set(entries.map((entry) => entry.quantity_unit))].sort();

  if (units.length === 0) {
    return "Cena za jednotku";
  }

  const labels = units.map((unit) => {
    if (unit === "liters") {
      return "litr";
    }

    if (unit === "kWh") {
      return "kWh";
    }

    if (unit === "kg") {
      return "kg";
    }

    return "galon";
  });

  return `Cena za ${labels.join(" / ")}`;
}

function getQueryValue(value: string | string[] | undefined, fallback = "") {
  if (Array.isArray(value)) {
    return value[0] ?? fallback;
  }

  return value ?? fallback;
}

function parseEnergyFilters(query: Awaited<FuelEnergyPageProps["searchParams"]>) {
  return {
    vehicle: getQueryValue(query.vehicle, "all"),
    type: getQueryValue(query.type, "all"),
    year: getQueryValue(query.year, "all"),
  };
}

function filterEnergyEntries(entries: EnergyEntry[], filters: ReturnType<typeof parseEnergyFilters>) {
  return entries.filter((entry) => {
    if (filters.vehicle !== "all" && entry.vehicle_id !== filters.vehicle) {
      return false;
    }

    if (filters.type !== "all" && entry.entry_type !== filters.type) {
      return false;
    }

    if (filters.year !== "all" && !entry.date.startsWith(filters.year)) {
      return false;
    }

    return true;
  });
}

function buildYearlyEnergyCostSeries(t: Awaited<ReturnType<typeof getTranslator>>, entries: EnergyEntry[], currency: string) {
  const grouped = new Map<string, { value: number; details: string[] }>();

  for (const entry of entries) {
    const year = entry.date.slice(0, 4);
    const group = grouped.get(year) ?? { value: 0, details: [] };
    group.value += Number(entry.total_price);
    group.details.push(`${formatDisplayDate(entry.date)} · ${t(formatEntryTypeLabel(entry.entry_type))} · ${formatCurrency(entry.total_price, currency)}`);
    grouped.set(year, group);
  }

  return [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "cs-CZ"))
    .map(([name, group]) => ({
      name,
      value: Math.round(group.value * 100) / 100,
      details: group.details,
    }));
}

function buildEnergyTypeCostSeries(entries: EnergyEntry[]) {
  return buildGroupedEnergySeries(entries, (entry) => formatEntryTypeLabel(entry.entry_type));
}

function buildVehicleEnergyCostSeries(entries: EnergyEntry[], vehicles: Vehicle[]) {
  const vehicleNames = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.name]));

  return buildGroupedEnergySeries(entries, (entry) => vehicleNames.get(entry.vehicle_id) ?? "Vozidlo");
}

function buildGroupedEnergySeries(entries: EnergyEntry[], getName: (entry: EnergyEntry) => string) {
  const grouped = new Map<string, number>();

  for (const entry of entries) {
    const name = getName(entry);
    grouped.set(name, (grouped.get(name) ?? 0) + Number(entry.total_price));
  }

  return [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "cs-CZ"))
    .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }));
}

function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "cs-CZ"));
}
