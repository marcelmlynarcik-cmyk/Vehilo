"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshPanel({ initial, messages, enabled }: {
  initial?: string;
  messages: Map<string, string>;
  enabled: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [updating, startTransition] = useTransition();
  const busy = loading || updating;
  const success = status === "ok" || status === "removed";

  async function update() {
    if (busy) return;
    setLoading(true);
    const body = new FormData();
    body.set("action", "refresh");
    try {
      const response = await fetch("/api/admin/google/callback", {
        method: "POST", body, headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(90000),
      });
      if (!response.ok) {
        setStatus(response.status === 403 ? "access" : "network");
        return;
      }
      const result = await response.json();
      setStatus(messages.has(result.status) ? result.status : "failed");
      if (result.status === "ok") startTransition(() => router.refresh());
    } catch {
      setStatus("network");
    } finally {
      setLoading(false);
    }
  }

  return <div className="space-y-2">
    {enabled && <Button type="button" className="min-h-11 w-full sm:w-auto" disabled={busy} onClick={update}>
      <RefreshCw aria-hidden className={busy ? "motion-safe:animate-spin" : ""} />
      {busy ? "Aktualizuji…" : "Aktualizovat"}
    </Button>}
    <p role="status" aria-live="polite" className={busy ? "text-muted-foreground" : success ? "text-teal-300" : "text-amber-300"}>
      {loading ? "Načítám statistiky a kontroluji indexaci stránek u Googlu. Může to chvíli trvat." :
        updating ? "Načítám nový přehled…" : status && messages.get(status)}
    </p>
  </div>;
}
