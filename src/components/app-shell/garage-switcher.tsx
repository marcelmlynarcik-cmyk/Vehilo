"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function GarageSwitcher({
  vehicles,
  selected,
}: {
  vehicles: { id: string; name: string }[];
  selected: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Vozidlo v přehledu"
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
      <option value="">Všechna vozidla</option>
      {vehicles.map((v) => (
        <option key={v.id} value={v.id}>
          {v.name}
        </option>
      ))}
    </select>
  );
}
