"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { CheckCircle2, ImagePlus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { categories, imageTypes, maxUpload } from "@/lib/feedback";
import { useTranslator } from "@/lib/i18n/client";
import { resizePhoto } from "@/lib/resize-photo";
import { submitFeedback } from "./actions";

const subscribe = () => () => {};

const errors = {
  login: "Přihlaste se znovu a opakujte odeslání.",
  invalid: "Vyberte typ a napište zprávu.",
  image: "Obrázek nelze zpracovat. Vyberte menší JPG, PNG nebo WebP.",
  limit: "Za hodinu můžete poslat pět zpráv. Zkuste to později.",
  failed: "Odeslání se nepodařilo potvrdit. Zprávu i přílohu jsme ponechali pro další pokus.",
};

export default function FeedbackPage() {
  const t = useTranslator();
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const id = useRef("");
  const input = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [busy, setBusy] = useState<"photo" | "send" | null>(null);
  const [error, setError] = useState<keyof typeof errors>();
  const [saved, setSaved] = useState(false);
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);

  function changed() {
    id.current = "";
    setError(undefined);
  }

  async function attach(file?: File) {
    if (!file) return;
    setBusy("photo");
    try {
      if (!imageTypes.includes(file.type) || file.size > 15_000_000) return setError("image");
      const prepared = await resizePhoto(file);
      if (prepared.size > maxUpload) return setError("image");
      setImage({ file: prepared, url: URL.createObjectURL(prepared) });
      changed();
    } catch {
      setError("image");
    } finally {
      setBusy(null);
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    id.current ||= crypto.randomUUID();
    data.set("id", id.current);
    if (image) data.set("image", image.file);
    setBusy("send");
    setError(undefined);
    try {
      const result = await submitFeedback(data);
      if (result !== "saved") return setError(result);
      setImage(undefined);
      setSaved(true);
      changed();
    } catch {
      setError("failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto max-w-xl space-y-5">
      <h1 className="text-3xl font-bold">{t("Zpětná vazba")}</h1>
      {saved ? (
        <div className="space-y-4 rounded-3xl border bg-card p-6">
          <CheckCircle2 className="size-9 text-teal-300" />
          <p role="status" className="text-lg font-semibold">{t("Děkujeme, zprávu jsme přijali.")}</p>
          <Button onClick={() => setSaved(false)}>{t("Napsat další zprávu")}</Button>
        </div>
      ) : (
        <form method="post" onSubmit={send} className="rounded-3xl border bg-card p-5">
          <fieldset disabled={!ready || !!busy} className="min-w-0 space-y-5">
            <label className="block space-y-2 font-semibold">
              <span>{t("Typ zprávy")}</span>
              <select name="category" onChange={changed} className="h-12 w-full rounded-xl border bg-background px-3">
                {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
              </select>
            </label>
            <label className="block space-y-2">
              <span className="font-semibold">{t("Vaše zpráva")}</span>
              <Textarea required name="message" maxLength={3000} onChange={changed} className="min-h-36 bg-background"
                placeholder={t("Co se stalo nebo co bychom mohli vylepšit?")} />
            </label>
            <div className="space-y-3">
              {image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image.url} alt={t("Náhled přílohy")} className="max-h-60 w-full rounded-xl bg-background object-contain" />
              )}
              <input ref={input} hidden type="file" accept={imageTypes.join(",")} onChange={event => {
                void attach(event.target.files?.[0]);
                event.target.value = "";
              }} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => input.current?.click()}>
                  <ImagePlus />{busy === "photo" ? t("Připravuji…") : image ? t("Vyměnit fotku") : t("Přidat obrázek")}
                </Button>
                {image && <Button type="button" variant="ghost" onClick={() => { changed(); setImage(undefined); }}>{t("Odstranit")}</Button>}
              </div>
              <p className="text-sm text-muted-foreground">{t("Volitelná fotka nebo snímek obrazovky. JPG, PNG nebo WebP do 15 MB.")}</p>
              <p className="text-sm text-muted-foreground">{t("Zprávu s přílohou uvidí správci Vehila. Skryjte prosím citlivé údaje.")}</p>
            </div>
            {error && <p role="alert" className="text-sm text-amber-300">{t(errors[error])}</p>}
            <Button type="submit" className="w-full"><Send />{busy === "send" ? t("Odesílám…") : t("Odeslat zprávu")}</Button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
