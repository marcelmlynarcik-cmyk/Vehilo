"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslator } from "@/lib/i18n/client";
import { simulate, type ownership } from "@/lib/calculations/ownership";

export function OwnershipCard({ cost: c, id }: { cost: ReturnType<typeof ownership>; id: string }) {
  const t = useTranslator();
  const sk = t.locale === "sk-SK";
  const [distance, setDistance] = useState(String(c.scenario?.km ?? ""));
  const money = (v:number|null) => v == null ? "—" : t.currency(v,c.currency,2);
  const missing = [
    c.purchase == null && (sk ? "kúpnu cenu" : "kupní cenu"),
    c.value == null && (sk ? "aktuálnu hodnotu" : "aktuální hodnotu"),
    !c.start && (sk ? "dátum kúpy" : "datum koupě"),
    !c.km && (sk ? "stav tachometra pri kúpe a dnes" : "stav tachometru při koupi a dnes"),
  ].filter(Boolean);
  const labels = sk ? ["Palivo a energia","Servis","Ostatné výdavky","Strata hodnoty"] : ["Palivo a energie","Servis","Ostatní výdaje","Ztráta hodnoty"];
  const colors = ["bg-teal-400","bg-sky-400","bg-violet-400","bg-amber-400"];
  const values = [...c.parts,Math.max(0,c.loss ?? 0)];
  const sum = values.reduce((n,v)=>n+v,0);
  return <section className="space-y-4 rounded-3xl border bg-card p-5 text-sm [overflow-wrap:anywhere]">
    <h2 className="text-lg font-bold">{sk ? "Náklady na vlastníctvo" : "Náklady na vlastnictví"}</h2>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[t("Kupní cena"), t("Aktuální hodnota"),sk?"Prevádzka":"Provoz",sk?"Spolu":"Celkem"].map((label,i)=>
        <div key={label}><dt className="text-muted-foreground">{label}</dt>
          <dd className={i===3?"text-lg font-bold text-teal-300":"font-bold"}>{money([c.purchase,c.value,c.operating,c.total][i])}</dd></div>)}
    </dl>
    {c.mixed ? <p>{sk?"Záznamy v rôznych menách nesčítavame.":"Záznamy v různých měnách nesčítáme."}</p> : <>
      {sum>0 && <div className="flex h-3 overflow-hidden rounded-full" aria-hidden="true">
        {values.map((n,i)=><span key={labels[i]} className={colors[i]} style={{width:100*n/sum+"%"}}/>)}
      </div>}
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-8">
        {[...c.parts,c.loss].map((n,i)=><div className="flex items-center gap-2" key={labels[i]}>
          <span className={"size-2.5 shrink-0 rounded-full "+colors[i]}/>
          {i===3 && n!=null && n<0 ? (sk?"Zhodnotenie":"Zhodnocení") : labels[i]}
          <b className="ml-auto">{money(n==null?null:Math.abs(n))}</b></div>)}
      </div>
      <p className="text-muted-foreground">{c.total==null
        ? (sk?"Priemery zahŕňajú iba zaznamenanú prevádzku.":"Průměry zahrnují pouze zaznamenaný provoz.")
        : (sk?"Spolu = prevádzka + kúpna cena − aktuálna hodnota":"Celkem = provoz + kupní cena − aktuální hodnota")}
        {c.km ? " · "+c.km.toLocaleString(t.locale)+" "+t("km od koupě") : ""}</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[c.perKm,c.daily,c.annual==null?null:c.annual/12,c.annual].map((n,i)=>
          <div className="rounded-xl bg-muted/40 p-3" key={i}>
            <dt className="text-muted-foreground">{(sk?["Za km","Denne","Mesačne","Ročne"]:["Za km","Denně","Měsíčně","Ročně"])[i]}</dt>
            <dd className="font-bold">{money(n)}</dd>
          </div>)}
      </dl>
    </>}
    {!c.records && <p className="text-amber-200">{sk?"Zatiaľ nemáš záznamy o prevádzke.":"Zatím nemáš záznamy o provozu."}</p>}
    {missing.length>0 && <Link className="block text-teal-300" href={"/vehicles/"+id+"/edit"}>
      {sk?"Doplniť alebo skontrolovať":"Doplnit nebo zkontrolovat"} {missing.join(", ")} →</Link>}
    {c.days!=null && !c.mixed && <details className="border-t pt-3">
      <summary className="cursor-pointer font-semibold">{sk?"Koľko ma bude stáť ďalší rok prevádzky?":"Kolik mě bude stát další rok provozu?"}</summary>
      {c.scenario ? <div className="mt-3 space-y-3">
        <label className="block">{sk?"Plánovaný nájazd (km)":"Plánovaný nájezd (km)"}
          <input type="number" inputMode="numeric" min="0" step="1" value={distance} onChange={e=>setDistance(e.target.value)}
            className="mt-1 block w-full max-w-xs rounded-xl border bg-background p-3 text-base"/></label>
        <output className="block text-xl font-bold text-teal-300">{money(/^\d{1,7}$/.test(distance)?simulate(c.scenario,Number(distance)):null)}</output>
        {c.scenario.energyRate===0 && <p className="text-amber-200">{sk?"Bez nákladov na palivo či nabíjanie sa odhad s nájazdom nemení.":"Bez nákladů na palivo či nabíjení se odhad s nájezdem nemění."}</p>}
        <p className="text-muted-foreground">{sk
          ?"Palivo a energiu počítame podľa ceny za km od kúpy. Servis a ostatné výdavky ostávajú na úrovni ročného priemeru. Odhad nezahŕňa zmenu hodnoty auta."
          :"Palivo a energii počítáme podle ceny za km od koupě. Servis a ostatní výdaje zůstávají na úrovni ročního průměru. Odhad nezahrnuje změnu hodnoty auta."}</p>
      </div> : <p className="mt-2">{sk?"Odhad vyžaduje 90 dní od kúpy, prejdené kilometre a záznamy nákladov.":"Odhad vyžaduje 90 dní od koupě, ujeté kilometry a záznamy nákladů."}</p>}
    </details>}
  </section>;
}
