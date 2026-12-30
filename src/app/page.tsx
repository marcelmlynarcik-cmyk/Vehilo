import { calculators } from "@/lib/calculators";
import { publicMetadata } from "@/lib/public-metadata";
import Image from "next/image";
import Link from "next/link";
import {
  BarChart3,
  Bell,
  Car,
  CheckCircle2,
  FileText,
  Fuel,
  Gauge,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { signInWithGoogle } from "@/app/auth/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supportEmail, supportMailto } from "@/lib/contact";
import { legalLinks } from "@/lib/legal";
import { seoPages } from "@/lib/seo-pages";
import { publicSiteLogoUrl, publicSiteUrl } from "@/lib/site";

const heroMetrics = [
  { label: "Náklady", value: "Měsíce i celkem", tone: "text-emerald-300" },
  { label: "Provoz", value: "Kč/km", tone: "text-sky-300" },
  { label: "Termíny", value: "Servis a STK", tone: "text-amber-300" },
];

const productAreas = [
  {
    title: "Vozidla a garáž",
    description: "Uložte jedno auto i více vozidel včetně nájezdu, typu pohonu, nákupních údajů a základních detailů.",
    icon: Car,
  },
  {
    title: "Náklady a provoz",
    description: "Evidujte výdaje, servis, palivo a nabíjení. Dashboard počítá měsíční náklady, cenu za kilometr i celkové vlastnictví.",
    icon: BarChart3,
  },
  {
    title: "Palivo a nabíjení",
    description: "Formuláře a přehledy se přizpůsobují benzínu, naftě, hybridům, elektromobilům, LPG i CNG.",
    icon: Fuel,
  },
  {
    title: "Servisní historie",
    description: "Servisní záznamy ukládají typ práce, poskytovatele, díly, cenu, fakturu a poznámky ke konkrétnímu vozidlu.",
    icon: Wrench,
  },
  {
    title: "Připomínky v aplikaci",
    description: "Datumové, kilometrové i kombinované připomínky jde vytvořit, upravit, odložit, dokončit nebo zopakovat.",
    icon: Bell,
  },
  {
    title: "Přílohy k záznamům",
    description: "Výdaje podporují účtenky a servisní záznamy podporují faktury. Samostatný modul dokumentů se dál rozšiřuje.",
    icon: FileText,
  },
];

const trustItems = [
  "Soukromá garáž pro jedno auto i více vozidel",
  "Přihlášení přes Google",
  "Reálná data uložená pod vaším účtem",
];

export const metadata = publicMetadata(
  "/",
  "Správa auta, servis, tankování a náklady",
  "Vehilo je česká aplikace pro správu auta. Sledujte náklady, tankování, nabíjení, servis, dokumenty a připomínky pro jedno vozidlo i celou garáž.",
);

export default function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  return <Landing searchParams={searchParams} />;
}

