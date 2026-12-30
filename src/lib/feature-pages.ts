import { Car, ChartColumn, Mail, TrendingUp, Users } from "lucide-react";
import type { SeoPage } from "./seo-pages";

export const featurePages: SeoPage[] = [
  {
    slug: "rodinna-garaz", icon: Users, preview: "family",
    title: "Rodinná garáž a sdílení auta",
    h1: "Jedno auto, více řidičů a společná historie výdajů",
    description: "Pozvěte dalšího řidiče ke konkrétnímu autu. Sami rozhodnete, kdo smí prohlížet historii a kdo může zapisovat tankování a výdaje.",
    intro: "Když se u auta střídáte, nemusíte si večer přeposílat účtenky. Každý se přihlásí vlastním účtem Google a zapíše svůj nákup přímo ke sdílenému vozidlu.",
    highlights: ["Vlastní účty", "Dvě úrovně přístupu", "Jméno u záznamu"],
    sections: [
      { title: "Vyberte auto", body: "V Rodinné garáži zvolte své aktivní vozidlo a zadejte e-mail, kterým se druhý řidič přihlašuje přes Google." },
      { title: "Nastavte oprávnění", body: "Přístup pro čtení umožní sledovat historii. Řidič s právem zápisu může přidat výdaj, tankování nebo nabíjení." },
      { title: "Přijměte pozvánku", body: "Pozvaný otevře Rodinnou garáž pod správným účtem a pozvánku přijme. Majitel může přístup kdykoli odebrat." },
    ],
    exampleTitle: "Kdo naposledy tankoval?",
    example: "Jana zaplatí 1 260 Kč za benzín a Petr 90 Kč za parkování. V historii Octavie najdou oba záznamy se jmény řidičů. Janino druhé auto zůstane soukromé.",
    questions: [
      ["Co další řidič uvidí?", "Před přijetím vidí název auta a e-mail majitele. Po přijetí uvidí i tachometr a celou historii tankování a výdajů včetně popisů, cen a jmen řidičů."],
      ["Musím mít vlastní auto?", "Ne. Po přihlášení otevřete Rodinnou garáž a přijměte pozvánku i bez vlastního vozidla."],
      ["Co když e-mail nedorazí?", "Pozvánka čeká i v aplikaci. Majitel ji může poslat znovu. Původní sedmidenní platnost se tím neprodlouží."],
    ],
  },
  {
    slug: "sprava-vice-vozidel", icon: Car, preview: "fleet",
    title: "Správa více vozidel",
    h1: "Jak vést dvě nebo více aut v jedné garáži",
    description: "Přepínejte mezi auty a sledujte u každého zvlášť tachometr, výdaje i servisní termíny.",
    intro: "Rodinné kombi a malé auto do města mají jiný nájezd i servisní plán. Z jednoho účtu otevřete obě auta a podíváte se i na jejich společné náklady.",
    highlights: ["Výběr vozidla", "Samostatná historie", "Archiv"],
    sections: [
      { title: "Rozlište auta na první pohled", body: "Každému dejte vlastní název. U podobných vozů pomůže fotografie nebo registrační značka." },
      { title: "Vyberte správné vozidlo", body: "Při zápisu tankování, výdaje nebo servisu zkontrolujte vybrané auto. Jeho tachometr i historie zůstanou oddělené." },
      { title: "Změňte rozsah přehledu", body: "Na přehledu garáže zvolte jedno vozidlo pro kontrolu jeho provozu. Pro společný rozpočet se vraťte na všechna vozidla." },
    ],
    exampleTitle: "Dvě auta v jednom měsíci",
    example: "Za provoz Octavie zaplatíte 3 200 Kč a za Fabii 1 100 Kč. V přehledu celé garáže vidíte 4 300 Kč. Po výběru Fabie můžete projít pouze její záznamy.",
    questions: [
      ["Co s autem po prodeji?", "Přesuňte ho do archivu. Zachováte historii a sdílení s dalšími řidiči se pozastaví."],
      ["Mohu sdílet jen jedno auto?", "Ano. V Rodinné garáži se každá pozvánka vztahuje k vybranému vozidlu."],
    ],
  },
  {
    slug: "statistiky-auta", icon: ChartColumn, preview: "statistics",
    title: "Statistiky provozu auta",
    h1: "Kolik vás stojí den provozu a kilometr jízdy?",
    description: "Porovnejte náklady na palivo, servis a další výdaje v grafech. Zjistěte, které měsíce byly nejdražší.",
    intro: "Vysoká částka za jeden měsíc může mít jednoduché vysvětlení. Statistiky ukážou, kdy jste platili za opravu a jak se vedle ní vyvíjely běžné nákupy paliva.",
    highlights: ["Vývoj v čase", "Náklady na km", "Srovnání aut"],
    sections: [
      { title: "Rozložení nákladů", body: "Podívejte se, kolik z celkového provozu tvoří palivo, servis a ostatní výdaje. Opravu zapsanou v servisu už podruhé nepřidávejte do výdajů." },
      { title: "Vývoj po měsících", body: "Projděte graf měsíčních součtů. U výkyvu si v historii dohledáte třeba nákup pneumatik nebo roční pojistku." },
      { title: "Cena za kilometr", body: "Pro výpočet provozu na kilometr vyplňte stav tachometru při koupi a průběžně doplňujte aktuální nájezd." },
    ],
    exampleTitle: "Kdy je levnější auto s vyššími výdaji?",
    example: "Za 2 000 km dáte 6 000 Kč, tedy 3 Kč na kilometr. Druhé auto stojí jen 4 000 Kč, ale ujede 800 km. Každý kilometr tak vyjde na 5 Kč.",
    questions: [
      ["Je v provozních nákladech i nákup auta?", "Ne. Provoz zahrnuje palivo, servis a ostatní evidované výdaje. Náklady na vlastnictví mají vlastní přehled."],
      ["Proč chybí cena za kilometr?", "Zkontrolujte výchozí a současný stav tachometru i měnu záznamů. Bez spolehlivého rozdílu kilometrů nelze částku vypočítat."],
    ],
  },
  {
    slug: "predikce-nakladu", icon: TrendingUp, preview: "predictions",
    title: "Predikce nájezdu a spotřeby",
    h1: "Odhadněte nájezd a výdaje za palivo na dalších 30 dní",
    description: "Zjistěte, kolik kilometrů nejspíš ujedete a kolik paliva nebo energie budete potřebovat podle vlastní historie.",
    intro: "Vehilo využívá záznamy tachometru a doplnění paliva nebo energie. S novými údaji odhad přepočítá pro každé aktivní vozidlo.",
    highlights: ["Odhad na 30 dní", "Palivo a nabíjení", "Servisní termíny"],
    sections: [
      { title: "Začněte tachometrem", body: "Zapisujte kilometry s datem. Čtení z různých dnů pomohou určit, kolik kilometrů obvykle ujedete." },
      { title: "Označte plnou nádrž", body: "Dvě plná tankování s různým nájezdem vytvoří první měřitelný úsek. Zapište i menší tankování mezi nimi." },
      { title: "Hlídejte servis", body: "Při známém tempu jízdy lze odhadnout, kdy dosáhnete kilometrového limitu připomínky. Termín ověřte v servisním plánu výrobce." },
    ],
    exampleTitle: "Rozpočet na dojíždění",
    example: "Při 40 km denně ujedete za 30 dní asi 1 200 km. Se spotřebou 6,5 l/100 km potřebujete přibližně 78 litrů. Při ceně 36 Kč za litr to vychází na 2 808 Kč.",
    questions: [
      ["Proč ještě nevidím odhad?", "Chybět může historie nájezdu, dvě plná doplnění nebo cena paliva. Zkontrolujte i případný pokles stavu tachometru."],
      ["Počítá Vehilo s plánovanou dovolenou?", "Vychází z dosavadního provozu. Jednorázovou delší trasu si před cestou spočítejte v kalkulačce ceny cesty."],
    ],
  },
  {
    slug: "mesicni-prehled-auta", icon: Mail, preview: "monthly",
    title: "Měsíční přehled auta",
    h1: "Jak se změnily výdaje za auto oproti minulému měsíci?",
    description: "Porovnejte dva měsíce vedle sebe a zapněte si přehled e-mailem, pokud ho chcete dostávat i mimo aplikaci.",
    intro: "Ve Statistikách najdete uzavřené měsíce pro jednotlivá aktivní vozidla. Uvidíte, kolik jste zaplatili za palivo, servis a další výdaje.",
    highlights: ["Uzavřené měsíce", "Rozdíl výdajů", "Volitelný e-mail"],
    sections: [
      { title: "Vyberte měsíc", body: "Šipkami v měsíčním přehledu se vraťte k dřívějším obdobím. Začněte třeba měsícem, kdy jste jeli na dovolenou." },
      { title: "Rozbalte částky", body: "U vybraného auta otevřete měsíční součet a projděte jeho složení. Větší rozdíl může způsobit jediná návštěva servisu." },
      { title: "Zapněte e-mail", body: "V nastavení účtu povolte měsíční e-mail a změnu uložte. Souhrn za předchozí měsíc pak najdete i ve své schránce." },
    ],
    exampleTitle: "Proč byl listopad dražší?",
    example: "V říjnu jste utratili 2 800 Kč. V listopadu vyšlo palivo na 2 600 Kč a přezutí na 900 Kč. Celkem je to 3 500 Kč, tedy o 700 Kč více než v říjnu.",
    questions: [
      ["Musím si zapnout zasílání e-mailů?", "Ne. Přehled v aplikaci funguje i při vypnutém zasílání."],
      ["Proč nájezd neodpovídá celému měsíci?", "Vehilo počítá rozdíl mezi prvním a posledním zapsaným stavem tachometru v měsíci. Jízdy mimo tento interval v rozdílu nejsou."],
    ],
  },
];
