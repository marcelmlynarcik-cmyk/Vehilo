type Field = [label: string, example: string, positive?: boolean];
type Calculator = {
  slug: string;
  title: string;
  description: string;
  fields: Field[];
  unit: string;
  formula: string;
  tip: string;
  topic: string;
  compute: (values: number[]) => number;
};

const distance: Field = ["Ujetá vzdálenost (km)", "600", true];
export const calculators: Calculator[] = [
  {
    slug: "spotreba-paliva",
    title: "Kalkulačka spotřeby paliva",
    description: "Spočítejte si průměrnou spotřebu na 100 km podle ujeté vzdálenosti a množství dotankovaného paliva.",
    fields: [distance, ["Dotankované palivo (l)", "39"]],
    unit: "l/100 km",
    formula: "Počet litrů vydělte ujetými kilometry a vynásobte stem. Po 600 km a dotankování 39 litrů vychází spotřeba na 6,5 l/100 km.",
    tip: "Začněte s plnou nádrží a při dalším naplnění odečtěte stav tachometru z prvního tankování. Započítejte i všechny menší nákupy paliva mezi oběma tankováními.",
    topic: "evidence-tankovani-nabijeni",
    compute: ([km, litres]) => litres / km * 100,
  },
  {
    slug: "cena-za-kilometr",
    title: "Kalkulačka ceny za kilometr",
    description: "Zjistěte, kolik stojí jeden kilometr jízdy po započtení paliva, servisu a dalších výdajů za stejné období.",
    fields: [distance, ["Palivo nebo nabíjení (Kč)", "1400"], ["Ostatní výdaje (Kč)", "400"]],
    unit: "Kč/km",
    formula: "Sečtěte všechny výdaje za vybrané období a vydělte je počtem ujetých kilometrů. Při výdajích 1 800 Kč za 600 km stojí kilometr 3 Kč.",
    tip: "Pro dlouhodobý průměr použijte celý rok. Pokud počítáte jen měsíc, započítejte jednu dvanáctinu ročního pojistného.",
    topic: "evidence-nakladu-na-auto",
    compute: ([km, fuel, other]) => (fuel + other) / km,
  },
  {
    slug: "cena-cesty",
    title: "Kalkulačka ceny cesty autem",
    description: "Odhadněte cenu paliva na výlet nebo dojíždění a připočtěte parkování či mýtné.",
    fields: [["Celá trasa (km)", "300", true], ["Spotřeba (l/100 km)", "6,5"], ["Cena paliva (Kč/l)", "36"], ["Mýtné a parkování (Kč)", "0"]],
    unit: "Kč",
    formula: "Vzdálenost vynásobte spotřebou a cenou litru, vydělte stem a přičtěte poplatky. Na 300 km při spotřebě 6,5 l/100 km a ceně 36 Kč/l vyjde palivo na 702 Kč.",
    tip: "Jedete 150 km tam a stejnou cestou zpět? Zadejte 300 km. Výpočet nezahrnuje opotřebení auta ani pojištění.",
    topic: "evidence-tankovani-nabijeni",
    compute: ([km, rate, price, fees]) => km * rate * price / 100 + fees,
  },
  {
    slug: "naklady-na-vlastnictvi-auta",
    title: "Kalkulačka nákladů na vlastnictví auta",
    description: "Odhadněte průměrné měsíční náklady na auto včetně ztráty hodnoty, paliva, pojištění a servisu.",
    fields: [["Kupní cena (Kč)", "350000"], ["Odhad prodejní ceny (Kč)", "230000"], ["Doba vlastnictví (roky)", "4", true], ["Roční provoz včetně paliva (Kč)", "42000"]],
    unit: "Kč/měsíc",
    formula: "Rozdíl mezi kupní a prodejní cenou rozložte do měsíců vlastnictví a přidejte měsíční podíl provozu. Ztráta 120 000 Kč za čtyři roky a provoz za 42 000 Kč ročně znamenají 6 000 Kč měsíčně.",
    tip: "Do ročního provozu zahrňte i servis, pneumatiky, pojištění a případné úroky. Splátky jistiny vynechte, kupní cena už ve výpočtu je. Vyšší prodejní cena může vést k zápornému výsledku.",
    topic: "sprava-auta",
    compute: ([buy, sell, years, annual]) => ((buy - sell) / years + annual) / 12,
  },
];

export function calculate(tool: Calculator, inputs: string[]) {
  const values = tool.fields.map(([, , positive], i) => {
    const raw = inputs[i]?.trim() ?? "";
    const n = Number(raw.replace(",", "."));
    return /^\d{1,12}([.,]\d{1,4})?$/.test(raw) && (!positive || n > 0) ? n : NaN;
  });
  const invalid = values.findIndex(Number.isNaN);
  return { invalid, result: invalid < 0 ? tool.compute(values) : null };
}
