"use client";
import { useTranslator } from "@/lib/i18n/client";

import Image from "next/image";
import { useState } from "react";
import { Download, Wrench, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { bookPreview, type ServiceBook } from "@/lib/service-book";

export function ServiceBookView({ book }: { book: ServiceBook }) {
  const t = useTranslator();
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = bookPreview(book, !hidden, t.locale, t);

  async function download() {
    setBusy(true);
    setError("");
    try {
      const { downloadBook } = await import("@/lib/service-book-pdf");
      await downloadBook(preview, t);
    } catch {
      setError(t("PDF se nepodařilo vytvořit. Obnovte stránku a zkuste to znovu."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t("Servisní knížka")}</h1>
        <Button onClick={download} disabled={busy}><Download />{busy ? t("Připravuji PDF…") : t("Stáhnout PDF")}</Button>
      </div>
      <div className="rounded-2xl border bg-muted/40 p-4">
        <label className="flex items-center gap-3 font-medium">
          <Switch checked={hidden} onCheckedChange={setHidden} disabled={busy} /> {t("Skrýt ceny pro prodej")}
        </label>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("PDF obsahuje VIN, SPZ a popisy prací. Před sdílením zkontrolujte i částky uvedené v textu. Soukromé poznámky a přílohy se vynechají.")}
        </p>
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </div>
      <section className="overflow-hidden rounded-3xl border bg-card">
        <div className="flex flex-col gap-5 p-5 sm:flex-row-reverse sm:justify-between">
          {book.photo && <Image src={book.photo} unoptimized alt={book.name} width={480} height={320} className="h-40 w-full rounded-2xl object-cover sm:w-56" />}
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold">{book.name}</h2>
            <p className="mb-3 text-muted-foreground">{book.model}</p>
            <p>{t("SPZ")} · {book.plate || t("Neuvedeno")}</p>
            <p>VIN · {book.vin || t("Neuvedeno")}</p>
            <p>{t("Nájezd ·")} {preview.mileage}</p>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t bg-teal-500/10 px-5 py-4 font-medium">
          <span>{t("Počet záznamů ·")} {preview.history.length}</span>
          {preview.total && <span>{t("Servis celkem")} · {preview.total}</span>}
        </div>
      </section>
      <section>
        <h2 className="flex items-center gap-2 text-xl font-semibold"><Wrench size={19} /> {t("Historie servisu")}</h2>
        {!preview.history.length && <p className="mt-3 text-muted-foreground">{t("Zatím nebyl zaznamenán žádný servis.")}</p>}
        {preview.history.map(entry => (
          <article key={entry.id} className="mt-3 rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
              <span>{entry.when} · {entry.mileage}</span>
              {entry.price && <strong className="text-foreground">{entry.price}</strong>}
            </div>
            <h3 className="mt-2 font-semibold">{entry.title}</h3>
            <p className="mt-1 whitespace-pre-line text-sm leading-6 text-muted-foreground">{entry.details}</p>
          </article>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><CalendarClock size={19} /> Plánovaný servis a kontroly</h2>
        {!preview.upcoming.length && <p className="text-muted-foreground">{t("Žádné aktivní servisní připomínky.")}</p>}
        {preview.upcoming.map(item => (
          <div className="flex flex-wrap justify-between gap-2 border-b pb-3" key={item.id}>
            <span>{item.title}</span><strong>{item.when}</strong>
          </div>
        ))}
      </section>
    </div>
  );
}
