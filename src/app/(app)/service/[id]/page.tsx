import { getTranslator } from "@/lib/i18n/server";
import { RecordReminder } from "@/components/reminders/record-reminder";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Car, Gauge, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MetricCard } from "@/components/shared/metric-card";
import { formatNumber } from "@/lib/calculations/costs";
import { loadServiceEntryDetailData } from "@/lib/data/records";

export default async function ServiceDetailPage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslator();
  const { id } = await params;
  const detail = await loadServiceEntryDetailData(id);

  if (!detail) {
    notFound();
  }

  const { entry, vehicle, invoiceUrl } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="outline" className="w-fit">
          <Link href="/service#records">
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("Zpět na servis")}
          </Link>
        </Button>
        <Badge variant="secondary" className="w-fit">{t(entry.service_type)}</Badge>
      </div>

      <section className="rounded-[28px] border border-border bg-[rgba(8,17,23,0.66)] p-5 shadow-[var(--shadow-card)] md:p-6">
        <div className="max-w-3xl">
          <p className="text-sm text-muted-foreground">{formatDisplayDate(entry.date, t.locale)}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white md:text-4xl">{entry.description}</h1>
          <p className="mt-3 text-muted-foreground">
            {vehicle ? vehicle.name : "Vozidlo"} · {t.currency(entry.total_cost, entry.currency)}
          </p>
          {vehicle && <RecordReminder record={entry} vehicle={vehicle} mode={(await searchParams).add} />}
        </div>
      </section>

      <div className="grid gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">
        <MetricCard title={t("Celkem")} value={t.currency(entry.total_cost, entry.currency)} description="Cena servisu" icon={Wrench} />
        <MetricCard title={t("Práce")} value={t.currency(entry.labor_cost ?? 0, entry.currency)} description="Cena práce" icon={Wrench} />
        <MetricCard title={t("Díly")} value={t.currency(entry.parts_cost ?? 0, entry.currency)} description={t("Cena dílů")} icon={Wrench} />
        <MetricCard title={t("Nájezd")} value={`${formatNumber(entry.mileage)} km`} description={t("Při servisu")} icon={Gauge} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Detail servisu</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <DetailRow label={t("Datum")} value={formatDisplayDate(entry.date, t.locale)} />
          <DetailRow label="Vozidlo" value={vehicle?.name ?? "Vozidlo"} />
          <DetailRow label="Typ servisu" value={t(entry.service_type)} />
          <DetailRow label={t("Servis / dodavatel")} value={entry.provider} />
          <DetailRow label={t("Vyměněné díly")} value={entry.parts_changed} />
          <DetailRow label={t("Faktura")} value={entry.invoice_url ? t("Přiložena") : null} />
          <DetailRow label={t("Záruka do data")} value={entry.warranty_until_date ? formatDisplayDate(entry.warranty_until_date, t.locale) : null} />
          <DetailRow label="Záruka do km" value={entry.warranty_until_mileage ? `${formatNumber(entry.warranty_until_mileage)} km` : null} />
        </CardContent>
      </Card>

      {invoiceUrl ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("Příloha")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href={invoiceUrl} target="_blank" rel="noreferrer">
                {t("Otevřít fakturu / dokument / fotku")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {entry.notes ? (
        <Card>
          <CardHeader>
            <CardTitle>Poznámky</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{entry.notes}</CardContent>
        </Card>
      ) : null}
    </div>
  );
}

async function DetailRow({ label, value }: { label: string; value: string | null }) {
  const t = await getTranslator();
  return (
    <div className="rounded-[14px] border border-border bg-muted/35 p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {label === "Záruka do data" || label === "Záruka do km" ? <CalendarClock className="size-3" aria-hidden="true" /> : null}
        {label === "Vozidlo" ? <Car className="size-3" aria-hidden="true" /> : null}
        {label}
      </div>
      <div className="mt-1 font-semibold text-white">{value || t("Nevyplněno")}</div>
    </div>
  );
}

function formatDisplayDate(date: string, locale = "cs-CZ") {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}
