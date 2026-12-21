"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteAccount } from "@/app/(app)/settings/delete-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DeleteAccount({ sk }: { sk: boolean }) {
  const [open, setOpen] = useState(false);
  return <div className="border-t pt-4">
    {open ? <Confirmation sk={sk} cancel={() => setOpen(false)} /> :
      <Button type="button" variant="outline" className="border-red-400/40 text-red-300" onClick={() => setOpen(true)}>
        <Trash2 aria-hidden="true" />{sk ? "Vymazať účet" : "Smazat účet"}
      </Button>}
  </div>;
}

function Confirmation({ sk, cancel }: { sk: boolean; cancel: () => void }) {
  const [status, submit, pending] = useActionState(deleteAccount, "");
  return <form action={submit} className="space-y-4 rounded-2xl border border-red-400/40 bg-red-500/5 p-4 text-sm">
    <h3 className="text-base font-bold text-red-200">{sk ? "Natrvalo vymazať účet Vehilo?" : "Trvale smazat účet Vehilo?"}</h3>
    <p>{sk
      ? "Prídeš o všetky vozidlá, záznamy, pripomienky, fotky a prílohy. Tento krok sa nedá vrátiť. Tvoj účet Google zostane zachovaný."
      : "Přijdeš o všechna vozidla, záznamy, připomínky, fotky a přílohy. Tento krok nelze vrátit. Tvůj účet Google zůstane zachován."}</p>
    <p><a className="text-teal-300 underline" href="#export">{sk ? "Exportovať údaje" : "Exportovat data"}</a>
      {sk ? " · Prílohy si stiahni samostatne." : " · Přílohy si stáhni samostatně."}</p>
    <input type="hidden" name="language" value={sk ? "sk" : "cs"} />
    <label className="block">{sk ? "Na potvrdenie napíš e-mail, ktorým sa prihlasuješ." : "Pro potvrzení napiš e-mail, kterým se přihlašuješ."}
      <Input name="confirmation" type="email" autoComplete="off" required readOnly={pending} className="mt-2" />
    </label>
    {status && <p role="alert" className="text-red-200">{status === "mismatch"
      ? (sk ? "E-mail sa nezhoduje s účtom." : "E-mail neodpovídá účtu.")
      : status === "session" ? (sk ? "Prihlás sa znova." : "Přihlas se znovu.")
      : (sk ? "Vymazanie sa nepodarilo potvrdiť. Obnov stránku." : "Smazání se nepodařilo potvrdit. Obnov stránku.")}</p>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" type="button" disabled={pending} onClick={cancel}>{sk ? "Zrušiť" : "Zrušit"}</Button>
      <Button type="submit" name="intent" value="delete" disabled={pending} className="bg-red-700 bg-none text-white hover:bg-red-800">
        {pending ? (sk ? "Mažem…" : "Mažu…") : (sk ? "Natrvalo vymazať účet" : "Trvale smazat účet")}
      </Button>
    </div>
  </form>;
}
