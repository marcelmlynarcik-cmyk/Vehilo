import { getTranslator } from "@/lib/i18n/server";
import { CreateRecordDialog } from "@/components/shared/create-record-dialog";
import { RecordNotice } from "@/components/shared/record-notice";
import { CalendarClock, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChartCard } from "@/components/charts/basic-charts";
import { ServiceEntryForm } from "@/components/forms/service-entry-form";
import { EmptyState } from "@/components/shared/empty-state";
import { MetricCard } from "@/components/shared/metric-card";
import { FirstVehicleHeader, PageHeader } from "@/components/shared/page-header";
import { formatCurrency } from "@/lib/calculations/costs";
import { loadGarageData } from "@/lib/data/garage";
import type { ServiceEntry, Vehicle } from "@/types/domain";
import { createServiceEntry, deleteServiceEntry, updateServiceEntry } from "./actions";

type ServicePageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function ServicePage({ searchParams }: ServicePageProps) {
  const t = await getTranslator();
  const { data, error } = await loadGarageData();
  if (!error && !data.vehicles.length) return <FirstVehicleHeader title="Servis a údržba" />;
  const query = await searchParams;
  const result = typeof query.result === "string" ? query.result : undefined;
  const currency = data.profile?.currency ?? "CZK";
  const defaultDate = formatDateInput(new Date());
  const openServiceDialog = query.add === "service";
  const filters = parseServiceFilters(query);
  const filteredServiceEntries = filterServiceEntries(data.serviceEntries, filters);
  const serviceTotal = filteredServiceEntries.reduce((total, entry) => total + Number(entry.total_cost), 0);
  const latestService = filteredServiceEntries[0] ?? null;
  const largestService = filteredServiceEntries.reduce<ServiceEntry | null>(
    (largest, entry) => (largest == null || Number(entry.total_cost) > Number(largest.total_cost) ? entry : largest),
    null,
  );
  const thisYearTotal = filteredServiceEntries.reduce((total, entry) => {
    return entry.date.startsWith(String(new Date().getFullYear())) ? total + Number(entry.total_cost) : total;
  }, 0);
  const serviceTypes = uniqueSorted(data.serviceEntries.map((entry) => entry.service_type));
  const serviceYears = uniqueSorted(data.serviceEntries.map((entry) => entry.date.slice(0, 4))).reverse();
  const visibleServiceEntries = filteredServiceEntries.slice(0, 10);
  const hiddenServiceEntries = filteredServiceEntries.slice(10);
  const yearlyServiceCosts = buildYearlyServiceSeries(filteredServiceEntries);
  const serviceTypeCosts = buildServiceTypeSeries(filteredServiceEntries);

  return (
    <div key={result} className="space-y-6">
      {result && <RecordNotice result={result} />}
      <PageHeader
        title="Servis a údržba"
        description={t("Kompletní servisní historie, práce, díly, záruky, faktury a plánované úkony.")}
        actions={<ServiceDialog vehicles={data.vehicles} defaultDate={defaultDate} defaultOpen={openServiceDialog} />}
      />
      {data.serviceEntries.length > 0 && (
        <details className="rounded-2xl border bg-card px-4" open={Object.values(filters).some(v => v && v !== "all")}>
          <summary className="cursor-pointer py-4 font-semibold text-teal-300">{t("Filtry")} · {filteredServiceEntries.length} z {data.serviceEntries.length}</summary>
          <div className="pb-4">
          <form action="/service" className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <FilterInput name="q" label={t("Hledání")} placeholder="Popis, typ, servis" defaultValue={filters.q} />
            <FilterSelect name="vehicle" label="Vozidlo" value={filters.vehicle} allLabel="Všechna vozidla" options={data.vehicles.map((vehicle): [string, string] => [vehicle.id, vehicle.name])} />
            <FilterSelect name="type" label="Typ servisu" value={filters.type} options={serviceTypes.map((type): [string, string] => [type, type])} />
            <FilterSelect name="year" label="Rok" value={filters.year} options={serviceYears.map((year): [string, string] => [year, year])} />
            <div className="flex items-end gap-2">
              <Button type="submit" className="flex-1">{t("Filtrovat")}</Button>
              <Button asChild variant="outline" className="flex-1">
                <Link href="/service">{t("Zrušit")}</Link>
              </Button>
            </div>
          </form>
          </div>
        </details>
      )}
        {data.serviceEntries.length === 0 ? (
          <EmptyState icon={Wrench} title={t("Servisní historie je prázdná")} description={t("Pro první servisní záznam použijte tlačítko Přidat servis nahoře na stránce.")} />
        ) : filteredServiceEntries.length === 0 ? (
          <EmptyState icon={Wrench} title={t("Žádný servis pro tento filtr")} description={t("Změňte filtr nebo resetujte výběr.")} />
        ) : (
          <Card id="records">
            <CardHeader>
              <CardTitle>{t("Servisní záznamy")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              {visibleServiceEntries.map((entry) => (
                <ServiceRow key={entry.id} entry={entry} vehicles={data.vehicles} currency={currency} />
              ))}
              {hiddenServiceEntries.length > 0 ? (
                <details className="group border-t border-border pt-3">
                  <summary className="cursor-pointer list-none py-2 text-sm font-semibold text-[var(--accent)]">
                    {t("Zobrazit dalších")} {hiddenServiceEntries.length} {t("záznamů")}
                  </summary>
                  <div className="mt-3 grid gap-3">
                    {hiddenServiceEntries.map((entry) => (
                      <ServiceRow key={entry.id} entry={entry} vehicles={data.vehicles} currency={currency} />
                    ))}
                  </div>
                </details>
              ) : null}
            </CardContent>
          </Card>
        )}
      {filteredServiceEntries.length > 0 && (
        <details className="rounded-2xl border bg-card/40 p-4">
          <summary className="cursor-pointer py-1 font-semibold text-teal-300">{t("Souhrn a grafy")}</summary>
          <div className="mt-4 space-y-4">

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title={t("Servis letos")} value={t.currency(thisYearTotal, currency)} description={t("Podle data servisu")} icon={Wrench} />
        <MetricCard title={t("Celkem servis")} value={t.currency(serviceTotal, currency)} description={t("Všechny servisní záznamy")} icon={Wrench} />
        <MetricCard title={t("Poslední servis")} value={latestService ? formatDisplayDate(latestService.date, t.locale) : "-"} description={latestService?.description ?? t("Zatím bez záznamu")} icon={CalendarClock} />
        <MetricCard title={t("Nejdražší servis")} value={t.currency(largestService?.total_cost ?? 0, currency)} description={largestService?.description ?? t("Zatím bez dat")} icon={Wrench} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title={t("Servisní náklady podle roku")} type="bar" data={yearlyServiceCosts} valueLabel="Náklady" />
        <ChartCard title={t("Servisní náklady podle typu")} type="pie" data={serviceTypeCosts.map(point => ({ ...point, name: t(point.name) }))} valueLabel="Náklady" />
      </div>
          </div>
        </details>
      )}
    </div>
  );
}

async function ServiceDialog({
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
        {t("Přidat servis")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("Nový servisní záznam")}</DialogTitle>
          <DialogDescription>{t("Uložte opravu, údržbu, díly, cenu práce a případnou záruku.")}</DialogDescription>
        </DialogHeader>
        <ServiceEntryForm action={createServiceEntry} vehicles={vehicles} defaultDate={defaultDate} />
      </DialogContent>
    </CreateRecordDialog>
  );
}

async function ServiceRow({ entry, vehicles, currency }: { entry: ServiceEntry; vehicles: Vehicle[]; currency: string }) {
  const t = await getTranslator();
  return (
    <div className="min-w-0 rounded-[18px] border border-border bg-[rgba(8,17,23,0.42)] p-4">
      <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <Link href={`/service/${entry.id}`} className="min-w-0 hover:text-[var(--accent)]">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div className="[overflow-wrap:anywhere] text-sm font-semibold">{entry.description}</div>
            <Badge variant="outline">{t(entry.service_type)}</Badge>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {formatDisplayDate(entry.date, t.locale)} · {vehicles.find((vehicle) => vehicle.id === entry.vehicle_id)?.name ?? "Vozidlo"} · {formatNumber(entry.mileage, t.locale)} km
          </div>
          {entry.notes ? <div className="mt-2 text-sm text-muted-foreground">{entry.notes}</div> : null}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3 md:flex-col md:items-end">
          <div className="text-sm font-semibold">{t.currency(entry.total_cost, currency)}</div>
          <div className="flex gap-2">
            <EditServiceDialog entry={entry} vehicles={vehicles} />
            <DeleteServiceDialog entry={entry} />
          </div>
        </div>
      </div>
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
      <Label htmlFor={`service-filter-${name}`} className="text-xs text-muted-foreground">{label}</Label>
      <select
        id={`service-filter-${name}`}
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

function FilterInput({
  name,
  label,
  placeholder,
  defaultValue,
}: {
  name: string;
  label: string;
  placeholder: string;
  defaultValue: string;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={`service-filter-${name}`} className="text-xs text-muted-foreground">{label}</Label>
      <Input
        id={`service-filter-${name}`}
        name={name}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="w-full min-w-0"
      />
    </div>
  );
}

async function EditServiceDialog({ entry, vehicles }: { entry: ServiceEntry; vehicles: Vehicle[] }) {
  const t = await getTranslator();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Pencil className="mr-2 size-4" aria-hidden="true" />
        {t("Upravit")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("Upravit servis")}</DialogTitle>
          <DialogDescription>{t("Změny se uloží do stejného servisního záznamu a přepočítají přehledy.")}</DialogDescription>
        </DialogHeader>
        <ServiceEntryForm action={updateServiceEntry} vehicles={vehicles} defaultDate={entry.date} entry={entry} />
      </DialogContent>
    </Dialog>
  );
}

async function DeleteServiceDialog({ entry }: { entry: ServiceEntry }) {
  const t = await getTranslator();
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="destructive" size="sm" />}>
        <Trash2 className="mr-2 size-4" aria-hidden="true" />
        {t("Smazat")}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Smazat servis?")}</DialogTitle>
          <DialogDescription>{t("Tento servisní záznam se odstraní z historie i statistik.")}</DialogDescription>
        </DialogHeader>
        <form action={deleteServiceEntry} className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <input type="hidden" name="id" value={entry.id} />
          <Button variant="destructive" type="submit" className="gap-2">
            <Trash2 className="size-4" aria-hidden="true" />
            {t("Smazat servis")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function formatDateInput(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatDisplayDate(date: string, locale = "cs-CZ") {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function formatNumber(value: number, locale = "cs-CZ") {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Number(value));
}

function parseServiceFilters(query: Awaited<ServicePageProps["searchParams"]>) {
  return {
    q: getQueryValue(query.q),
    vehicle: getQueryValue(query.vehicle, "all"),
    type: getQueryValue(query.type, "all"),
    year: getQueryValue(query.year, "all"),
  };
}

function filterServiceEntries(entries: ServiceEntry[], filters: ReturnType<typeof parseServiceFilters>) {
  const q = filters.q.toLowerCase();

  return entries.filter((entry) => {
    if (filters.vehicle !== "all" && entry.vehicle_id !== filters.vehicle) {
      return false;
    }

    if (filters.type !== "all" && entry.service_type !== filters.type) {
      return false;
    }

    if (filters.year !== "all" && !entry.date.startsWith(filters.year)) {
      return false;
    }

    if (!q) {
      return true;
    }

    return [
      entry.service_type,
      entry.provider ?? "",
      entry.description,
      entry.parts_changed ?? "",
      entry.notes ?? "",
    ].some((value) => value.toLowerCase().includes(q));
  });
}

function buildYearlyServiceSeries(entries: ServiceEntry[]) {
  const grouped = new Map<string, { value: number; details: string[] }>();

  for (const entry of entries) {
    const year = entry.date.slice(0, 4);
    const group = grouped.get(year) ?? { value: 0, details: [] };
    group.value += Number(entry.total_cost);
    group.details.push(`${formatDisplayDate(entry.date)} · ${entry.service_type} · ${entry.description} · ${formatCurrency(entry.total_cost, entry.currency)}`);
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

function buildServiceTypeSeries(entries: ServiceEntry[]) {
  return buildGroupedSeries(entries, (entry) => entry.service_type, (entry) => Number(entry.total_cost));
}

function buildGroupedSeries<T>(items: T[], getName: (item: T) => string, getValue: (item: T) => number) {
  const grouped = new Map<string, number>();

  for (const item of items) {
    const name = getName(item);
    grouped.set(name, (grouped.get(name) ?? 0) + getValue(item));
  }

  return [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "cs-CZ"))
    .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }));
}

function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "cs-CZ"));
}

function getQueryValue(value: string | string[] | undefined, fallback = "") {
  if (Array.isArray(value)) {
    return value[0] ?? fallback;
  }

  return value ?? fallback;
}
