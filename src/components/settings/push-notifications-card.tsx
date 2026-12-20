"use client";
import { useTranslator } from "@/lib/i18n/client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePushState, type PushState } from "@/components/use-push-state";

export function PushNotificationsCard({ vapidPublicKey, onFinish, onOffer }: {
  vapidPublicKey: string;
  onFinish?: () => void;
  onOffer?: () => void;
}) {
  const t = useTranslator();
  const [state, setState] = usePushState(vapidPublicKey);
  const [message, setMessage] = useState("");
  const [testing, setTesting] = useState(false);

  const [enabling, setEnabling] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (state === "unsubscribed") onOffer?.();
  }, [state, onOffer]);

  async function subscribe() {
    setStarted(true);
    setEnabling(true);
    setMessage("");

    try {
      const permission = await Notification.requestPermission();

      if (permission === "denied") {
        setState("denied");
        return;
      }

      if (permission !== "granted") {
        setMessage(t("Oznámení zůstala vypnutá. Můžete je zapnout později v nastavení."));
        return;
      }

      const registration = await getServiceWorkerRegistration();
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const response = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (!response.ok) {
        throw new Error(await readError(response));
      }

      setState("subscribed");
      setMessage(t("Zařízení je připravené pro push připomínky."));
    } catch (error) {
      setState("unsubscribed");
      setMessage(error instanceof Error ? error.message : t("Push notifikace se nepodařilo zapnout."));
    } finally {
      setEnabling(false);
    }
  }

  async function unsubscribe() {
    setMessage("");

    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();

      if (!subscription) {
        setState("unsubscribed");
        return;
      }

      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();

      const response = await fetch("/api/push/subscriptions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });

      if (!response.ok) {
        throw new Error(await readError(response));
      }

      setState("unsubscribed");
      setMessage(t("Push připomínky jsou na tomto zařízení vypnuté."));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("Push notifikace se nepodařilo vypnout."));
    }
  }

  async function sendTestNotification() {
    setMessage("");
    setTesting(true);

    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();

      if (!subscription) {
        setState("unsubscribed");
        setMessage(t("Nejdřív zapněte push připomínky na tomto zařízení."));
        return;
      }

      const response = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });

      if (response.status === 404 || response.status === 410) {
        setState("unsubscribed");
        setMessage(t("Odběr už není aktivní. Zapněte oznámení znovu."));
        return;
      }
      if (!response.ok) {
        throw new Error(await readError(response));
      }

      setMessage(t("Testovací připomínka byla odeslána na toto zařízení."));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("Testovací push notifikaci se nepodařilo odeslat."));
    } finally {
      setTesting(false);
    }
  }

  if (onFinish) {
    if (!started && state !== "unsubscribed") return null;
    return (
      <section className="space-y-3 rounded-3xl border border-teal-400/30 bg-card p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Bell className="shrink-0 text-teal-300" />
          {state === "subscribed" ? t("Připomínky jsou zapnuté") : state === "denied" ? t("Oznámení jsou blokována") : t("Chcete dostávat připomínky?")}
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          {state === "unsubscribed" ? t("Upozorníme vás na blížící se STK, servis a konec platnosti dokladů. Volbu můžete změnit v nastavení.") : t(pushInstructions(state))}
        </p>
        <p role="status" className="text-sm empty:hidden">{t(message)}</p>
        <div className="flex flex-wrap gap-2">
          {state === "unsubscribed" && <Button type="button" disabled={enabling} onClick={subscribe}>{enabling ? t("Zapínám…") : t("Zapnout připomínky")}</Button>}
          {state === "subscribed" && <Button type="button" disabled={testing} onClick={sendTestNotification}>{t("Test notifikací")}</Button>}
          <Button type="button" variant="ghost" disabled={enabling || testing} onClick={onFinish}>{state === "unsubscribed" ? t("Později") : "Hotovo"}</Button>
        </div>
      </section>
    );
  }

  return (
    <div className="rounded-[18px] border border-border bg-muted/35 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-semibold text-white">{t("Push připomínky")}</div>
            <Badge variant={state === "subscribed" ? "secondary" : "outline"}>{t(formatState(state))}</Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {t("Zařízení dostane upozornění, když se servisní, STK/MOT nebo dokumentová připomínka blíží nebo je po termínu.")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{t(pushInstructions(state))}</p>
          <p role="status" className="mt-2 text-sm empty:hidden">{t(message)}</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={sendTestNotification} disabled={state !== "subscribed" || testing}>
            <BellRing className="mr-2 size-4" aria-hidden="true" />
            {testing ? t("Odesílám…") : t("Test notifikací")}
          </Button>
          {state === "subscribed" ? (
            <Button type="button" variant="outline" size="sm" onClick={unsubscribe} disabled={testing}>
              <BellOff className="mr-2 size-4" aria-hidden="true" />
              {t("Vypnout")}
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={subscribe} disabled={enabling || state === "checking" || state === "unsupported" || state === "missing-key" || state === "denied"}>
              <Bell className="mr-2 size-4" aria-hidden="true" />
              {t("Zapnout")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function pushInstructions(state: PushState) {
  if (state === "checking") return "Ověřuji podporu oznámení…";
  if (state === "missing-key") return "Push připomínky zatím nejsou na serveru nastavené.";
  if (state === "subscribed") return "Tlačítkem Test notifikací odešlete zkušební upozornění na toto zařízení.";

  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true);

  if (ios && !standalone) {
    return "Na iPhonu nebo iPadu s iOS či iPadOS 16.4 a novějším otevřete Vehilo v Safari. Zvolte Sdílet → Přidat na plochu. Spusťte Vehilo z plochy, v nastavení klepněte na Zapnout a povolte oznámení.";
  }
  if (state === "denied") {
    if (ios) return "V zařízení otevřete Nastavení → Oznámení → Vehilo a povolte oznámení. Poté znovu otevřete aplikaci.";
    if (android) return "V Chromu povolte oznámení pro Vehilo v nastavení webu. Zkontrolujte také oprávnění Chromu v nastavení Androidu a obnovte stránku.";
    return "V nastavení webu v prohlížeči povolte oznámení pro Vehilo a obnovte stránku.";
  }
  if (state === "unsupported") {
    return android ? "Otevřete Vehilo v aktuální verzi Chromu pro Android." :
      "Tento prohlížeč push oznámení nepodporuje. Zkuste aktualizovat systém a prohlížeč.";
  }
  if (ios) return "Klepněte na Zapnout a povolte oznámení pro Vehilo.";
  if (android) return "Na Androidu klepněte na Zapnout a povolte oznámení. V Chromu je instalace volitelná přes nabídku ⋮ → Nainstalovat aplikaci.";
  return "Klikněte na Zapnout a v prohlížeči povolte oznámení pro Vehilo. Instalace není nutná.";
}

async function getServiceWorkerRegistration() {
  await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
  return navigator.serviceWorker.ready;
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);

  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }

  return output;
}

async function readError(response: Response) {
  try {
    const body = await response.json();
    return typeof body.error === "string" ? body.error : "Push požadavek selhal.";
  } catch {
    return "Push požadavek selhal.";
  }
}

function formatState(state: PushState) {
  const labels: Record<PushState, string> = {
    checking: "Kontroluji",
    unsupported: "Nepodporováno",
    "missing-key": "Nenastaveno",
    denied: "Blokováno",
    subscribed: "Zapnuto",
    unsubscribed: "Vypnuto",
  };

  return labels[state];
}
