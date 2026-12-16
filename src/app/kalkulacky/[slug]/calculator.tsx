"use client";

import { useState } from "react";
import { calculate, calculators } from "@/lib/calculators";

export function Calculator({ slug }: { slug: string }) {
  const tool = calculators.find(item => item.slug === slug)!;
  const example = tool.fields.map(field => field[1]);
  const [values, setValues] = useState(example);
  const { result, invalid } = calculate(tool, values);
  const original = values.every((value, i) => value === example[i]);

  return (
    <section className="grid gap-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-2">
      <div className="space-y-4">
        <h2 className="text-xl font-bold">Zadejte vlastní hodnoty</h2>
        {tool.fields.map(([label, hint, positive], i) => (
          <label key={label} className="block text-sm font-semibold">
            {label}
            <input
              type="text"
              inputMode="decimal"
              maxLength={17}
              placeholder={hint}
              value={values[i]}
              aria-invalid={i === invalid}
              aria-describedby={i === invalid ? "number-error" : undefined}
              onChange={event => setValues(values.map((value, index) => i === index ? event.target.value : value))}
              className="mt-1 block w-full min-w-0 rounded-xl border border-slate-400 bg-white px-4 py-3 text-base text-slate-950 focus:outline-emerald-700"
            />
            {i === invalid && <span id="number-error" className="text-red-800">
              Zadejte číslo {positive ? "větší než nula" : "od nuly"} bez mezer, nejvýše se čtyřmi desetinnými místy.
            </span>}
          </label>
        ))}
        <button className="min-h-11 font-semibold text-emerald-800 underline underline-offset-4" onClick={() => setValues(example)}>
          Obnovit příklad
        </button>
      </div>
      <div className="flex min-w-0 flex-col justify-center rounded-2xl bg-[#09161d] p-6 text-white">
        <output aria-live="polite" aria-atomic="true">
          <span className="text-sm text-slate-300">{original ? "Ukázkový výpočet" : "Váš výsledek"}</span>
          <strong className="my-4 block text-4xl tracking-tight text-teal-300 [overflow-wrap:anywhere]">
            {result === null ? "—" : result.toLocaleString("cs-CZ", { maximumFractionDigits: 2 })}{" "}
            <span className="inline-block text-lg">{tool.unit}</span>
          </strong>
        </output>
        <p className="text-sm leading-6 text-slate-300">Výsledek se přepočítá automaticky. Zadané hodnoty zůstávají v prohlížeči a do garáže se neukládají.</p>
      </div>
    </section>
  );
}
