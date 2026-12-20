import type { translator } from "./i18n/messages";
import pdfMake from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type { BookPreview } from "./service-book";

pdfMake.addVirtualFileSystem(fonts);

async function picture(src: string, width: number, height: number) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  const scale = src === "/logo/Logo.png" ? width / image.naturalWidth : Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return canvas.toDataURL("image/jpeg", 0.9);
}

export async function downloadBook(book: BookPreview, t: ReturnType<typeof translator>) {
  const [logo, photo] = await Promise.all([
    picture("/logo/Logo.png", 360, 120),
    book.photo ? picture(book.photo, 720, 480).catch(() => null) : null,
  ]);
  const teal = "#08796e";
  const muted = "#4b6470";
  const today = new Date().toLocaleDateString(t.locale, { timeZone: "Europe/Prague" });
  const heading = (text: string): Content => ({
    text, color: teal, bold: true, fontSize: 14, margin: [0, 18, 0, 9],
  });
  const doc: TDocumentDefinitions = {
    info: { title: t("Servisní knížka") + " · Vehilo" },
    pageSize: "A4",
    pageMargins: [40, 62, 40, 52],
    defaultStyle: { fontSize: 10, color: "#102b36", lineHeight: 1.18 },
    header: {
      margin: [40, 18, 40, 0],
      columns: [
        { image: logo, width: 100 },
        { text: t("Servisní knížka").toUpperCase(), alignment: "right", color: teal, characterSpacing: 2, margin: [0, 9, 0, 0] },
      ],
    },
    footer: (page, pages) => ({
      margin: [40, 16, 40, 0], color: muted, fontSize: 9,
      columns: [
        { text: `www.vehilo.eu   ·   ${t.locale === "sk-SK" ? "Záznamy používateľa" : "Záznamy uživatele"}   ·   ${today}` },
        { text: `${page} / ${pages}`, alignment: "right" },
      ],
    }),
    content: [
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 2, lineColor: teal }] },
      {
        margin: [0, 15, 0, 10],
        columns: [
          { width: "*", stack: [
            { text: book.name, fontSize: 22, bold: true },
            { text: book.model, color: muted, margin: [0, 1, 0, 10] },
            { text: `${t("SPZ")}   ${book.plate || t("Neuvedeno")}     ·     ${t("Nájezd")}   ${book.mileage}` },
            { text: `VIN   ${book.vin || t("Neuvedeno")}`, margin: [0, 4, 0, 0] },
          ] },
          ...(photo ? [{ image: photo, width: 156 }] : []),
        ],
      },
      { text: `${t.locale === "sk-SK" ? "Počet záznamov" : "Počet záznamů"}: ${book.history.length}${book.total ? "     •     " + t("Servis celkem") + ": " + book.total : ""}`, bold: true, color: teal },
      heading(t("Historie servisu")),
      ...book.history.map((entry): Content => ({
        margin: [0, 0, 0, 12],
        table: {
          // Allow exceptionally long descriptions to flow onto the next page.
          dontBreakRows: entry.details.length + entry.title.length < 900 && entry.details.split("\n").length < 20,
          widths: [108, "*"], body: [[
          { stack: [{ text: entry.when, bold: true }, { text: entry.mileage, color: muted }], fillColor: "#eaf5f3", margin: [5, 5] },
          { stack: [
            { text: entry.title, bold: true },
            { text: entry.details, color: muted, margin: [0, 3, 0, 0] },
            ...(entry.price ? [{ text: entry.price, bold: true, color: teal }] : []),
          ], margin: [7, 5] },
        ]] },
        layout: "noBorders",
      })),
      ...(!book.history.length ? [t("Zatím nebyl zaznamenán žádný servis.")] : []),
      heading("Plánovaný servis a kontroly"),
      ...book.upcoming.map((item): Content => ({
        columns: [{ text: item.title, width: "*" }, { text: item.when, alignment: "right", width: 210 }],
        margin: [0, 0, 0, 6],
      })),
      ...(!book.upcoming.length ? [t("Žádné aktivní servisní připomínky.")] : []),
    ],
  };
  await pdfMake.createPdf(doc).download("Vehilo-servisni-knizka.pdf");
}
