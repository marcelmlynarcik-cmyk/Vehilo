import { SharedCars } from "@/components/app-shell/shared-cars";
import { loadShares } from "@/lib/data/family";
import { getTranslator } from "@/lib/i18n/server";
import Image from "next/image";
import Link from "next/link";
import {
  Archive,
  Car,
  CarFront,
  FileText,
  Fuel,
  Gauge,
  Hash,
  Plus,
  ReceiptText,
  Settings2,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { loadVehicleListData } from "@/lib/data/vehicles";
import { formatNumber, sumEnergyCost, sumServiceCost } from "@/lib/calculations/costs";
import type { GarageData, Vehicle } from "@/types/domain";

export default async function VehiclesPage() {
  const [t, data, shares] = await Promise.all([getTranslator(), loadVehicleListData(), loadShares()]);
  const activeVehicles = data.vehicles.filter((vehicle) => vehicle.status === "active");
  const archivedVehicles = data.vehicles.filter(vehicle => vehicle.status === "archived").length;
  const totalMileage = data.vehicles.reduce((total, vehicle) => total + vehicle.current_mileage, 0);

  return (
    <div className="space-y-6">
      <SharedCars shares={shares} sk={t.locale === "sk-SK"} />
      <VehiclesHero
        activeVehicles={activeVehicles.length}
        archivedVehicles={archivedVehicles}
        totalMileage={totalMileage}
      />

      {data.vehicles.length === 0 ? (
        <EmptyState
          icon={Car}
          title={shares?.some(s => !s.owner) ? (t.locale === "sk-SK" ? "Zatiaľ bez vlastného vozidla" : "Zatím bez vlastního vozidla") : t("Zatím žádné vozidlo")}
          description={t("Přidejte první skutečné vozidlo. Vehilo přizpůsobí pole pro palivo, energii a servis podle typu pohonu.")}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} data={data} />
          ))}
        </div>
      )}
    </div>
  );
}

