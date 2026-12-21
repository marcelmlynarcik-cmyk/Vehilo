"use client";

import { useActionState } from "react";
import { checkMail } from "./mail-action";
import { Button } from "@/components/ui/button";

const messages: Record<string, string> = {
  empty: "Za minulý měsíc nejsou záznamy ani blížící se termíny. Nic se neodeslalo.",
  verified: "Přihlášení k FORPSI proběhlo úspěšně. Žádný e-mail nebyl odeslán.",
  accepted: "FORPSI přijal zprávu. Zkontrolujte svou schránku i spam.",
  config: "Zkontrolujte nastavení SMTP ve Vercelu.",
  auth: "FORPSI odmítl přihlášení. Zkontrolujte údaje schránky.",
  failed: "Kontrola selhala. Zkontrolujte dostupnost serveru a nastavení SMTP.",
};

export function MailPanel() {
  const [status, action, pending] = useActionState(checkMail, "");
  return <form action={action} className="space-y-3 rounded-2xl border p-4 text-sm">
    <h2 className="text-lg font-bold">E-maily Vehilo</h2>
    <p>Vehilo · info@vehilo.eu · Test přijde na e-mail přihlášeného správce.</p>
    <div className="flex flex-wrap gap-2">
      <Button type="submit" name="mode" value="verify" disabled={pending} variant="outline">Ověřit připojení</Button>
      <Button type="submit" name="mode" value="test" disabled={pending}>Odeslat testovací e-mail</Button>
      <Button type="submit" name="mode" value="report" disabled={pending} variant="outline">Odeslat test měsíčního reportu</Button>
    </div>
    <p role="status">{pending ? "Čekám na FORPSI…" : messages[status]}</p>
  </form>;
}
