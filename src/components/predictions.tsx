import { FinancialCalendar } from "@/components/financial-calendar";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, Fuel, TrendingUp } from "lucide-react";
import { createReminder } from "@/app/(app)/reminders/actions";
import { ReminderForm } from "@/components/forms/reminder-form";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/calculations/costs";
import { alertLimits } from "@/lib/calculations/smart-alerts";
import { predictions } from "@/lib/calculations/predictions";
import type { GarageData } from "@/types/domain";

type Forecast = ReturnType<typeof predictions>[number];
const names = { fuel: "Palivo", charging: "Nabíjení", lpg: "LPG", cng: "CNG" };
const units = { liters: "l", gallons: "gal", kWh: "kWh", kg: "kg" };
const number = (n: number) => n.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
const distance = (n: number) => number(Math.round(n)) + " km";
const date = (time: number) => new Date(time).toLocaleDateString("cs-CZ", { timeZone: "UTC" });
const accent = "text-teal-300 hover:underline";

function deadline(item: Forecast["deadlines"][number]) {
  if (item.km != null && item.km <= 0) return "Dosažen limit km";
  if (item.time == null) return item.km == null ? "Bez termínu" : "Zbývá " + distance(item.km);
  return (item.byMileage ? "Odhad " : "") + date(item.time);
}

function SmartAlerts({ forecast, summary = false }: { forecast: Forecast; summary?: boolean }) {
  const { vehicle, alerts, energy } = forecast;
  const { costs } = alerts;
  const items = [
    ...alerts.service.map(item => ({
      title: item.suggestionId ? item.title + " · odhad z historie" : item.title,
      body: [
        item.km == null ? null : item.km < 0 ? "Překročeno o " + distance(-item.km)
          : item.km === 0 ? "Dosažen limit km" : "Zbývá " + distance(item.km),
        item.time == null || (item.byMileage && item.km != null && item.km <= 0)
          ? null : (item.byMileage ? "odhad " : "termín ") + date(item.time),
      ].filter(Boolean).join(" · "),
      href: item.suggestionId
        ? "/predictions#service-" + item.suggestionId : "/reminders",
    })),
    ...energy.flatMap(e => e.rise ? [{
      title: names[e.type] + " · spotřeba vyšší o " + e.rise.percent + " %",
      body: "Poslední 3 úseky · " + number(e.rise.recent) + " " + units[e.unit] + "/100 km. Dříve "
        + number(e.rise.previous) + " " + units[e.unit] + "/100 km (počet úseků " + e.rise.count + ").",
      href: "/fuel-energy",
    }] : []),
    ...(costs ? [{
      title: "Náklady vyšší o " + costs.percent + " %",
      body: "Tento měsíc už " + formatCurrency(costs.current, costs.currency) + " · průměr předchozích 6 měsíců "
        + formatCurrency(costs.average, costs.currency),
      href: "/statistics",
    }] : []),
  ];
  if (!items.length) return null;
  return (
    <div className="mt-3 space-y-2 rounded-2xl border border-amber-300/25 bg-amber-300/5 p-4 text-sm [overflow-wrap:anywhere]">
      <h3 className="font-bold text-amber-200">{summary ? vehicle.name + " · " : ""}Upozornění</h3>
      {(summary ? items.slice(0, 2) : items).map(({ title, body, href }) => (
        <Link key={title + body} href={summary ? "/predictions#" + vehicle.id : href}
          className="block border-t border-white/10 pt-2 hover:text-teal-300">
          <strong>{title} ↗</strong>
          <span className="mt-1 block text-muted-foreground">{body}</span>
        </Link>
      ))}
      {summary && items.length > 2 && <Link className={accent} href={"/predictions#" + vehicle.id}>
        Zobrazit všechna upozornění ({items.length}) →
      </Link>}
    </div>
  );
}