async function VehiclesHero({
  activeVehicles,
  archivedVehicles,
  totalMileage,
}: {
  activeVehicles: number;
  archivedVehicles: number;
  totalMileage: number;
}) {
  const t = await getTranslator();
  return (
    <section className="relative min-h-[240px] overflow-hidden rounded-[32px] border border-border bg-[var(--surface-solid)] shadow-[0_32px_90px_rgba(0,0,0,0.36)] md:min-h-[280px]">
      <div
        className="absolute inset-0 bg-cover bg-[position:16%_center] md:bg-[position:12%_center] lg:bg-left"
        style={{ backgroundImage: "url('/pozadie/vehilo-garage-hero.png')" }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-[rgba(2,8,12,0.28)]" aria-hidden="true" />
      <div
        className="absolute inset-0 bg-[linear-gradient(to_top,#050B10_0%,rgba(5,11,16,0.82)_26%,rgba(5,11,16,0.18)_65%,transparent_100%)]"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-[linear-gradient(to_right,rgba(5,11,16,0.12),rgba(5,11,16,0.50))]"
        aria-hidden="true"
      />
      <div className="relative z-10 flex min-h-[240px] flex-col justify-between gap-4 p-4 md:min-h-[430px] md:p-7 lg:min-h-[470px] lg:items-end lg:p-9">
        <div className="max-w-xl self-end text-right">
          <Badge variant="outline" className="mb-4 border-[rgba(45,212,163,0.3)] bg-[rgba(45,212,163,0.1)] text-[#9ff5dc]">
            {t("Osobní garáž")}
          </Badge>
          <h1 className="text-3xl font-extrabold leading-[1.02] tracking-[-0.04em] text-white md:text-4xl">
            {t("Vozidla")}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
            {t("Spravujte auta, elektromobily, LPG, CNG i hybridy ve své osobní garáži.")}
          </p>
          <Button asChild size="lg" className="mt-3">
            <Link href="/vehicles/new">
              <Plus className="size-5" aria-hidden="true" />
              {t("Přidat vozidlo")}
            </Link>
          </Button>
        </div>
        <div className="grid w-full gap-3 sm:grid-cols-3 lg:max-w-3xl">
          <SummaryTile label={t("Aktivní vozidla")} value={String(activeVehicles)} icon={CarFront} tone="green" />
          <SummaryTile label={t("Celkový nájezd")} value={`${formatNumber(totalMileage)} km`} icon={Gauge} tone="blue" />
          <SummaryTile label={t("Archivováno")} value={String(archivedVehicles)} icon={Archive} tone="amber" />
        </div>
      </div>
    </section>
  );
}

async function VehicleCard({ vehicle, data }: { vehicle: Vehicle; data: GarageData }) {
  const t = await getTranslator();
  const expenses = data.expenses.filter((expense) => expense.vehicle_id === vehicle.id);
  const energyEntries = data.energyEntries.filter((entry) => entry.vehicle_id === vehicle.id);
  const serviceEntries = data.serviceEntries.filter((entry) => entry.vehicle_id === vehicle.id);
  const documentCount = data.documents.filter((document) => document.vehicle_id === vehicle.id).length;
  const subtitle = [vehicle.brand, vehicle.model, vehicle.generation, vehicle.engine].filter(Boolean).join(" ");

  return (
    <Card className="overflow-hidden rounded-[26px]">
      <CardContent className="p-0">
        <div className="space-y-5 p-5 md:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <Link href={`/vehicles/${vehicle.id}`} className="col-start-2 row-span-2 row-start-1 block aspect-[4/3] w-24 overflow-hidden rounded-2xl border border-border bg-muted sm:col-start-1 sm:row-span-1 sm:size-16" aria-label={`Detail ${vehicle.name}`}>
              {vehicle.photo_url ? (
                <Image unoptimized width={800} height={600} src={vehicle.photo_url} alt={vehicle.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Car className="size-7 text-muted-foreground" aria-hidden="true" />
                </div>
              )}
            </Link>
            <div className="col-start-1 row-start-1 min-w-0 [overflow-wrap:anywhere] sm:col-start-2">
              <Link href={`/vehicles/${vehicle.id}`} className="text-xl font-bold tracking-tight text-white hover:text-[var(--accent)]">
                {vehicle.name}
              </Link>
              <div className="mt-1 text-sm text-muted-foreground sm:truncate">
                {subtitle || t("Bez doplňujících údajů")}
              </div>
            </div>
            <Badge variant={vehicle.status === "active" ? "default" : "secondary"} className="justify-self-start">
              {t(formatStatus(vehicle.status))}
            </Badge>
          </div>

          <div className="grid gap-2 text-sm">
            <VehicleFact icon={Hash} label={t("SPZ")} value={vehicle.license_plate ?? t("Nevyplněno")} />
            <VehicleFact icon={Gauge} label={t("Nájezd")} value={`${formatNumber(vehicle.current_mileage)} km`} />
            <VehicleFact icon={vehicle.powertrain_type === "electric" ? Zap : Fuel} label="Pohon" value={t(formatPowertrain(vehicle.powertrain_type))} />
            <VehicleFact icon={Settings2} label={t("Převodovka")} value={t(formatTransmission(vehicle.transmission))} />
          </div>

          <div className="h-px bg-border" />

          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <MiniStat href={`/expenses?vehicle=${vehicle.id}`} icon={ReceiptText} label={t("Výdaje")} value={t.currency(sumExpenses(expenses), vehicle.currency)} tone="green" />
            <MiniStat href={`/fuel-energy?vehicle=${vehicle.id}`} icon={Fuel} label={t("Tankování")} value={t.currency(sumEnergyCost(energyEntries), vehicle.currency)} tone="blue" />
            <MiniStat href={`/service?vehicle=${vehicle.id}`} icon={Wrench} label="Servis" value={t.currency(sumServiceCost(serviceEntries), vehicle.currency)} tone="amber" />
            <MiniStat href={`/documents?vehicle=${vehicle.id}`} icon={FileText} label="Dokumenty" value={String(documentCount)} tone="purple" />
          </div>

          <div className="grid grid-cols-2 rounded-[20px] border border-border bg-[rgba(8,17,23,0.72)] p-1">
            <Button asChild size="sm" className="h-11 rounded-[16px]">
              <Link href={`/vehicles/${vehicle.id}`}>Detail</Link>
            </Button>
            <Button asChild size="sm" variant="ghost" className="h-11 rounded-[16px]">
              <Link href={`/vehicles/${vehicle.id}/edit`}>{t("Upravit")}</Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryTile({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: "green" | "blue" | "amber";
}) {
  const toneClass = {
    green: "border-[rgba(45,212,163,0.25)] bg-[rgba(45,212,163,0.12)] text-[var(--accent)]",
    blue: "border-[rgba(56,189,248,0.25)] bg-[rgba(56,189,248,0.12)] text-[var(--accent-blue)]",
    amber: "border-[rgba(246,185,59,0.28)] bg-[rgba(246,185,59,0.12)] text-[var(--warning)]",
  }[tone];

  return (
    <div className="flex items-center gap-3 rounded-[20px] border border-[rgba(148,163,184,0.20)] bg-[rgba(10,20,27,0.74)] p-3 shadow-[0_20px_45px_rgba(0,0,0,0.20),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-[18px]">
      <span className={`flex size-10 items-center justify-center rounded-[14px] border ${toneClass}`}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <div className="truncate text-xs font-semibold text-muted-foreground">{label}</div>
        <div className="tabular-num truncate text-lg font-bold text-white">{value}</div>
      </div>
    </div>
  );
}

function VehicleFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-h-10 items-center gap-3 rounded-[14px] bg-[rgba(8,17,23,0.48)] px-3">
      <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
      <div className="text-xs font-semibold text-muted-foreground">{label}</div>
      <div className="ml-auto truncate text-sm font-semibold text-white">{value}</div>
    </div>
  );
}

function MiniStat({
  href,
  icon: Icon,
  label,
  value,
  tone,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "green" | "blue" | "amber" | "purple";
}) {
  const toneClass = {
    green: "text-[var(--accent)]",
    blue: "text-[var(--accent-blue)]",
    amber: "text-[var(--warning)]",
    purple: "text-[var(--purple)]",
  }[tone];

  return (
    <Link href={href} className="block min-h-[92px] rounded-[16px] border border-border bg-[rgba(8,17,23,0.56)] p-3 transition-colors hover:border-[rgba(45,212,163,0.34)] hover:bg-[rgba(13,23,30,0.82)]">
      <Icon className={`mb-2 size-4 ${toneClass}`} aria-hidden="true" />
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="tabular-num mt-1 truncate font-bold text-white">{value}</div>
    </Link>
  );
}

function sumExpenses(expenses: GarageData["expenses"]) {
  return expenses.reduce((total, expense) => total + Number(expense.amount), 0);
}

function formatPowertrain(value: string) {
  const labels: Record<string, string> = {
    petrol: "Benzín",
    diesel: "Nafta",
    hybrid: "Hybrid",
    plug_in_hybrid: "Plug-in hybrid",
    electric: "Elektro",
    lpg: "LPG",
    cng: "CNG",
  };

  return labels[value] ?? value;
}

function formatTransmission(value: string | null) {
  if (value === "manual") {
    return "Manuál";
  }

  if (value === "automatic") {
    return "Automat";
  }

  return "Nevyplněno";
}

function formatStatus(value: string) {
  const labels: Record<string, string> = {
    active: "Aktivní",
    sold: "Prodané",
    archived: "Archivované",
  };

  return labels[value] ?? value;
}
