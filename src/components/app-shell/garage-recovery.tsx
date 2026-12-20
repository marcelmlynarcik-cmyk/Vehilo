"use client";
import { useTranslator } from "@/lib/i18n/client";

import { RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";

const delays = [1000, 3000, 8000];

export function GarageRecovery({ dashboard = false, page = false }: { dashboard?: boolean; page?: boolean }) {
  const t = useTranslator();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [attempt, setAttempt] = useState(0);
  // These pages also handle failures on soft navigations that reuse the layout.
  const visible = dashboard || page || (pathname !== "/dashboard" && pathname !== "/settings");
  const automatic = visible && (dashboard || page);
  const retrying = pending || (automatic && attempt < delays.length);

  useEffect(() => {
    if (!visible || pending) return;
    const recover = () => {
      if (document.hidden) return;
      if (!navigator.onLine) {
        setAttempt(delays.length);
        return;
      }
      setAttempt(n => n + 1);
      startTransition(() => router.refresh());
    };
    const timer = automatic && attempt < delays.length ? window.setTimeout(recover, delays[attempt]) : undefined;
    window.addEventListener("online", recover);
    if (automatic) document.addEventListener("visibilitychange", recover);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", recover);
      document.removeEventListener("visibilitychange", recover);
    };
  }, [router, visible, automatic, attempt, pending]);

  if (!visible) return null;
  return (
    <section className="space-y-4 rounded-3xl border border-border bg-card p-5" aria-busy={retrying}>
      {dashboard && <h1 className="text-2xl font-bold">{t("Přehled garáže")}</h1>}
      <p role="status" className="text-sm text-muted-foreground">
        {retrying ? t("Obnovujeme spojení s garáží…") : t("Nepodařilo se načíst všechna data garáže. Zkontrolujte připojení a zkuste to znovu.")}
      </p>
      <Button disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw aria-hidden="true" className={retrying ? "animate-spin" : ""} />
        {pending ? t("Načítám…") : t("Načíst znovu")}
      </Button>
    </section>
  );
}
