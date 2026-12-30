import { featurePages } from "./feature-pages";
import { BarChart3, Bell, Car, FileText, Fuel, Wrench, type LucideIcon } from "lucide-react";

export type SeoPage = {
  slug: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  icon: LucideIcon;
  sections: Array<{
    title: string;
    body: string;
  }>;
  highlights: string[];
  preview: string;
  example: string;
  exampleTitle: string;
  questions: [string, string][];
};

export const topicPages: SeoPage[] = [
  {
    slug: "sprava-auta",
    title: "Správa auta online zdarma",
    description:
      "Spravujte auto online ve Vehilo. Evidence vozidel, nákladů, tankování, nabíjení, servisu, dokumentů a připomínek na jednom místě.",
    h1: "Správa auta online bez tabulek a ztracených dokladů",
    intro:
      "Vehilo pomáhá vést přehled o autě od nákupu přes každodenní provoz až po servis, dokumenty a důležité termíny.",
    icon: Car,
    sections: [
      {
        title: "Jedno místo pro celou garáž",
        body: "Do aplikace můžete uložit jedno vozidlo i více aut. Každé vozidlo má vlastní nájezd, typ pohonu, provozní záznamy, dokumenty a historii nákladů.",
      },
      {
        title: "Reálné náklady na provoz",
        body: "Vehilo propojuje výdaje, palivo, nabíjení a servisní záznamy, aby bylo vidět, kolik auto skutečně stojí měsíčně i za kilometr.",
      },
      {
        title: "Připomínky pro termíny a kilometry",
        body: "Servis, STK/MOT, dokumenty nebo pojištění můžete sledovat podle data, nájezdu nebo kombinace obou hodnot.",
      },
    ],
    preview: "vehicles",
    example: "Do garáže přidejte obě auta a pojmenujte je třeba Octavia a Fabia. Při tankování vyberte Octavii. V přehledu pak přepínejte mezi výdaji za Octavii a náklady celé rodiny.",
    exampleTitle: "Dvě auta v jedné rodině",
    questions: [
      ["Musím si instalovat aplikaci?", "Vehilo funguje v prohlížeči. Na mobilu si ho můžete přidat na plochu."],
      ["Jak začít s ojetým autem?", "Zapište aktuální stav tachometru a nejbližší termín STK. Starší servisní záznamy můžete doplnit z faktur."],
    ],
    highlights: ["evidence vozidel", "náklady na auto", "servisní historie", "dokumenty k vozidlu"],
  },
  {
    slug: "evidence-nakladu-na-auto",
    title: "Evidence nákladů na auto a cena za kilometr",
    description:
      "Vehilo eviduje náklady na auto, tankování, nabíjení, servis a běžné výdaje. Sledujte měsíční náklady i cenu za kilometr.",
    h1: "Evidence nákladů na auto s cenou za kilometr",
    intro:
      "Místo odhadů uvidíte skutečné provozní náklady auta podle záznamů, které průběžně ukládáte.",
    icon: BarChart3,
    sections: [
      {
        title: "Výdaje, servis a energie dohromady",
        body: "Aplikace počítá náklady z výdajů, servisních záznamů, tankování a nabíjení. Díky tomu nejsou servisní faktury oddělené od běžného provozu.",
      },
      {
        title: "Přehled po měsících a kategoriích",
        body: "Záznamy je možné sledovat podle období, kategorií a vozidla. Hodí se to pro rodinné auto, pracovní vůz i porovnání více vozidel.",
      },
      {
        title: "Dlouhodobý pohled na vlastnictví",
        body: "Vehilo umí pracovat i s pořizovací cenou a aktuální hodnotou vozidla, takže se provozní náklady dají oddělit od celkových nákladů vlastnictví.",
      },
    ],
    preview: "expenses",
    example: "Za měsíc jste ujeli 600 km. Palivo stálo 1 400 Kč a parkování 400 Kč. Součet 1 800 Kč vydělte 600 km. Jeden kilometr vás za tento měsíc stál 3 Kč.",
    exampleTitle: "Kolik stojí kilometr jízdy?",
    questions: [
      ["Kam zapsat technickou kontrolu?", "Do výdajů zadejte cenu a datum STK. V detailu výdaje si pak můžete přidat připomínku příští kontroly."],
      ["Mám účtenku za servis přidat i do výdajů?", "Stačí ji zapsat do servisu. Druhý zápis stejné částky by zvýšil celkové náklady dvakrát."],
    ],
    highlights: ["výdaje na auto", "cena za kilometr", "měsíční náklady", "tankování a nabíjení"],
  },
  {
    slug: "servisni-historie-vozidla",
    title: "Servisní historie vozidla a elektronická servisní knížka",
    description:
      "Veďte servisní historii vozidla ve Vehilo. Ukládejte servisní zásahy, poskytovatele, díly, faktury, záruky a poznámky.",
    h1: "Servisní historie vozidla s fakturami a poznámkami",
    intro:
      "Servisní záznamy dávají smysl jen tehdy, když jsou dohledatelné podle vozidla, data, nájezdu a příloh.",
    icon: Wrench,
    sections: [
      {
        title: "Servis podle typu vozidla",
        body: "Formuláře se přizpůsobují spalovacím autům, hybridům i elektromobilům, aby servisní typy odpovídaly konkrétnímu pohonu.",
      },
      {
        title: "Díly, práce, celková cena",
        body: "U servisního záznamu můžete evidovat cenu práce, cenu dílů, celkovou cenu, poskytovatele i seznam vyměněných dílů.",
      },
      {
        title: "Faktury a záruky",
        body: "K servisu lze přiložit fakturu nebo fotku a uložit záruku do data nebo kilometrů.",
      },
    ],
    preview: "service",
    example: "V servisu zvolte výměnu oleje a filtrů. Zapište stav tachometru, 2 000 Kč za díly a 1 200 Kč za práci. K záznamu přiložte fakturu a další termín nastavte podle servisního plánu auta.",
    exampleTitle: "Výměna oleje při 85 600 km",
    questions: [
      ["Zjistím historii cizího auta podle VIN nebo SPZ?", "Vehilo vede vaši vlastní servisní knížku. Historii předchozích majitelů z externích registrů nevyhledává."],
      ["Co si zapsat kvůli záruce?", "Kromě faktury uložte datum opravy, nájezd a konec záruky podle data nebo kilometrů uvedených v dokladu."],
    ],
    highlights: ["servis auta", "servisní knížka online", "faktury k servisu", "záruka do km"],
  },
  {
    slug: "pripominky-stk-servisu",
    title: "Hlídání STK a připomínky servisu",
    description:
      "Nastavte připomínky STK, servisu, pojištění a dokumentů podle data, kilometrů nebo kombinace obou hodnot.",
    h1: "Připomínky STK, servisu, pojištění a dokumentů",
    intro:
      "Vehilo hlídá důležité termíny a nájezdy tak, aby se servis ani platnost dokumentů neztratily v kalendáři.",
    icon: Bell,
    sections: [
      {
        title: "Datumové a kilometrové připomínky",
        body: "Připomínku můžete nastavit podle data, podle nájezdu nebo podle obou podmínek najednou.",
      },
      {
        title: "Odložení a opakování",
        body: "Když připomínku vyřešíte, lze ji označit jako hotovou a rovnou vytvořit další podle nastaveného intervalu.",
      },
      {
        title: "Dokumenty s platností",
        body: "Dokumenty s vyplněným datem platnosti vytvářejí navázanou připomínku automaticky.",
      },
    ],
    preview: "reminders",
    example: "Z protokolu opište datum platnosti. Pokud technická kontrola platí do 10. července, nastavte si upozornění 30 dní předem. Už 10. června tak budete mít čas objednat se na kontrolu.",
    exampleTitle: "Jak si pohlídat příští STK",
    questions: [
      ["Zjistí Vehilo termín STK podle značky?", "Datum zadáte podle dokladu. Vehilo ho automaticky nezískává z registru vozidel."],
      ["Jak dostanu upozornění na telefon?", "V připomínkách povolte oznámení a vyzkoušejte test. Na iPhonu otevřete Vehilo z ikony přidané na plochu."],
    ],
    highlights: ["připomínka STK", "připomínka servisu", "platnost dokumentů", "upozornění podle kilometrů"],
  },
  {
    slug: "evidence-tankovani-nabijeni",
    title: "Evidence tankování, nabíjení a spotřeby",
    description:
      "Evidujte tankování, nabíjení, LPG a CNG. Vehilo pomáhá sledovat spotřebu, cenu paliva a náklady na 100 km.",
    h1: "Evidence tankování a nabíjení pro spalovací auta i elektromobily",
    intro:
      "Vehilo podporuje benzín, naftu, hybridy, elektromobily, LPG i CNG, takže provozní záznamy odpovídají konkrétnímu autu.",
    icon: Fuel,
    sections: [
      {
        title: "Palivo, elektřina, LPG i CNG",
        body: "Záznamy rozlišují typ energie, množství, jednotku, cenu a stav plné nádrže nebo plného nabití.",
      },
      {
        title: "Spotřeba a náklady",
        body: "Při dostatku záznamů aplikace dopočítává spotřebu a cenu provozu mezi jednotlivými záznamy.",
      },
      {
        title: "Přílohy a poznámky",
        body: "K provozním záznamům lze doplnit místo, poskytovatele, poznámky a další souvislosti pro pozdější kontrolu.",
      },
    ],
    preview: "fuel-energy",
    example: "Při 85 000 km natankujete do plna. Po cestě doplníte 10 litrů a při 85 600 km dalších 29 litrů do plna. Za 600 km jste spotřebovali 39 litrů, tedy 6,5 l/100 km.",
    exampleTitle: "Spotřeba mezi dvěma plnými nádržemi",
    questions: [
      ["Počítá se i částečné tankování?", "Ano. Zapište ho bez označení plné nádrže. Litry se započítají mezi dvěma plnými tankováními."],
      ["Co zadat při nabíjení elektromobilu?", "Zvolte nabíjení, zapište energii v kWh, cenu a stav tachometru. Úplné nabití označte jen tehdy, když jste skutečně dobili do plna."],
    ],
    highlights: ["evidence tankování", "evidence nabíjení", "spotřeba paliva", "náklady na 100 km"],
  },
  {
    slug: "dokumenty-k-vozidlu",
    title: "Dokumenty k vozidlu a platnost pojištění",
    description:
      "Ukládejte dokumenty k vozidlu: pojištění, STK/MOT, emise, kupní smlouvy, dálniční známky a další doklady.",
    h1: "Dokumenty k vozidlu uložené bezpečně u konkrétního auta",
    intro:
      "Důležité doklady mají být dohledatelné podle vozidla, kategorie a platnosti. Vehilo je propojuje i s připomínkami.",
    icon: FileText,
    sections: [
      {
        title: "Soukromé soubory a metadata",
        body: "K dokumentu lze uložit název, kategorii, datum vystavení, datum platnosti, poznámky a přiložený PDF nebo obrázek.",
      },
      {
        title: "Platnost a stav",
        body: "Dokumenty se automaticky řadí podle toho, jestli jsou platné, brzy vyprší nebo už jsou prošlé.",
      },
      {
        title: "Připomínky podle data",
        body: "Po vyplnění data platnosti vznikne připomínka navázaná na daný dokument.",
      },
    ],
    preview: "documents",
    example: "Vyberte auto, pojmenujte dokument podle pojišťovny a přiložte smlouvu. Zadejte datum konce platnosti z dokladu a zkontrolujte související připomínku.",
    exampleTitle: "Nová smlouva o povinném ručení",
    questions: [
      ["Můžu evidovat doklad i bez souboru?", "Ano. Můžete začít názvem a údaji o platnosti. Soubor doplníte později."],
      ["Kam uložit fakturu za opravu?", "Přiložte ji přímo k servisnímu záznamu. Při hledání pak uvidíte vedle faktury i cenu práce a dílů."],
    ],
    highlights: ["dokumenty k autu", "pojištění vozidla", "STK dokumenty", "kupní smlouva"],
  },
];

export const seoPages = [...topicPages, ...featurePages];

export function findSeoPage(slug: string) {
  return seoPages.find((page) => page.slug === slug) ?? null;
}
