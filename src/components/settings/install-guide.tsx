"use client";
import { useTranslator } from "@/lib/i18n/client";

import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PushNotificationsCard } from "./push-notifications-card";

type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const installKey = "vehilo.install.seen";
const pushKey = "vehilo.push.seen";
const memory = new Set<string>();

function seen(key: string) {
  try { return memory.has(key) || localStorage.getItem(key) === "1"; }
  catch { return memory.has(key); }
}

function remember(key: string) {
  memory.add(key);
  try { localStorage.setItem(key, "1"); }
  catch { /* Private browsing may allow session memory only. */ }
}

function markOffered() { remember(pushKey); }

export function InstallGuide({ settings = false }: { settings?: boolean }) {
  const t = useTranslator();
  const [step, setStep] = useState<"hidden" | "install" | "push">("hidden");
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop" | "installed">("desktop");
  const [invite, setInvite] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const installed = matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && navigator.standalone === true);
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(navigator.userAgent);
    const init = window.setTimeout(() => {
      setPlatform(installed ? "installed" : ios ? "ios" : android ? "android" : "desktop");
      if (settings) return;
      if (installed) {
        remember(installKey);
        if (!seen(pushKey)) setStep("push");
      } else if ((ios || android) && !seen(installKey) && !seen(pushKey)) {
        remember(installKey);
        setStep("install");
      }
    }, 0);

    const shouldOffer = android && !installed && !seen(installKey) && !seen(pushKey);
    function available(event: Event) {
      if (!settings && !shouldOffer) return;
      event.preventDefault();
      setInvite(event as InstallEvent);
    }
    function onInstalled() {
      remember(installKey);
      setInvite(null);
      setPlatform("installed");
      setStep(settings || seen(pushKey) ? "hidden" : "push");
    }
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      clearTimeout(init);
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [settings]);

  function finish() {
    remember(step === "push" ? pushKey : installKey);
    setStep("hidden");
  }

  function next() {
    remember(installKey);
    setStep(settings || seen(pushKey) ? "hidden" : "push");
  }

  async function install() {
    if (!invite) return;
    setInvite(null);
    try {
      await invite.prompt();
      if ((await invite.userChoice).outcome === "accepted") next();
    } catch { /* The manual steps remain available. */ }
  }

  if (step === "hidden") return settings ? (
    <Button type="button" variant="outline" onClick={() => setStep("install")}>
      <Smartphone /> {t("Průvodce instalací")}
    </Button>
  ) : null;

  if (step === "push") return (
    <PushNotificationsCard vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}
      onFinish={finish} onOffer={markOffered} />
  );

  const instructions = {
    ios: [t("V Safari otevřete nabídku Sdílet."), t("Zvolte Přidat na plochu a potvrďte Přidat."), t("Spusťte Vehilo z plochy. Tam si můžete zapnout připomínky.")],
    android: [t("V Chromu otevřete nabídku ⋮."), t("Zvolte Přidat na plochu nebo Nainstalovat aplikaci a potvrďte instalaci.")],
    desktop: [t("V Chromu nebo Edge použijte ikonu instalace v adresním řádku, pokud je dostupná.")],
    installed: [t("Vehilo už používáte jako aplikaci. Připomínky můžete spravovat níže.")],
  };
  return (
    <section className="space-y-3 rounded-3xl border border-teal-400/30 bg-card p-5" aria-label={t("Průvodce instalací")}>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Smartphone className="shrink-0 text-teal-300" />
        {settings ? t("Instalace Vehila") : t("Vítejte ve Vehilu")}
      </h2>
      {platform !== "installed" && <p>{t("Otevírejte garáž jedním klepnutím přímo z plochy.")}</p>}
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground marker:text-teal-300">
        {instructions[platform].map(line => <li key={line}>{line}</li>)}
      </ol>
      <div className="flex flex-wrap gap-2">
        {invite && <Button type="button" onClick={install}>{t("Nainstalovat Vehilo")}</Button>}
        {!settings && platform === "android" && <Button type="button" variant={invite ? "outline" : "default"} onClick={next}>{t("Pokračovat k připomínkám")}</Button>}
        <Button type="button" variant="ghost" onClick={finish}>{settings ? t("Zavřít") : t("Přeskočit")}</Button>
      </div>
    </section>
  );
}
