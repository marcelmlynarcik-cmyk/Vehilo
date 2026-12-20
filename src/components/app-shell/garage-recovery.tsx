"use client";

import { RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Button } from "@/components/ui/button";

export function GarageRecovery({ dashboard = false }: { dashboard?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Dashboard also handles failed client navigations where the layout is reused.
  const visible = dashboard || pathname !== "/dashboard";

  useEffect(() => {
    if (!visible) return;
    const recover = () => startTransition(() => router.refresh());
    window.addEventListener("online", recover);
    return () => window.removeEventListener("online", recover);
  }, [router, visible]);

  if (!visible) return null;
  return (
    <section className="space-y-4 rounded-3xl border border-border bg-card p-5" aria-busy={pending}>
      {dashboard && <h1 className="text-2xl font-bold">Přehled garáže</h1>}
      <p role="status" className="text-sm text-muted-foreground">
        {pending ? "Načítáme garáž…" : "Nepodařilo se načíst všechna data garáže. Zkontrolujte připojení a zkuste to znovu."}
      </p>
      <Button disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        <RefreshCw aria-hidden="true" className={pending ? "animate-spin" : ""} />
        {pending ? "Načítám…" : "Načíst znovu"}
      </Button>
    </section>
  );
}
