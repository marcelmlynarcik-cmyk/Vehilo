"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";

export function CreateRecordDialog({ defaultOpen, children }: {
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const router = useRouter();

  return (
    <Dialog
      key={defaultOpen ? "quick" : "local"}
      defaultOpen={defaultOpen}
      onOpenChange={(open) => {
        if (open || !defaultOpen) return;
        const url = new URL(window.location.href);
        if (!url.searchParams.has("add")) return;
        url.searchParams.delete("add");
        router.replace(url.pathname + url.search + url.hash, { scroll: false });
      }}
    >
      {children}
    </Dialog>
  );
}
