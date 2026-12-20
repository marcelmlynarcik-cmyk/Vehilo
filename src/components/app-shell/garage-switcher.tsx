"use client";
import { useTranslator } from "@/lib/i18n/client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function GarageSwitcher({
  vehicles,
  selected,
}: {
  vehicles: { id: string; name: string }[];
  selected: string;
}) {
  const t = useTranslator();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={t("Vozidlo v přehledu")}
      aria-busy={pending}
      value={selected}
      className="h-12 w-full min-w-0 rounded-2xl border bg-background/90 px-3 text-base disabled:opacity-70 sm:w-64"
      disabled={pending}
      onChange={(event) => {
        const id = event.target.value;
        start(() =>
          router.replace(id ? "/dashboard?vehicle=" + encodeURIComponent(id) : "/dashboard", {
            scroll: false,
          }),
        );
      }}
    >
      <option value="">{t("Všechna vozidla")}</option>
      {vehicles.map((v) => (
        <option key={v.id} value={v.id}>
          {v.name}
        </option>
      ))}
    </select>
  );
}
