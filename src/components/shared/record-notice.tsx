"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

const messages = {
  saved: "Záznam byl uložen.",
  deleted: "Záznam byl odstraněn.",
  postponed: "Připomínka byla odložena.",
  completed: "Připomínka byla označena jako splněná.",
};

export function RecordNotice({ result }: { result: string }) {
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
      <CheckCircle2 className="size-5 text-emerald-500" aria-hidden="true" />
      {messages[action as keyof typeof messages]}
    </div>
  );
}
