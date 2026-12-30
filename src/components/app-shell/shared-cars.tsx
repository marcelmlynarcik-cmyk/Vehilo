import Link from "next/link";
import { Users } from "lucide-react";
import type { Share } from "@/lib/data/family";

export function SharedCars({ shares, sk }: { shares: Share[] | null; sk: boolean }) {
  const incoming = shares?.filter(s => !s.owner) ?? [];
  return (
    <section className="space-y-2" aria-label="Rodinná garáž">
      <Link href="/family" className="inline-flex min-h-11 items-center gap-2 font-semibold text-teal-300">
        <Users className="size-5" aria-hidden="true" /> Rodinná garáž →
      </Link>
      {shares === null && <p role="alert">{sk ? "Zdieľané vozidlá sa nepodarilo načítať." : "Sdílená vozidla se nepodařilo načíst."}</p>}
      {incoming.map(s => (
        <Link key={s.id} prefetch={false} href={"/family?car=" + s.vehicle}
          className="flex items-center justify-between gap-3 rounded-2xl border border-teal-300/25 bg-teal-300/5 p-4 hover:bg-teal-300/10">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-sm font-semibold text-teal-300">
              {!s.accepted ? "Nová pozvánka" :
                !s.active ? (sk ? "Zdieľanie pozastavené" : "Sdílení pozastaveno") :
                s.mode === "drive" ? (sk ? "Zdieľané · Môžete pridávať" : "Sdílené · Můžete přidávat") :
                (sk ? "Zdieľané · Iba čítanie" : "Sdílené · Pouze čtení")}
            </p>
            <p className="mt-1 text-lg font-bold">{s.car}</p>
            <p className="text-sm text-muted-foreground">{s.email}</p>
          </div>
          <span aria-hidden="true">→</span>
        </Link>
      ))}
    </section>
  );
}
