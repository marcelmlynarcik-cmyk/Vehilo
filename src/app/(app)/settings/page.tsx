import { DeleteAccount } from "@/components/settings/delete-account";
import { serviceLimit } from "@/lib/calculations/alert-messages";
import { getTranslator } from "@/lib/i18n/server";
import { InstallGuide } from "@/components/settings/install-guide";
import { GarageExport } from "@/components/settings/garage-export";
import { Mail } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PreferencesForm, PreferencesSubmit } from "@/components/settings/preferences-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { PageHeader } from "@/components/shared/page-header";
import { PushNotificationsCard } from "@/components/settings/push-notifications-card";
import { loadGarageData } from "@/lib/data/garage";
import { supportEmail, supportMailto } from "@/lib/contact";
import { GarageRecovery } from "@/components/app-shell/garage-recovery";

export default async function SettingsPage() {
  const t = await getTranslator();
  const { data, error } = await loadGarageData();
  if (error) return <GarageRecovery page />;
  const profile = data.profile;
  const sk = t.locale === "sk-SK";
  const displayName = profile?.name ?? t("Uživatel Vehilo");
  const email = profile?.email ?? "";

  return (
    <div className="space-y-6">
      <PageHeader title={t("Nastavení")} description={t("Účet, jednotky, upozornění a export dat.")} />
      <div className="grid gap-4 lg:grid-cols-2">
        <PreferencesForm>
        <Card>
          <CardHeader><CardTitle>Profil</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 rounded-[18px] border border-border bg-muted/35 p-3">
              <Avatar className="border border-border"><AvatarFallback className="bg-[rgba(39,211,162,0.14)] text-[#9ff5dc]">{getInitials(displayName, email)}</AvatarFallback></Avatar>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <div className="font-medium">{displayName}</div>
                <div className="text-sm text-muted-foreground">{email || t("E-mail není dostupný")}</div>
              </div>
            </div>
            <div className="space-y-4">
              <Field label={t("Jméno")} name="name" placeholder={t("Vaše jméno")} defaultValue={profile?.name ?? ""} />
              <Field label="E-mail" name="email" placeholder="vas@email.cz" defaultValue={email} disabled />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t("Preference")}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <SelectField label={t("Měna")} name="currency" value={profile?.currency ?? "CZK"} items={currencyOptions} />
            <SelectField label="Jazyk" name="language" value={profile?.language ?? "cs"} items={languageOptions} />
            <details className="sm:col-span-2 rounded-xl border p-3">
              <summary className="cursor-pointer py-1 font-medium">{t("Další předvolby profilu")}</summary>
              <p className="my-3 text-sm text-muted-foreground">
                {t("Tyto volby se ukládají do profilu. Zobrazení aplikace zatím zůstává tmavé a vzdálenosti i spotřebu uvádíme v kilometrech a jednotkách záznamu.")}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label={t("Vzdálenost")} name="distance_unit" value={profile?.distance_unit ?? "kilometers"} items={distanceOptions} />
                <SelectField label="Objem paliva" name="fuel_volume_unit" value={profile?.fuel_volume_unit ?? "liters"} items={fuelVolumeOptions} />
                <SelectField label={t("Energie")} name="energy_unit" value={profile?.energy_unit ?? "kWh"} items={energyOptions} />
                <SelectField label={t("Spotřeba paliva")} name="consumption_format" value={profile?.consumption_format ?? "L/100 km"} items={consumptionOptions} />
                <SelectField label={t("Spotřeba elektro")} name="electric_consumption_format" value={profile?.electric_consumption_format ?? "kWh/100 km"} items={electricConsumptionOptions} />
                <SelectField label={t("Motiv")} name="theme" value={profile?.theme ?? "system"} items={themeOptions} />
              </div>
            </details>
            <div className="sm:col-span-2">
              <PreferencesSubmit />
            </div>
          </CardContent>
        </Card>
        <Card id="notifications">
          <CardHeader><CardTitle>{t("Notifikace")}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <InstallGuide settings />
            <PushNotificationsCard vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
            <input type="hidden" name="email_present" value="1" />
            <label className="flex items-center gap-3 rounded-2xl border p-4 text-sm">
              <input type="checkbox" className="size-5 shrink-0 accent-teal-400" name="monthly_email" defaultChecked={profile?.monthly_email ?? false} />
              {sk ? "Prvý deň v mesiaci poslať na e-mail účtu prehľad nákladov, fotky vozidiel a blížiace sa termíny." : "První den v měsíci poslat na e-mail účtu přehled nákladů, fotky vozidel a blížící se termíny."}
            </label>
            <input type="hidden" name="monthly_present" value="1" />
            <label className="flex items-center gap-3 rounded-2xl border p-4 text-sm">
              <input type="checkbox" className="size-5 shrink-0 accent-teal-400" name="monthly_push" defaultChecked={profile?.monthly_push ?? false} />
              {sk ? "Prvý deň v mesiaci poslať prehľad nákladov na zariadenia so zapnutými notifikáciami" : "První den v měsíci poslat přehled nákladů na zařízení se zapnutými oznámeními"}
            </label>
            <fieldset className="space-y-3 rounded-2xl border border-white/10 p-4">
              <label className="flex items-center gap-3 font-semibold">
                <input type="checkbox" className="size-5 accent-teal-400" name="smart_push" defaultChecked={profile?.smart_push ?? false} />
                {sk ? "Inteligentné upozornenia" : "Chytrá upozornění"}
              </label>
              <p className="text-sm text-muted-foreground">{sk
                ? "Na zariadenia so zapnutými notifikáciami pošleme najviac jeden denný súhrn. Nárast spotreby o 15 % a nákladov o 30 % hlásime raz mesačne pre každé vozidlo, drahší servis raz na termín."
                : "Na zařízení se zapnutými oznámeními pošleme nejvýše jeden denní souhrn. Nárůst spotřeby o 15 % a nákladů o 30 % hlásíme jednou měsíčně pro každé vozidlo, dražší servis jednou na termín."}</p>
              <Field label={sk ? "Servis od sumy vo vybranej mene" : "Servis od částky ve vybrané měně"} name="service_alert_limit" type="number" placeholder={String(serviceLimit(profile))} defaultValue={String(profile?.service_alert_limit ?? "")} />
            </fieldset>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="default_reminder_notify_before_days">{t("Upozornit dní předem")}</Label>
              </div>
              <Input
                id="default_reminder_notify_before_days"
                name="default_reminder_notify_before_days"
                type="number"
                required
                max={2147483647}
                min={0}
                defaultValue={profile?.default_reminder_notify_before_days ?? 14}
                aria-describedby="default_reminder_notify_before_days_status"
              />
              <p id="default_reminder_notify_before_days_status" className="text-xs text-muted-foreground">
                {t("Výchozí hodnota pro nové datumové a kombinované připomínky.")}
              </p>
              <PreferencesSubmit />
            </div>
          </CardContent>
        </Card>
        </PreferencesForm>
        <Card>
          <CardHeader><CardTitle>{t("Aplikace a soukromí")}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p id="export" className="scroll-mt-32 text-sm text-muted-foreground">{sk
              ? "Účet bez vozidiel vymažeme po 12 mesiacoch neaktivity, s vozidlami po 24. Po pol roku pošleme pripomenutie a pred vymazaním upozornenia 30 a 7 dní vopred. Použitie aplikácie lehotu obnoví."
              : "Účet bez vozidel smažeme po 12 měsících neaktivity, s vozidly po 24. Po půl roce pošleme připomenutí a před smazáním upozornění 30 a 7 dní předem. Použití aplikace lhůtu obnoví."}</p>
            <GarageExport />
            <DeleteAccount sk={sk} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Podpora</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-[18px] border border-border bg-muted/35 p-4">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Mail className="size-4 text-[var(--accent)]" aria-hidden="true" />
                {t("Kontakt pro dotazy")}
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("Pokud máte dotaz, narazili jste na problém nebo chcete něco doplnit, napište přímo na e-mail níže.")}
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

const languageOptions = [["cs", "Čeština"], ["sk", "Slovenčina"]] as const;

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
  type = "text",
  disabled = false,
}: {
  label: string;
  name: string;
  placeholder: string;
  defaultValue: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input type={type} min={type === "number" ? 1 : undefined} max={type === "number" ? 100000000 : undefined} id={name} name={name} placeholder={placeholder} defaultValue={defaultValue} disabled={disabled} />
    </div>
  );
}

async function SelectField({
  label,
  name,
  value,
  items,
}: {
  label: string;
  name: string;
  value: string;
  items: readonly (readonly [string, string])[];
}) {
  const t = await getTranslator();
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <select
        id={name}
        name={name}
        defaultValue={value}
        className="flex h-12 w-full rounded-[14px] border border-[rgba(148,163,184,0.46)] bg-[rgba(13,23,30,0.98)] px-3.5 text-sm text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_0_0_1px_rgba(255,255,255,0.03)] outline-none transition-colors hover:border-[rgba(203,213,225,0.62)] focus-visible:border-ring focus-visible:bg-[rgba(16,30,39,1)] focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {items.map(([itemValue, itemLabel]) => (
          <option key={itemValue} value={itemValue}>{t(itemLabel)}</option>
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
