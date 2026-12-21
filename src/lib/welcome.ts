export function welcomeContent(name: string | null, language: string) {
  const sk = language === "sk";
  const title = sk ? "Vitaj vo Vehile!" : "Vítej ve Vehilu!";
  const greeting = name?.trim() ? "Ahoj, " + name.trim().slice(0, 60) + "!" : "Ahoj!";
  const intro = sk
    ? "Tvoja garáž je pripravená. Začni pridaním vozidla a zadaj stav tachometra. Po prvých tankovaniach uvidíš, koľko ťa stoja jazdy."
    : "Tvoje garáž je připravená. Začni přidáním vozidla a zadej stav tachometru. Po prvních tankováních uvidíš, kolik tě stojí jízdy.";
  const action = sk ? "Pridať prvé vozidlo" : "Přidat první vozidlo";
  const tip = sk ? "V pripomienkach si nastav termín STK alebo výmeny oleja." : "V připomínkách si nastav termín STK nebo výměny oleje.";
  const install = sk
    ? "Na iPhone otvor Vehilo v Safari a vyber Zdieľať → Pridať na plochu. V Androide otvor menu Chrome → Pridať na plochu."
    : "Na iPhonu otevři Vehilo v Safari a vyber Sdílet → Přidat na plochu. Na Androidu otevři nabídku Chromu → Přidat na plochu.";
  const url = "https://www.vehilo.eu/vehicles/new";
  const safe = greeting.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return {
    subject: title,
    text: [title, greeting, intro, action + " – " + url, tip, install, "Vehilo · info@vehilo.eu"].join("\n\n"),
    html: `<!doctype html><html lang="${sk ? "sk" : "cs"}"><body style="margin:0;background:#061016;padding:18px;font:16px/1.55 Arial,sans-serif;color:#eef6fa">
      <div style="max-width:520px;margin:auto;padding:26px;background:#101e27;border:1px solid #28434a;border-radius:20px">
        <b style="color:#37dfbf;font-size:24px">Vehilo</b>
        <h1 style="font-size:28px">${title}</h1><p>${safe}</p><p>${intro}</p>
        <a style="display:inline-block;background:#30d3b6;padding:13px 20px;border-radius:12px;color:#05221e;font-weight:bold;text-decoration:none" href="${url}">${action} →</a>
        <p>${tip}</p><p style="border-top:1px solid #35505b;padding-top:18px;color:#c0d2df">${install}</p>
        <a style="color:#37dfbf" href="mailto:info@vehilo.eu">info@vehilo.eu</a>
      </div></body></html>`,
  };
}