export function PredictionSummary({ data }: { data: GarageData }) {
  const forecasts = predictions(data);
  if (!forecasts.length) return null;
  return (
    <Card className="border-teal-400/25 bg-gradient-to-r from-teal-500/10 to-transparent">
      <CardContent>
        <Link href="/predictions" className="flex items-center justify-between gap-2 font-semibold">
          <span className="flex items-center gap-2 text-lg">
            <TrendingUp className="text-teal-300" />
            Co vás čeká
          </span>
          <span className={accent}>
            Predikce <ArrowUpRight className="inline size-4" />
          </span>
        </Link>
        {forecasts.map(f => <SmartAlerts key={f.vehicle.id} forecast={f} summary />)}
        {forecasts.slice(0, 3).map(({ vehicle, drive, deadlines, energy, alerts }) => (
          <Link
            key={vehicle.id}
            href={"/predictions#" + vehicle.id}
            className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t pt-3 hover:text-teal-300"
          >
            <strong className="break-all">{vehicle.name}</strong>
            <span>
              {drive.daily ? "Za 30 dní asi " + distance(drive.daily * 30) : "Doplnit historii nájezdu"}
            </span>
            {energy.map(
              (e) =>
                e.cost != null && (
                  <span key={e.type + e.unit}>
                    {names[e.type]} ≈ {formatCurrency(e.cost, data.profile?.currency ?? "CZK")}
                  </span>
                ),
            )}
            {deadlines[0] && !alerts.service.includes(deadlines[0]) && (
              <span className="text-muted-foreground">
                {deadlines[0].title} · {deadline(deadlines[0])}
              </span>
            )}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

export function PredictionDetails({ data }: { data: GarageData }) {
  const forecasts = predictions(data);
  const currency = data.profile?.currency ?? "CZK";
  if (!forecasts.length)
    return (
      <Link className={accent} href="/vehicles">
        Přidejte aktivní vozidlo do garáže →
      </Link>
    );
  return forecasts.map(forecast => {
    const { vehicle, mileage, drive, energy, deadlines, suggestions, seasons, plans, renewals, budget } = forecast;
    return (
    <section key={vehicle.id} id={vehicle.id} className="scroll-mt-32 space-y-4 break-words">
      <h2 className="text-2xl font-bold">
        {vehicle.name}{" "}
        <span className="text-sm font-normal text-muted-foreground">· {distance(mileage)}</span>
      </h2>
      <SmartAlerts forecast={forecast} />
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer py-2">Kdy se zobrazí upozornění?</summary>
        <ul className="list-disc space-y-2 pl-5">
          <li>Servis do {alertLimits.days} dní nebo {distance(alertLimits.km)}. Odhad z historie ověřte v servisním plánu výrobce.</li>
          <li>Spotřeba vyšší alespoň o {alertLimits.consumption} % za poslední 3 úseky mezi plnými nádržemi nebo nabitími oproti nejméně 3 předchozím. Započítáváme i částečná doplnění.</li>
          <li>Výdaje za tento měsíc už převýšily průměr šesti předchozích měsíců alespoň o {alertLimits.costs} %. Každý měsíc musí mít evidované náklady ve stejné měně.</li>
        </ul>
      </details>
      <a href={"#finance-"+vehicle.id} className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-300 hover:underline">Finanční kalendář ↓</a>
      <Card className="bg-gradient-to-br from-teal-500/10 to-transparent">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold">
              <TrendingUp className="size-5 text-teal-300" />
              Odhad nájezdu
            </h3>
            <span>Jistota odhadu · {drive.confidence}</span>
          </div>
          {drive.daily ? (
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {Object.entries({
                "7 dní": drive.daily * 7,
                "30 dní": drive.daily * 30,
                "365 dní": drive.daily * 365,
                "Tachometr za rok": mileage + drive.daily * 365,
              }).map(([label, km]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-xl font-bold">{distance(km)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>{drive.reason}</p>
          )}
          <details className="text-muted-foreground">
            <summary className="cursor-pointer text-teal-300">Jak jsme to vypočítali?</summary>
            <p className="mt-2">
              Počet úseků mezi odečty při koupi, tankování, nabíjení, servisu a výdajích je {drive.intervals}.
              Pokrývají {drive.days} dní. Jistota vychází z počtu úseků, délky historie a stáří záznamů.
            </p>
            <p>
              Průměr km za den má za posledních 30 dní váhu 50 %, předchozích 60 dní 30 % a dalších 90 dní 20
              %. Období bez dat vynecháváme a váhy přepočítáme.{" "}
              {drive.daily && "Výsledek je " + number(drive.daily) + " km denně."}
            </p>
            <p>
              Vycházíme z posledního evidovaného stavu. Zbývající km dělíme denním nájezdem. U kombinovaných
              připomínek ukazujeme dřívější termín. Odhady nemění upozornění.
            </p>
          </details>
        </CardContent>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4">
            <h3 className="flex items-center gap-2 text-lg font-bold">
              <CalendarClock className="size-5 text-teal-300" />
              Servis a termíny
            </h3>
            {!deadlines.length && <p>Zatím nemáte aktivní připomínky.</p>}
            {deadlines.map((item) => (
              <div key={item.id} className="space-y-2 border-t pt-3">
                <div className="flex flex-wrap justify-between gap-1">
                  <strong>{item.title}</strong>
                  <span className="text-teal-300">{deadline(item)}</span>
                </div>
                {item.km != null && item.time != null && (
                  <p>
                    {item.km < 0 ? "Překročeno o " : "Zbývá "}
                    {distance(Math.abs(item.km))}
                  </p>
                )}
                {item.progress != null && (
                  <div>
                    Vyčerpáno {number(item.progress)} % intervalu
                    <progress
                      aria-label={item.title}
                      className="block h-2 w-full accent-teal-400"
                      value={item.progress}
                      max={100}
                    />
                  </div>
                )}
                {item.price && (
                  <p>Odhad ceny · {formatCurrency(item.price.cost, item.price.currency)}</p>
                )}
              </div>
            ))}
            {seasons.length > 0 && (
              <div className="space-y-3 border-t pt-3">
                <strong>Sezónní přezutí</strong>
                <p className="text-muted-foreground">
                  Orientační termíny pro objednání do pneuservisu. Datum upravte podle počasí a místních
                  předpisů.
                </p>
                {seasons.map(({ title, time }) => (
                  <div key={title} className="space-y-2 rounded-xl border p-3">
                    <p className="font-semibold">{title}</p>
                    <p className="text-teal-300">{date(time)} · každý rok</p>
                    <Dialog>
                      <DialogTrigger render={<Button />}>Přidat připomínku</DialogTrigger>
                      <DialogContent className="sm:max-w-4xl">
                        <DialogHeader>
                          <DialogTitle>
                            {vehicle.name} · {title}
                          </DialogTitle>
                          <DialogDescription>
                            Upravte datum a roční opakování podle potřeby.
                          </DialogDescription>
                        </DialogHeader>
                        <ReminderForm
                          vehicles={[vehicle]}
                          defaultDate={new Date(time).toISOString().slice(0, 10)}
                          defaultNotifyBeforeDays={data.profile?.default_reminder_notify_before_days ?? 14}
                          action={createReminder}
                          draft={{
                            title,
                            category: "Pneumatiky",
                            dueDate: "",
                            lastDate: "",
                            lastMileage: null,
                            years: 1,
                          }}
                        />
                      </DialogContent>
                    </Dialog>
                  </div>
                ))}
              </div>
            )}
            {suggestions.map((s) => (
              <div key={s.id} id={"service-" + s.id} className="scroll-mt-32 space-y-2 border-t pt-3">
                <strong>
                  {s.type} · návrh při {distance(s.target)}
                </strong>
                <p className={s.remaining > 0 ? "text-teal-300" : "text-amber-300"}>
                  {s.remaining > 0
                    ? "Zbývá " + distance(s.remaining)
                    : s.remaining === 0
                      ? "Odhadovaný nájezd dosažen"
                      : "Odhad překročen o " + distance(-s.remaining)}
                </p>
                {s.remaining > 0 && (
                  <p>
                    {s.estimated != null && drive.daily
                      ? "Přibližně " + date(s.estimated) + " při nájezdu " + number(drive.daily) + " km denně"
                      : "Termín nelze spolehlivě odhadnout. " + (drive.reason ?? "")}
                  </p>
                )}
                <p>
                  Poslední výměna ·{" "}
                  <Link className={accent} href={"/service/" + s.id}>
                    {date(Date.parse(s.draft.lastDate))} při {distance(s.draft.lastMileage!)}
                  </Link>
                </p>
                <p>
                  Rozpoznané výměny · {s.count}
                  <br />
                  Průměrný interval · {distance(s.average)}
                  <br />
                  Interval pro návrh (medián) · {distance(s.interval)}
                </p>
                {s.price && (
                  <p>
                    Odhad ceny · {formatCurrency(s.price.cost, s.price.currency)}
                    <span className="block text-muted-foreground">
                      Medián cen celých servisních záznamů včetně dalších prací.
                    </span>
                  </p>
                )}
                <Dialog>
                  <DialogTrigger render={<Button />}>Přidat připomínku</DialogTrigger>
                  <DialogContent className="sm:max-w-4xl">
                    <DialogHeader>
                      <DialogTitle>
                        {vehicle.name} · {s.type}
                      </DialogTitle>
                      <DialogDescription>
                        Ověřte navržený nájezd a opakování podle servisního plánu výrobce.
                      </DialogDescription>
                    </DialogHeader>
                    <ReminderForm
                      vehicles={[vehicle]}
                      defaultDate=""
                      defaultNotifyBeforeDays={data.profile?.default_reminder_notify_before_days ?? 14}
                      action={createReminder}
                      draft={{ ...s.draft, interval: s.interval, target: s.target }}
                    />
                  </DialogContent>
                </Dialog>
              </div>
            ))}
            {plans.map(plan=><div key={plan.id} className="space-y-1 border-t pt-3">
              <strong>{plan.title}</strong>
              <p>Počet záznamů · {plan.count}</p>
              <Link className={accent} href={"/service/"+plan.id+"?add=plan"}>Nastavit vlastní interval →</Link>
            </div>)}
            {renewals.map(r=><div key={r.id} className="space-y-1 border-t pt-3">
              <strong>{r.title}</strong>
              <p>{r.time ? "Odhad podle plateb · "+date(r.time) : "Ověřte další termín podle dokladu."}
              {r.price && " · "+formatCurrency(r.price.cost,r.price.currency)}</p>
              <Link className={accent} href={"/expenses/"+r.id+"?add=plan"}>Nastavit připomínku →</Link>
            </div>)}
            <Link href="/reminders" className={"block " + accent}>
              Spravovat připomínky →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-4">
            <h3 className="flex items-center gap-2 text-lg font-bold">
              <Fuel className="size-5 text-teal-300" />
              Palivo a energie · 30 dní
            </h3>
            {!energy.length && (
              <p>
                {drive.conflict ? drive.reason : "Pro výpočet zaznamenejte dvě plná tankování nebo nabití."}
              </p>
            )}
            {energy.map(({ type, unit, summary, price, amount, cost, range, refill }) => (
              <div key={type + unit} className="space-y-2 border-t pt-3">
                <strong>
                  {names[type]} · {units[unit]}
                </strong>
                {summary ? (
                  <>
                    {amount != null && (
                      <p className="text-xl font-bold text-teal-300">
                        {number(amount)} {units[unit]} {cost != null && "· " + formatCurrency(cost, currency)}
                      </p>
                    )}
                    <p>
                      {number(summary.value)} {units[unit]}/100 km{" "}
                      {price != null && "· " + formatCurrency(price, currency, 2) + "/" + units[unit]}
                    </p>
                    <p className="text-muted-foreground">
                      Spotřeba mezi plnými doplněními včetně částečných × odhad nájezdu / 100. Počet úseků je{" "}
                      {summary.segmentCount}. Cena vychází z mediánu až pěti posledních jednotkových cen.
                    </p>
                    {range != null && (
                      <p>
                        Do 10% rezervy přibližně {distance(range)}
                        {refill && " · " + date(refill)}. Odhad z objemu nádrže a km od posledního plného
                        tankování. Řiďte se palivoměrem.
                      </p>
                    )}
                  </>
                ) : (
                  <p>Potřebujeme dvě plná doplnění s různým stavem tachometru.</p>
                )}
              </div>
            ))}
            <Link href="/fuel-energy" className={"block " + accent}>
              Palivo a energie →
            </Link>
          </CardContent>
        </Card>
      </div>
      <div id={"finance-"+vehicle.id}><FinancialCalendar budget={budget} /></div>
    </section>
    );
  });
}
