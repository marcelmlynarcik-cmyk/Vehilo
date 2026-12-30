import Link from "next/link";
import { calculators } from "@/lib/calculators";
import { publicMetadata } from "@/lib/public-metadata";
import { publicSiteUrl } from "@/lib/site";

export const metadata = publicMetadata("/kalkulacky", "Auto kalkulačky zdarma – spotřeba a cena jízdy",
  "Spočítejte si spotřebu paliva, cenu cesty, náklady na kilometr nebo měsíční náklady na vlastní auto. Bez registrace, s příklady v Kč.");

export default function CalculatorsPage() {
  const list = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: calculators.map((tool, i) => ({
      "@type": "ListItem", position: i + 1, name: tool.title,
      url: publicSiteUrl + "/kalkulacky/" + tool.slug,
    })),
  };
  return (
    <main className="min-h-dvh bg-[#f4f1ea] text-[#101418]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list).replace(/</g, "\\u003c") }} />
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-8">
        <Link className="inline-block py-2 font-semibold" href="/">← Vehilo</Link>
        <header className="space-y-3">
          <p className="font-semibold text-emerald-800">Zdarma bez registrace</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Auto kalkulačky</h1>
          <p className="max-w-2xl text-lg">Plánujete výlet nebo porovnáváte náklady na dvě auta? Vyberte si výpočet a nahraďte ukázkové hodnoty vlastními údaji.</p>
        </header>
        <div className="grid gap-4 sm:grid-cols-2">
          {calculators.map(tool => (
            <Link key={tool.slug} href={"/kalkulacky/" + tool.slug}
              className="flex flex-col gap-3 rounded-2xl border border-black/10 bg-white p-5 hover:border-emerald-700">
              <h2 className="text-xl font-bold">{tool.title}</h2>
              <p className="leading-6">{tool.description}</p>
              <span className="mt-auto font-semibold text-emerald-800">Výsledek v {tool.unit} →</span>
            </Link>
          ))}
        </div>
        <section className="space-y-3 rounded-2xl bg-[#09161d] p-6 text-white">
          <h2 className="text-xl font-bold">Kolik stojí cesta dlouhá 300 km?</h2>
          <p>Při spotřebě 6,5 l/100 km a ceně 36 Kč za litr zaplatíte za palivo 702 Kč. S parkováním za 100 Kč vyjde výlet na 802 Kč. Ve dvou je to 401 Kč na osobu.</p>
          <p>Chcete zahrnout také servis, pneumatiky a pojištění? Použijte cenu za kilometr z celoročních výdajů. Palivo v ní už je započtené.</p>
          <Link className="inline-block py-2 font-semibold text-teal-300 underline" href="/evidence-nakladu-na-auto">Jak evidovat výdaje za auto</Link>
        </section>
      </div>
    </main>
  );
}
