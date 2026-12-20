"use client";
import { useTranslator } from "@/lib/i18n/client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";

const messages = {
  duplicate: "Připomínka se stejným názvem a termínem už u tohoto vozidla existuje. Změny nebyly uloženy.",
  preferences: "Nastavení bylo uloženo.",
  changed: "Připomínku nelze potvrdit. Zkontrolujte aktuální záznamy.",
  failed: "Další připomínku se nepodařilo uložit. Zkontrolujte původní termín.",
  renewed: "Připomínka splněna a další termín uložen.",
  saved: "Záznam byl uložen.",
  deleted: "Záznam byl odstraněn.",
  postponed: "Připomínka byla odložena.",
  completed: "Připomínka byla označena jako splněná.",
};

export function RecordNotice({ result }: { result: string }) {
  const t = useTranslator();
  const [visible, setVisible] = useState(true);
  const action = result.split("-")[0];

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("result") === result) {
      url.searchParams.delete("result");
      window.history.replaceState(null, "", url);
    }
    const timer = window.setTimeout(() => setVisible(false), 4000);
    return () => window.clearTimeout(timer);
  }, [result]);

  if (!visible || !Object.hasOwn(messages, action)) return null;

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[100] mx-auto flex w-fit items-center gap-2 rounded-xl border bg-background px-4 py-3 text-sm font-medium shadow-lg">
      {action === "duplicate" || action === "failed" || action === "changed" ? <AlertTriangle className="size-5 text-amber-400" /> : <CheckCircle2 className="size-5 text-emerald-500" aria-hidden="true" />}
      {t(messages[action as keyof typeof messages])}
    </div>
  );
}
