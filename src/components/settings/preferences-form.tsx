"use client";
import { useTranslator } from "@/lib/i18n/client";

import { createContext, useContext, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { updatePreferences } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";

const subscribe = () => () => {};

const SaveState = createContext({ pending: false, error: "", saved: false });

export function PreferencesForm({ children }: { children: ReactNode }) {
  const t = useTranslator();
  const [state, setState] = useState({ pending: false, error: "", saved: false });
  const busy = useRef(false);
  // Prevent a native POST before the submit handler is attached on slow devices.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const values = new FormData(event.currentTarget);
    busy.current = true;
    setState({ pending: true, error: "", saved: false });
    try {
      const result = await updatePreferences(values);
      setState({ pending: false, error: result.error, saved: !result.error });
    } catch {
      setState({ pending: false, saved: false, error: t("Nepodařilo se potvrdit uložení. Zkontrolujte připojení a zkuste to znovu.") });
    } finally {
      busy.current = false;
    }
  }

  return (
    <SaveState.Provider value={state}>
      <form method="post" className="contents" onSubmit={submit}
        onChange={() => { if (!busy.current && (state.saved || state.error)) setState({ pending: false, error: "", saved: false }); }}>
        <fieldset className="contents" disabled={!hydrated || state.pending}>{children}</fieldset>
      </form>
    </SaveState.Provider>
  );
}

export function PreferencesSubmit() {
  const t = useTranslator();
  const { pending, saved, error } = useContext(SaveState);
  return (
    <div className="space-y-2">
      <Button type="submit" disabled={pending}>{pending ? t("Ukládám…") : t("Uložit nastavení")}</Button>
      {saved && <p role="status" className="text-sm text-teal-300">{t("Nastavení bylo uloženo.")}</p>}
      {error && <p role="alert" className="text-sm text-amber-300">{t(error)} {t("Vyplněné údaje zůstaly ve formuláři.")}</p>}
    </div>
  );
}
