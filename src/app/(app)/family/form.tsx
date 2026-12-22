"use client";
import { createContext, useContext, useId, useState, useActionState, type ReactNode } from "react";
import { useTranslator } from "@/lib/i18n/client";
import { Button } from "@/components/ui/button";
import { changeShare } from "./actions";

const labels: Record<string, string[]> = {
  saved: ["Záznam uložen.", "Záznam uložený."],
  accepted: ["Pozvánka přijata.", "Pozvánka prijatá."],
  removed: ["Přístup ukončen.", "Prístup ukončený."],
  changed: ["Oprávnění změněno.", "Oprávnenie zmenené."],
  invited: ["Pozvánka odeslána.", "Pozvánka odoslaná."],
  duplicate: [
    "Tato adresa už má pozvánku nebo přístup.",
    "Táto adresa už má pozvánku alebo prístup.",
  ],
  invalid: ["Zkontroluj zadané údaje.", "Skontroluj zadané údaje."],
  limit: ["Nejvýše 10 pozvánek za den.", "Najviac 10 pozvánok za deň."],
  denied: [
    "Přístup není platný. Obnov stránku.",
    "Prístup nie je platný. Obnov stránku.",
  ],
  unsent: [
    "Pozvánka je v aplikaci, ale e-mail se nepodařilo odeslat. U pozvánky zvol Poslat znovu.",
    "Pozvánka je v aplikácii, ale e-mail sa nepodarilo odoslať. Pri pozvánke zvoľ Poslať znova.",
  ],
  failed: [
    "Akci nelze potvrdit. Obnov stránku.",
    "Akciu sa nepodarilo potvrdiť. Obnov stránku.",
  ],
};
const ActiveForm = createContext<{ id: string; select: (id: string) => void } | null>(null);

export function OwnerForms({ children }: { children: ReactNode }) {
  const [id, select] = useState("");
  return <ActiveForm.Provider value={{ id, select }}>{children}</ActiveForm.Provider>;
}

export function FamilyForm({
  op,
  item,
  label,
  children,
}: {
  op: string;
  item: string;
  label: string;
  children?: ReactNode;
}) {
  const active = useContext(ActiveForm);
  const id = useId();
  const [status, submit, pending] = useActionState(changeShare, "");
  const sk = useTranslator().locale === "sk-SK";
  return (
    <form action={submit} onSubmit={() => active?.select(id)} className="grid min-w-0 gap-3">
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="item" value={item} />
      <input type="hidden" name="lang" value={sk ? "sk" : "cs"} />
      {children}
      <Button
        className="w-full"
        type="submit"
        disabled={pending}
        variant={op === "remove" || op === "mode" ? "outline" : "default"}
      >
        {pending ? "…" : label}
      </Button>
      {status && !pending && (!active || active.id === id) && (
        <p role="status">{(labels[status] ?? labels.failed)[sk ? 1 : 0]}</p>
      )}
    </form>
  );
}
