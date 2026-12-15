# SEO audit Vehila

## Rozsah a výsledky po úpravách

Lokální produkční sestavení Next.js s NEXT_PUBLIC_SITE_URL=https://www.vehilo.eu.
Chromium bez JavaScriptu, identifikace Googlebot, šířka 360 px. Jde o simulaci.
Pro každou adresu z /sitemap.xml jsme zkontrolovali odpověď, HTML a odkazy.

| Kontrola | Výsledek |
| --- | --- |
| HTTP 200, jazyk cs, právě jeden H1, bez vodorovného přesahu | 10 z 10 |
| Unikátní titulky a popisy | 10 z 10 |
| Vlastní kanonická cesta, indexace povolena, obrázek Open Graph a odpovídající titulek Twitter | 10 z 10 |
| Odkazy z úvodu | Všech 9 dalších veřejných stránek |
| Čitelný JSON-LD | Úvod a 6 tematických stránek |
| Soukromá část | Mimo sitemapu, layout používá noindex, robots.txt omezuje procházení |

## Změny

- Odstranili jsme společné pevné datum poslední změny. Volitelné lastmod má smysl vrátit po zavedení skutečných dat úprav obsahu.
- Sjednotili jsme metadata pro vyhledávání a sdílení. Titulky uvádějí značku jednou.
- Šest tematických stránek se vzájemně propojuje. Názvy odpovídají obsahu o správě auta, ceně za kilometr, servisní knížce, STK, tankování a dokumentech.

## Další měření a obsah

1. Síťová brána odmítla přístup k veřejné sitemapě (CONNECT 403). Ověřit živou sitemapu a preferovanou doménu www v Search Console. Zkontrolovat indexaci úvodu a šesti témat včetně kanonické adresy vybrané Googlem.
2. Uložit výchozí výsledky za 28 dní pro Česko podle dotazu a stránky. Porovnat zobrazení, kliknutí, CTR a pozice s dalším obdobím. Search Console zatím není připojena. Registrace v administraci zahrnují všechny zdroje.
3. Prověřit mobilní LCP, INP a CLS na živém webu v PageSpeed Insights. Lokální časy nevypovídají o zkušenosti návštěvníků. Zdrojový obrázek pro sdílení má přibližně 1,5 MB.
4. Podle dotazů doplnit konkrétní příklady a ukázky aplikace. Kandidáty jsou výpočet ceny za kilometr, nastavení další STK a zápis výměny oleje. Nejprve rozšířit existující stránky a zkontrolovat přechod k registraci.
