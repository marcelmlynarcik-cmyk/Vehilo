import Link from "next/link";
import { notFound } from "next/navigation";
import { calculators } from "@/lib/calculators";
import { publicMetadata } from "@/lib/public-metadata";
import { findSeoPage } from "@/lib/seo-pages";
import { Calculator } from "./calculator";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return calculators.map(({ slug }) => ({ slug }));
}

async function getTool({ params }: Props) {
  const { slug } = await params;
  return calculators.find(item => item.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const tool = await getTool(props);
  return publicMetadata("/kalkulacky/" + tool.slug, tool.title, tool.description);
}

export default async function CalculatorPage(props: Props) {
  const tool = await getTool(props);
  return (
    <main className="min-h-dvh bg-[#f4f1ea] text-[#101418]">
      <div className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-8">
        <Link className="inline-block py-2 font-semibold" href="/">← Vehilo</Link>
        <Link href="/kalkulacky" className="ml-4 inline-block py-2 font-semibold text-emerald-800 underline">Všechny kalkulačky</Link>
        <header className="space-y-3">
          <p className="font-semibold text-emerald-800">Zdarma bez registrace</p>
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">{tool.title}</h1>
          <p className="max-w-2xl text-lg">{tool.description}</p>
        </header>
        <Calculator key={tool.slug} slug={tool.slug} />
        <section className="max-w-3xl space-y-3 leading-7">
          <h2 className="text-2xl font-bold">Jak výpočet funguje?</h2>
          <p>{tool.formula}</p>
          <p>{tool.tip}</p>
          <Link className="block py-2 font-semibold text-emerald-800 underline" href={"/" + tool.topic}>{findSeoPage(tool.topic)?.title}</Link>
        </section>
        <section className="rounded-2xl bg-white p-6">
          <h2 className="text-xl font-bold">Kolik vás auto stojí ve skutečnosti?</h2>
          <p className="my-3">Zapisujte si ve Vehilu tankování, servis i pojištění. Výdaje pak uvidíte podle měsíců a vozidel.</p>
          <Link href="/" className="inline-block rounded-xl bg-teal-300 px-5 py-3 font-bold">Začít s Vehilem zdarma →</Link>
        </section>
        <nav aria-label="Další kalkulačky">
          <h2 className="mb-2 text-xl font-bold">Další kalkulačky</h2>
          {calculators.filter(item => item.slug !== tool.slug).map(item => (
            <Link key={item.slug} className="block py-3 underline" href={"/kalkulacky/" + item.slug}>{item.title}</Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
