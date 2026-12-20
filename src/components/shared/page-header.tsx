import { getTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 rounded-[24px] border border-border bg-[rgba(8,17,23,0.56)] p-4 shadow-[var(--shadow-card)] backdrop-blur-[18px] md:flex-row md:items-start md:justify-between md:p-6">
      <div className="min-w-0 max-w-3xl [overflow-wrap:anywhere]">
        <h1 className="text-[clamp(1.75rem,7vw,3.25rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-balance text-white md:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          {description}
        </p>
      </div>
      {actions ? <div className="flex min-w-0 flex-wrap gap-2 md:justify-end">{actions}</div> : null}
    </div>
  );
}

export async function FirstVehicleHeader({ title }: { title: string }) {
  const t = await getTranslator();
  return (
    <PageHeader
      title={title}
      description={t("Nejdřív přidejte vozidlo. K němu pak můžete ukládat záznamy a sledovat termíny.")}
      actions={
        <Button asChild>
          <Link href="/vehicles/new">{t("Přidat vozidlo")}</Link>
        </Button>
      }
    />
  );
}
