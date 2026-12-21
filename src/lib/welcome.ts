export function welcomeContent(name: string | null, language: string) {
  const sk = language === "sk";
  const subject = sk ? "Vitaj vo Vehile! Tvoja garáž je pripravená." : "Vítej ve Vehilu! Tvoje garáž je připravená.";
  const greeting = name?.trim() ? "Ahoj, " + name.trim().slice(0, 60) + "!" : "Ahoj!";
  const safe = greeting.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const intro = sk
    ? "Kedy bola posledná výmena oleja? A koľko ťa vlastne stojí kilometer jazdy? Začni tým, že pridáš svoje auto a stav tachometra. S každým tankovaním a servisom budeš mať o nákladoch lepší prehľad."
    : "Kdy byla poslední výměna oleje? A kolik tě vlastně stojí kilometr jízdy? Začni tím, že přidáš svoje auto a stav tachometru. S každým tankováním a servisem získáš lepší přehled o nákladech.";
  const action = sk ? "Pridať prvé vozidlo" : "Přidat první vozidlo";
  const tip = sk
    ? "Daj autu prezývku. Aj „Blesk“ sa ráta! Potom si nastav pripomienku na najbližšiu STK."
    : "Dej autu přezdívku. I „Blesk“ se počítá! Pak si nastav připomínku na příští STK.";
  const home = sk ? "Garáž na jedno ťuknutie" : "Garáž na jedno klepnutí";
  const ios = sk ? "Safari → Zdieľať → Pridať na plochu" : "Safari → Sdílet → Přidat na plochu";
  const android = sk ? "Chrome → ⋮ → Pridať na plochu" : "Chrome → ⋮ → Přidat na plochu";
  const bye = sk ? "Šťastnú cestu!" : "Šťastnou cestu!";
  const url = "https://www.vehilo.eu/vehicles/new";
  const assets = "https://www.vehilo.eu/mail";
  return {
    subject,
    text: [subject, greeting, intro, action + " – " + url, tip, home, "iPhone · " + ios, "Android · " + android, bye, "Vehilo · info@vehilo.eu"].join("\n\n"),
    html: `<!doctype html><html lang="${sk ? "sk" : "cs"}"><head>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>@media screen and (min-width:520px){.hero{height:250px!important}.headline{font-size:30px!important}}</style>
      </head><body style="margin:0;background:#060e14;padding:12px;font-family:Arial,sans-serif">
      <div style="display:none;max-height:0;overflow:hidden">${tip}</div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" bgcolor="#0e1b24" style="max-width:560px;margin:auto;border:1px solid #263c46;border-radius:20px;border-spacing:0;color:#f5fbff;font:16px/1.5 Arial,sans-serif">
        <tr><td class="hero" height="160" valign="middle" bgcolor="#071016" background="${assets}/garage.jpg" style="background-image:url('${assets}/garage.jpg');background-size:cover;background-position:left center;border-radius:19px 19px 0 0;padding-left:49%;padding-right:8px">
          <table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#ffffff" style="padding:8px 11px;border-radius:9px">
          <img width="96" src="${assets}/vehilo.png" alt="Vehilo" style="display:block;color:#112336;font-weight:bold"></td></tr></table>
          <h1 class="headline" style="margin:12px 0 0;font-size:21px;line-height:1.15;color:#ffffff">${sk ? "Tvoja garáž" : "Tvoje garáž"}<br><span style="color:#47e0c3">${sk ? "je pripravená." : "je připravená."}</span></h1>
        </td></tr>
        <tr><td style="padding:22px">
          <h2 style="margin:0;font-size:21px;word-break:break-word">${safe}</h2>
          <p style="color:#d5e0e6;margin:8px 0 18px">${intro}</p>
          <a style="display:block;background:#34d7bb;text-align:center;padding:14px 6px;border-radius:13px;color:#05221e;font-weight:bold;text-decoration:none" href="${url}">${action} &nbsp;→</a>
          <p style="margin:20px 0;padding-left:13px;border-left:3px solid #34d7bb;font-size:15px;color:#d5e0e6">${tip}</p>
          <div style="border-top:1px solid #29414b;padding-top:16px">
            <strong>${home}</strong>
            <p style="font-size:14px;color:#bdcfd8;margin:8px 0"><b>iPhone</b> · ${ios}</p>
            <p style="font-size:14px;color:#bdcfd8;margin:8px 0"><b>Android</b> · ${android}</p>
          </div>
          <p style="margin:20px 0 0;font-weight:bold">${bye}</p>
          <a style="font-size:14px;color:#47e0c3" href="mailto:info@vehilo.eu">info@vehilo.eu</a>
        </td></tr>
      </table></body></html>`,
  };
}
