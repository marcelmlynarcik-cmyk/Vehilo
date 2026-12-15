import { GarageExport } from "@/components/settings/garage-export";
import { Mail } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { RecordNotice } from "@/components/shared/record-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { PageHeader } from "@/components/shared/page-header";
import { PushNotificationsCard } from "@/components/settings/push-notifications-card";
import { loadGarageData } from "@/lib/data/garage";
import { supportEmail, supportMailto } from "@/lib/contact";
import { updatePreferences } from "@/app/(app)/settings/actions";

export default async function SettingsPage({searchParams}:{searchParams: Promise<{result?:string}>}) {
  const {result}=await searchParams;
  const { data } = await loadGarageData();
  const profile = data.profile;
  const displayName = profile?.name ?? "Uživatel Vehilo";
  const email = profile?.email ?? "";

  return (
    <div className="space-y-6">
      {result && <RecordNotice key={result} result={result} />}
      <PageHeader title="Nastavení" description="Účet, jednotky, upozornění a export dat." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Profil</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-[18px] border border-border bg-muted/35 p-3">
              <Avatar className="border border-border"><AvatarFallback className="bg-[rgba(39,211,162,0.14)] text-[#9ff5dc]">{getInitials(displayName, email)}</AvatarFallback></Avatar>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <div className="font-medium">{displayName}</div>
                <div className="text-sm text-muted-foreground">{email || "E-mail není dostupný"}</div>
              </div>
            </div>
            <form id="preferences-form" action={updatePreferences} className="space-y-4">
              <Field label="Jméno" name="name" placeholder="Vaše jméno" defaultValue={profile?.name ?? ""} />
              <Field label="E-mail" name="email" placeholder="vas@email.cz" defaultValue={email} disabled />
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Preference</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <SelectField form="preferences-form" label="Měna" name="currency" value={profile?.currency ?? "CZK"} items={currencyOptions} />
            <details className="sm:col-span-2 rounded-xl border p-3">
              <summary className="cursor-pointer py-1 font-medium">Další předvolby profilu</summary>
              <p className="my-3 text-sm text-muted-foreground">
                Tyto volby se ukládají do profilu. Zobrazení aplikace zatím zůstává tmavé a vzdálenosti i spotřebu uvádíme v kilometrech a jednotkách záznamu.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField form="preferences-form" label="Vzdálenost" name="distance_unit" value={profile?.distance_unit ?? "kilometers"} items={distanceOptions} />
                <SelectField form="preferences-form" label="Objem paliva" name="fuel_volume_unit" value={profile?.fuel_volume_unit ?? "liters"} items={fuelVolumeOptions} />
                <SelectField form="preferences-form" label="Energie" name="energy_unit" value={profile?.energy_unit ?? "kWh"} items={energyOptions} />
                <SelectField form="preferences-form" label="Spotřeba paliva" name="consumption_format" value={profile?.consumption_format ?? "L/100 km"} items={consumptionOptions} />
                <SelectField form="preferences-form" label="Spotřeba elektro" name="electric_consumption_format" value={profile?.electric_consumption_format ?? "kWh/100 km"} items={electricConsumptionOptions} />
                <SelectField form="preferences-form" label="Jazyk" name="language" value={profile?.language ?? "cs"} items={languageOptions} />
                <SelectField form="preferences-form" label="Motiv" name="theme" value={profile?.theme ?? "system"} items={themeOptions} />
              </div>
            </details>
            <div className="sm:col-span-2">
              <Button type="submit" form="preferences-form">Uložit nastavení</Button>
            </div>
          </CardContent>
        </Card>
        <Card id="notifications">
          <CardHeader><CardTitle>Notifikace</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <PushNotificationsCard vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="default_reminder_notify_before_days">Upozornit dní předem</Label>
              </div>
              <Input
                id="default_reminder_notify_before_days"
                name="default_reminder_notify_before_days"
                form="preferences-form"
                type="number"
                min={0}
                defaultValue={profile?.default_reminder_notify_before_days ?? 14}
                aria-describedby="default_reminder_notify_before_days_status"
              />
              <p id="default_reminder_notify_before_days_status" className="text-xs text-muted-foreground">
                Výchozí hodnota pro nové datumové a kombinované připomínky.
              </p>
              <Button type="submit" form="preferences-form">Uložit nastavení</Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Aplikace a soukromí</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <GarageExport />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Podpora</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[18px] border border-border bg-muted/35 p-4">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Mail className="size-4 text-[var(--accent)]" aria-hidden="true" />
                Kontakt pro dotazy
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Pokud máte dotaz, narazili jste na problém nebo chcete něco doplnit, napište přímo na e-mail níže.
              </p>
            </div>
            <Button asChild variant="outline" className="w-full justify-start">
              <a href={supportMailto}>
                <Mail className="mr-2 size-4" />
                {supportEmail}
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

const currencyOptions = [
  ["CZK", "CZK"],
  ["EUR", "EUR"],
  ["USD", "USD"],
  ["GBP", "GBP"],
  ["PLN", "PLN"],
] as const;

const distanceOptions = [
  ["kilometers", "Kilometry"],
  ["miles", "Míle"],
] as const;

const fuelVolumeOptions = [
  ["liters", "Litry"],
  ["gallons", "Galony"],
] as const;

const energyOptions = [["kWh", "kWh"]] as const;

const consumptionOptions = [
  ["L/100 km", "L/100 km"],
  ["MPG", "MPG"],
  ["km/L", "km/L"],
] as const;

const electricConsumptionOptions = [
  ["kWh/100 km", "kWh/100 km"],
  ["mi/kWh", "mi/kWh"],
] as const;

const languageOptions = [["cs", "Čeština"]] as const;

const themeOptions = [
  ["light", "Světlý"],
  ["dark", "Tmavý"],
  ["system", "Systém"],
] as const;

function Field({
  label,
  name,
  placeholder,
  defaultValue,
  disabled = false,
}: {
  label: string;
  name: string;
  placeholder: string;
  defaultValue: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} placeholder={placeholder} defaultValue={defaultValue} disabled={disabled} />
    </div>
  );
}

function SelectField({
  form,
  label,
  name,
  value,
  items,
}: {
  form: string;
  label: string;
  name: string;
  value: string;
  items: readonly (readonly [string, string])[];
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <select
        id={name}
        name={name}
        form={form}
        defaultValue={value}
        className="flex h-12 w-full rounded-[14px] border border-[rgba(148,163,184,0.46)] bg-[rgba(13,23,30,0.98)] px-3.5 text-sm text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_0_0_1px_rgba(255,255,255,0.03)] outline-none transition-colors hover:border-[rgba(203,213,225,0.62)] focus-visible:border-ring focus-visible:bg-[rgba(16,30,39,1)] focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {items.map(([itemValue, itemLabel]) => (
          <option key={itemValue} value={itemValue}>{itemLabel}</option>
        ))}
      </select>
    </div>
  );
}

function getInitials(name: string, email: string) {
  const source = name !== "Uživatel Vehilo" ? name : email;
  const initials = source
    .split(/[\s.@_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return initials || "VH";
}
