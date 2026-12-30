import Link from "next/link";
import { getTranslator } from "@/lib/i18n/server";
import { loadGarageData } from "@/lib/data/garage";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { pragueDay } from "@/lib/calculations/monthly";
import { FamilyForm, OwnerForms } from "./form";

import { loadShares, type Share } from "@/lib/data/family";
import { familyMonth, type DriverTotal } from "@/lib/calculations/family-month";
import { DriverSummary } from "./summary";

type Entry = {
  id: string;
  date: string;
  title: string | null;
  amount: number;
  currency: string;
  quantity: number | null;
  unit: string | null;
  km: number | null;
  owner: boolean;
  author: string | null;
};
const panel =
  "space-y-4 rounded-3xl border bg-card p-5 [overflow-wrap:anywhere]";
const input =
  "mt-1 block w-full min-w-0 rounded-xl border bg-background p-3 text-base";
export default async function Family({
  searchParams,
}: {
  searchParams: Promise<{ car?: string; p?: string; month?: string }>;
}) {
  const t = await getTranslator();
  const say = (cs: string, sk: string) => (t.locale === "sk-SK" ? sk : cs);
  const error = say(
    "Data se nepodařilo načíst. Obnov stránku.",
    "Údaje sa nepodarilo načítať. Obnov stránku.",
  );
  const db = await getSupabaseServerClient();
  if (!db) return <p>{error}</p>;
  const [params, { data }, shares] = await Promise.all([
    searchParams,
    loadGarageData(),
    loadShares(),
  ]);
  if (!shares) return <p role="alert">{error}</p>;
  const cars = [
    ...data.vehicles.map((v) => ({
      id: v.id,
      name: v.name,
      active: v.status === "active",
      share: null,
    })),
    ...shares
      .filter((s) => !s.owner && s.accepted)
      .map((s) => ({ id: s.vehicle, name: s.car, active: s.active, share: s })),
  ];
  const car = params.car ? cars.find((c) => c.id === params.car) : cars[0];
  const pending = shares.some(s => !s.owner && !s.accepted);
  const guest = car?.share;
  const page = Math.min(5000, Math.max(0, parseInt(params.p ?? "0", 10) || 0));
  const today = pragueDay(new Date());
  const month = familyMonth(params.month, today);
  const [history, totals] = car && (!guest || car.active)
    ? await Promise.all([
        db.rpc("family_history", { car_id: car.id, page_no: page }),
        db.rpc("family_month", { car_id: car.id, month_start: month + "-01" }),
      ])
    : [null, null];
  const rows = (history?.data ?? []) as unknown as Entry[];
  const read = say("Pouze čtení", "Iba čítanie");
  const drive = say("Čtení a přidávání", "Čítanie a pridávanie");
  const role = (s: Share) => (s.mode === "drive" ? drive : read);
  const date = (d: string) =>
    new Date(d).toLocaleDateString(t.locale, { timeZone: "Europe/Prague" });
  const until = (s: Share) =>
    "Pozvánka do" + " " + date(s.expires);
  const charge = guest?.power === "electric";
  const hybrid = guest?.power === "plug_in_hybrid";
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl font-bold">Rodinná garáž</h1>
      {shares
        .filter((s) => !s.owner && !s.accepted)
        .map((s) => (
          <section className={panel} key={s.id}>
            <h2 className="text-xl font-bold">{s.car}</h2>
            <p>
              {s.email} · {until(s)} · {role(s)}
            </p>
            <p>
              {say(
                "U záznamů ostatní uvidí tvé jméno.",
                "Pri záznamoch ostatní uvidia tvoje meno.",
              )}
            </p>
            <FamilyForm
              op="accept"
              item={s.id}
              label={say("Přijmout", "Prijať")}
            />
            <FamilyForm
              op="remove"
              item={s.id}
              label={say("Odmítnout", "Odmietnuť")}
            />
          </section>
        ))}
      <nav className="flex flex-wrap gap-2">
        {cars.map((c) => (
          <Link
            className={
              "rounded-xl border p-3 [overflow-wrap:anywhere] " +
              (c.id === car?.id ? "bg-primary text-primary-foreground" : "")
            }
            href={"/family?car=" + c.id}
            key={c.id}
          >
            {c.name} ·{" "}
            {c.share ? say("Sdílené", "Zdieľané") : say("Vlastní", "Vlastné")}
          </Link>
        ))}
      </nav>
      {!car ? (
        params.car && !shares.some(s => !s.owner && s.vehicle === params.car) ? (
          <p role="status">{say("Toto vozidlo už není dostupné.", "Toto vozidlo už nie je dostupné.")} <Link href="/family" className="underline">Rodinná garáž</Link></p>
        ) : pending ? null : <Link href="/vehicles/new">
          {say("Přidat vlastní vozidlo", "Pridať vlastné vozidlo")} →
        </Link>
      ) : (
        <div key={car.id} className="space-y-5">
          {!car.active && (
            <p>
              {say(
                "Sdílení je pozastaveno. Vozidlo je v archivu.",
                "Zdieľanie je pozastavené. Vozidlo je v archíve.",
              )}
            </p>
          )}
          {guest ? (
            <section className={panel}>
              <h2 className="text-xl font-bold">
                {car.name}{car.active && guest.km != null && " · " + guest.km + " km"}
              </h2>
              <p>
                {guest.email} · {role(guest)}
              </p>
              {car.active &&
                guest.mode === "drive" &&
                ["energy", "expense"].map((op) => {
                  const fuel = op === "energy";
                  return (
                    <details key={op} className="border-t pt-4">
                      <summary className="cursor-pointer font-bold text-primary">
                        +{" "}
                        {fuel
                          ? charge
                            ? t("Nabíjení")
                            : hybrid
                              ? t("Tankování") + " / " + t("Nabíjení")
                              : t("Tankování")
                          : say("Výdaj", "Výdavok")}
                      </summary>
                      <FamilyForm op={op} item={guest.id} label={t("Uložit")}>
                        <label>
                          {t("Datum")}
                          <input
                            className={input}
                            name="date"
                            type="date"
                            max={today}
                            defaultValue={today}
                            required
                          />
                        </label>
                        {fuel ? (
                          <>
                            {hybrid && (
                              <select
                                aria-label="Typ"
                                className={input}
                                name="kind"
                              >
                                <option value="fuel">
                                  {t("Tankování")} (l)
                                </option>
                                <option value="charging">
                                  {t("Nabíjení")} (kWh)
                                </option>
                              </select>
                            )}
                            <label>
                              {say("Množství", "Množstvo")} (
                              {charge
                                ? "kWh"
                                : hybrid
                                  ? "l / kWh"
                                  : guest.power === "cng"
                                    ? "kg"
                                    : "l"}
                              )
                              <input
                                className={input}
                                type="number"
                                step=".001"
                                min=".001"
                                max="100000"
                                required
                                name="quantity"
                              />
                            </label>
                            <label>
                              <input type="checkbox" name="full" />{" "}
                              {say("Do plna", "Doplna")}
                            </label>
                          </>
                        ) : (
                          <>
                            <label>
                              {t("Kategorie")}
                              <select className={input} name="category">
                                {[
                                  "Ostatní",
                                  "STK",
                                  "Parkování",
                                  "Pojištění",
                                  "Dálniční známka",
                                  "Pneumatiky",
                                  "Mýto",
                                  "Mytí a detailing",
                                ].map((v) => (
                                  <option key={v} value={v}>
                                    {t(v)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Popis
                              <input
                                name="description"
                                className={input}
                                required
                                maxLength={120}
                              />
                            </label>
                          </>
                        )}
                        <label>
                          {say("Tachometr", "Tachometer")} (km)
                          <input
                            className={input}
                            type="number"
                            min="1"
                            max="10000000"
                            required={fuel}
                            name="km"
                          />
                        </label>
                        <label>
                          {say("Cena celkem", "Cena spolu")} ({guest.currency})
                          <input
                            type="number"
                            className={input}
                            name="amount"
                            min="0"
                            step=".01"
                            required
                          />
                        </label>
                      </FamilyForm>
                    </details>
                  );
                })}
              <FamilyForm
                op="remove"
                item={guest.id}
                label={say("Opustit garáž", "Opustiť garáž")}
              />
            </section>
          ) : (
            <section className={panel}>
              <OwnerForms>
              <h2 className="text-xl font-bold">{car.name}</h2>
              {car.active && (
                <>
                  <p>
                    {say(
                      "Pozvaný uvidí tvůj e-mail a název auta. Po přijetí uvidí také tachometr a celou historii tankování a výdajů včetně popisů, cen a jmen řidičů. Přístup můžeš kdykoli odebrat.",
                      "Pozvaný uvidí tvoj e-mail a názov auta. Po prijatí uvidí aj tachometer a celú históriu tankovaní a výdavkov vrátane popisov, cien a mien vodičov. Prístup môžeš kedykoľvek odobrať.",
                    )}
                  </p>
                  <FamilyForm
                    op="invite"
                    item={car.id}
                    label={say("Poslat pozvánku", "Poslať pozvánku")}
                  >
                    <label>
                      E-mail
                      <input
                        className={input}
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                      />
                    </label>
                    <select
                      className={input}
                      aria-label={say("Oprávnění", "Oprávnenie")}
                      name="mode"
                    >
                      <option value="read">{read}</option>
                      <option value="drive">{drive}</option>
                    </select>
                  </FamilyForm>
                </>
              )}
              {shares
                .filter((s) => s.owner && s.vehicle === car.id)
                .map((s) => (
                  <div key={s.id} className="space-y-2 border-t pt-4">
                    <strong>{s.email}</strong>
                    <p>
                      {s.accepted ? t("Aktivní") : until(s)} · {role(s)}
                    </p>
                    {car.active && !s.accepted && (
                      <FamilyForm
                        op="resend"
                        item={car.id}
                        label={say("Poslat znovu", "Poslať znova")}
                      >
                        <input type="hidden" name="share" value={s.id} />
                        <input type="hidden" name="email" value={s.email} />
                      </FamilyForm>
                    )}
                    <FamilyForm
                      op="mode"
                      item={s.id}
                      label={s.mode === "drive" ? read : drive}
                    >
                      <input
                        type="hidden"
                        name="mode"
                        value={s.mode === "drive" ? "read" : "drive"}
                      />
                    </FamilyForm>
                    <FamilyForm
                      op="remove"
                      item={s.id}
                      label={say("Odebrat přístup", "Odobrať prístup")}
                    />
                  </div>
                ))}
              </OwnerForms>
            </section>
          )}
          {totals && (
            <DriverSummary car={car.id} sk={t.locale === "sk-SK"} month={month} latest={today.slice(0,7)}
              rows={totals.error ? null : totals.data as unknown as DriverTotal[]} />
          )}
          {history && (
            <section className={panel}>
              <h2 className="text-xl font-bold">
                {say("Historie", "História")}
              </h2>
              {history.error
                ? error
                : !rows.length &&
                  say("Zatím bez záznamů.", "Zatiaľ bez záznamov.")}
              {rows.slice(0, 20).map((e) => (
                <article className="border-t pt-3" key={e.id}>
                  <strong>
                    {e.title ??
                      e.quantity +
                        " " +
                        (e.unit === "liters" ? "l" : e.unit)}{" "}
                    · {e.amount.toLocaleString(t.locale)} {e.currency}
                  </strong>
                  <p>
                    {date(e.date)} ·{" "}
                    {e.owner
                      ? say("Majitel", "Majiteľ")
                      : e.author || say("Řidič", "Vodič")}
                    {e.km != null && " · " + e.km + " km"}
                  </p>
                </article>
              ))}
              <div className="flex gap-4 text-primary">
                {page > 0 && (
                  <Link href={`/family?car=${car.id}&month=${month}&p=${page - 1}`}>
                    ← {say("Novější", "Novšie")}
                  </Link>
                )}
                {rows.length > 20 && (
                  <Link href={`/family?car=${car.id}&month=${month}&p=${page + 1}`}>
                    {say("Starší", "Staršie")} →
                  </Link>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
