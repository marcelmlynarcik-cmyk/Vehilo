"use client";
import { useTranslator } from "@/lib/i18n/client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exportLabels, garageCsv, type ExportTable } from "@/lib/garage-csv";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

async function loadRows(table: ExportTable, userId: string) {
  const client = getSupabaseBrowserClient();
  const rows = [];
  const size = 500;
  for (let start = 0; ; start += size) {
    const { data, error } = await client.from(table).select("*").eq("user_id", userId)
      .order("created_at").order("id").range(start, start + size - 1);
    if (error) throw error;
    if (data.some(row => row.user_id !== userId)) throw new Error("Unexpected owner");
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export function GarageExport() {
  const t = useTranslator();
  const [table, setTable] = useState<ExportTable>("vehicles");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function download() {
    setBusy(true);
    setMessage("");
    try {
      const { data: { user } } = await getSupabaseBrowserClient().auth.getUser();
      if (!user) return setMessage(t("Přihlaste se znovu a opakujte export."));
      const vehicles = await loadRows("vehicles", user.id);
      const rows = table === "vehicles" ? vehicles : await loadRows(table, user.id);
      if (!rows.length) return setMessage(t("V této kategorii zatím nemáte žádné záznamy."));

      const file = new Blob([garageCsv(table, rows, vehicles, t)], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = `vehilo-${table}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      setMessage(`${t("CSV je připravené ke stažení. Počet záznamů:")} ${rows.length}.`);
    } catch {
      setMessage(t("Export se nezdařil. Zkontrolujte připojení a zkuste to znovu."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-[18px] border border-border bg-muted/35 p-4">
      <label htmlFor="export-table" className="font-semibold">{t("Export dat")}</label>
      <p className="text-sm text-muted-foreground">{t("Vyberte záznamy ze všech vozidel pro Excel. Fotografie a přílohy se nestahují.")}</p>
      <select id="export-table" className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
        value={table} disabled={busy} onChange={event => {
          setTable(event.target.value as ExportTable);
          setMessage("");
        }}>
        {Object.entries(exportLabels).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
      </select>
      <Button type="button" className="w-full" disabled={busy} onClick={download}>
        <Download aria-hidden="true" />{busy ? t("Připravuji…") : t("Stáhnout CSV")}
      </Button>
      <p role="status" className="text-sm empty:hidden">{message}</p>
    </div>
  );
}