async function Landing({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="min-h-dvh bg-[#f4f1ea] text-[#101418]">
      <section className="relative isolate overflow-hidden bg-[#05080d] text-white">
        <Image
          src="/pozadie/vehilo-hero-background.png"
          alt=""
          fill
          sizes="100vw"
          className="-z-30 object-cover object-center"
          priority
        />
        <div className="absolute inset-0 -z-20 bg-[#05080d]/38" />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_22%_46%,rgba(14,165,233,0.16),transparent_36%),linear-gradient(90deg,rgba(5,8,13,0.68),rgba(5,8,13,0.42)_45%,rgba(5,8,13,0.76))]" />

        <div className="mx-auto flex min-h-[92svh] w-full max-w-7xl flex-col px-4 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] sm:px-6 md:px-8 lg:min-h-[88svh]">
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-2xl shadow-black/30 ring-1 ring-white/20 sm:size-16">
                <Image
                  src="/logo/Logo.png"
                  alt="Vehilo"
                  width={72}
                  height={72}
                  className="size-[3.25rem] object-contain sm:size-[3.75rem]"
                  priority
                />
              </div>
              <div className="leading-tight">
                <div className="text-2xl font-semibold tracking-tight sm:text-3xl">Vehilo</div>
                <div className="text-xs font-medium uppercase tracking-[0.22em] text-white/55 sm:text-sm">
                  Chytrá garáž
                </div>
              </div>
            </div>

            <form action={signInWithGoogle} className="hidden sm:block">
              <Button type="submit" variant="secondary" className="h-10 px-4">
                Přihlásit se
              </Button>
            </form>
          </header>

          <div className="grid min-w-0 flex-1 items-center gap-8 py-6 md:py-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,1fr)] lg:gap-10">
            <div className="min-w-0 max-w-3xl space-y-5">
              <Badge className="h-7 rounded-full border-white/15 bg-white/10 px-3 text-white hover:bg-white/10">
                <Sparkles className="size-3.5" aria-hidden="true" />
                Soukromý přehled nákladů a servisu
              </Badge>

              <div className="space-y-5">
                <h1 className="text-4xl font-semibold leading-[0.98] tracking-tight text-balance min-[390px]:text-[42px] sm:text-6xl lg:text-7xl">
                  Vehilo pro skutečné náklady na auto.
                </h1>
                <p className="max-w-[calc(100vw-2rem)] text-base leading-7 text-white/72 sm:max-w-xl sm:text-lg lg:max-w-2xl">
                  Sledujte výdaje, tankování a servis každého vozidla. Vehilo vám připomene STK i další důležité termíny.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <form action={signInWithGoogle} className="w-[calc(100vw-2rem)] max-w-full sm:w-auto">
                  <Button type="submit" className="h-12 w-full bg-white px-5 text-[#101418] hover:bg-white/90 sm:w-auto">
                    Pokračovat přes Google
                  </Button>
                </form>
                <div className="flex items-center gap-2 text-sm text-white/62">
                  <LockKeyhole className="size-4 text-emerald-300" aria-hidden="true" />
                  Vaše data patří jen vašemu účtu.
                </div>
              </div>

              {(params.auth === "deleted" || params.auth === "deleted-sk") && (
                <p role="status" className="rounded-xl border border-teal-400/40 p-3 text-teal-200">
                  {params.auth === "deleted-sk" ? "Tvoj účet Vehilo bol vymazaný." : "Tvůj účet Vehilo byl smazán."}
                </p>
              )}
              {(params.auth === "missing-supabase" || params.auth === "google-error") ? (
                <div role="alert" className="max-w-xl rounded-lg border border-red-300/30 bg-red-500/10 p-3 text-sm text-red-100">
                  {params.auth === "missing-supabase"
                    ? "Přihlášení teď není dostupné. Zkuste to prosím později."
                    : "Přihlášení přes Google se nepodařilo. Zkuste to znovu nebo kontaktujte podporu."}
                </div>
              ) : null}

              <div className="grid max-w-2xl gap-3 pt-2 sm:grid-cols-3">
                {trustItems.map((item) => (
                  <div key={item} className="flex gap-2 text-sm leading-5 text-white/70">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" aria-hidden="true" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative mx-auto min-w-0 w-[calc(100vw-2rem)] max-w-full pb-8 sm:w-full sm:max-w-[620px] lg:pb-0">
              <div className="rounded-[1.75rem] border border-white/12 bg-[#171c22] p-3 shadow-2xl shadow-black/40">
                <div className="min-w-0 rounded-[1.25rem] border border-white/10 bg-[#0f1318] p-4 sm:p-5">
                  <div className="mb-5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-white/56">Ukázka přehledu</div>
                      <div className="text-2xl font-semibold tracking-tight">Moje garáž</div>
                    </div>
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-400/12 text-emerald-300">
                      <Car className="size-6" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="grid min-w-0 gap-3 sm:grid-cols-3">
                    {heroMetrics.map((metric) => (
                      <div key={metric.label} className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
                        <div className="text-xs text-white/48">{metric.label}</div>
                        <div className={`mt-2 text-xl font-semibold tracking-tight ${metric.tone}`}>
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid min-w-0 gap-3 lg:grid-cols-[1fr_0.74fr]">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                      <div className="mb-4 flex items-center justify-between">
                        <div className="text-sm font-medium text-white/70">Výdaje podle měsíce</div>
                        <Gauge className="size-4 text-sky-300" aria-hidden="true" />
                      </div>
                      <div className="flex h-36 items-end gap-2">
                        {[42, 58, 34, 72, 48, 86, 64, 76].map((height, index) => (
                          <div
                            key={index}
                            className="flex-1 rounded-t-md bg-sky-300/80"
                            style={{ height: `${height}%` }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3">
                      <div className="rounded-2xl border border-amber-300/20 bg-amber-300/10 p-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-amber-100">
                          <Bell className="size-4" aria-hidden="true" />
                          Připomínka v aplikaci
                        </div>
                        <div className="mt-2 text-xs leading-5 text-amber-100/70">
                          Datum, kilometry nebo kombinace obou.
                        </div>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                        <div className="flex items-center gap-2 text-sm font-medium text-white/76">
                          <FileText className="size-4 text-emerald-300" aria-hidden="true" />
                          Účtenky a faktury
                        </div>
                        <div className="mt-2 text-xs leading-5 text-white/46">
                          Přílohy u výdajů a servisu.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-12 sm:px-6 md:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:py-16">
        <div className="space-y-4">
          <Badge variant="outline" className="border-[#101418]/15 bg-white/60 text-[#101418]">
            Co budete mít po ruce
          </Badge>
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Praktická garáž pro každodenní provoz, servis i dlouhodobé náklady.
          </h2>
          <p className="text-base leading-7 text-[#4b535b]">
            Aplikace už pracuje s reálnými daty: vozidla, výdaje, tankování, nabíjení, servis, účtenky,
            faktury a připomínky jsou navázané na konkrétní vozidlo a přihlášený účet.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {productAreas.map((area) => {
            const Icon = area.icon;

            return (
              <article key={area.title} className="rounded-2xl border border-[#101418]/10 bg-white p-5 shadow-sm">
                <div className="mb-5 flex size-10 items-center justify-center rounded-xl bg-[#101418] text-white">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold">{area.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#5d656d]">{area.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 md:px-8">
        <h2 className="text-3xl font-semibold tracking-tight">Kalkulačky zdarma bez registrace</h2>
        <Link className="inline-block py-3 font-semibold underline underline-offset-4" href="/kalkulacky">Porovnat výpočty a příklady nákladů na auto →</Link>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {calculators.map(tool => (
            <Link key={tool.slug} href={"/kalkulacky/" + tool.slug}
              className="flex items-center justify-between gap-4 rounded-2xl bg-[#09161d] p-5 font-semibold text-white hover:bg-emerald-950">
              {tool.title}<span aria-hidden="true" className="text-xl text-teal-300">↗</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-[#101418]/10 bg-[#ebe6dc]">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 md:px-8">
          <div className="max-w-3xl">
            <Badge variant="outline" className="border-[#101418]/15 bg-white/70 text-[#101418]">
              Podrobnosti
            </Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Vehilo podle toho, co právě řešíte s autem.
            </h2>
          </div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {seoPages.map((page) => {
              const Icon = page.icon;

              return (
                <Link
                  key={page.slug}
                  href={`/${page.slug}`}
                  className="rounded-2xl border border-[#101418]/10 bg-white p-5 shadow-sm transition-colors hover:border-[#101418]/25"
                >
                  <Icon className="size-5 text-emerald-700" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold">{page.h1}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#5d656d]">{page.description}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-[#101418]/10 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 md:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-5 text-emerald-700" aria-hidden="true" />
              <p className="text-sm leading-6 text-[#4b535b]">
                Vehilo je připravené pro reálná uživatelská data a soukromé záznamy každého účtu.
              </p>
            </div>
            <a className="text-sm font-medium text-[#101418] underline-offset-4 hover:underline" href={supportMailto}>
              Kontakt: {supportEmail}
            </a>
          </div>
          <form action={signInWithGoogle}>
            <Button type="submit" className="h-10 w-full px-4 sm:w-auto">
              Začít používat Vehilo
            </Button>
          </form>
          </div>
          <div className="flex flex-col gap-3 border-t border-[#101418]/10 pt-5 text-sm text-[#5d656d] sm:flex-row sm:items-center sm:justify-between">
            <div>© 2026 Vehilo. Bezplatná aplikace bez marketingového sledování.</div>
            <nav className="flex flex-wrap gap-x-4 gap-y-2">
              {legalLinks.map((link) => (
                <Link key={link.href} href={link.href} className="underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Vehilo",
              alternateName: "Vehilo aplikace",
              url: publicSiteUrl,
              publisher: {
                "@id": `${publicSiteUrl}/#organization`,
              },
              inLanguage: "cs-CZ",
            },
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": `${publicSiteUrl}/#organization`,
              name: "Vehilo",
              url: publicSiteUrl,
              logo: {
                "@type": "ImageObject",
                url: publicSiteLogoUrl,
                contentUrl: publicSiteLogoUrl,
                width: 512,
                height: 512,
              },
              image: publicSiteLogoUrl,
            },
            {
              "@context": "https://schema.org",
              "@type": ["WebApplication", "SoftwareApplication"],
              name: "Vehilo",
              url: publicSiteUrl,
              applicationCategory: "FinanceApplication",
              operatingSystem: "Web, Android, iOS",
              inLanguage: "cs-CZ",
              provider: {
                "@id": `${publicSiteUrl}/#organization`,
              },
              description:
                "Vehilo je česká aplikace pro správu auta. Sledujte náklady, tankování, nabíjení, servis, dokumenty a připomínky pro jedno vozidlo i celou garáž.",
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "CZK",
              },
            },
          ]),
        }}
      />
    </main>
  );
}
