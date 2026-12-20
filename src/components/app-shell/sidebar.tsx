"use client";
import { useTranslator } from "@/lib/i18n/client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { VehiloLogo } from "@/components/app-shell/logo";
import { adminNavigationItem, navigationItems } from "@/components/app-shell/navigation";
import { QuickAdd } from "@/components/app-shell/quick-add";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import type { Profile } from "@/types/domain";
import { cn } from "@/lib/utils";

export function Sidebar({ profile, isAdmin = false }: { profile: Profile | null; isAdmin?: boolean }) {
  const t = useTranslator();
  const pathname = usePathname();
  const displayName = profile?.name || profile?.email || t("Uživatel Vehilo");
  const accountLabel = profile?.email || t("Přihlášený účet");
  const initials = getInitials(displayName);
  const visibleNavigationItems = isAdmin ? [...navigationItems, adminNavigationItem] : navigationItems;

  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] overflow-y-auto shrink-0 border-r border-sidebar-border bg-sidebar px-4 py-5 backdrop-blur-[22px] lg:flex lg:flex-col">
      <Link href="/dashboard" aria-label={t("Přehled garáže")}>
        <VehiloLogo />
      </Link>
      <div className="mt-4">
        <QuickAdd />
      </div>
      <nav className="my-3 grid gap-1 [@media(max-height:820px)]:gap-0">
        {visibleNavigationItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Button
              key={item.href}
              asChild
              variant="ghost"
              className={cn(
                "h-11 [@media(max-height:820px)]:h-10 [@media(max-height:820px)]:min-h-10 justify-start gap-3 rounded-[15px] px-3 text-muted-foreground hover:text-foreground",
                active &&
                  "border border-[rgba(45,212,163,0.22)] bg-[rgba(39,211,162,0.12)] text-foreground shadow-[inset_3px_0_0_rgba(45,212,163,0.9)]"
              )}
            >
              <Link href={item.href} aria-current={active ? "page" : undefined}>
                <Icon className={cn("size-4", active && "text-[var(--accent)]")} aria-hidden="true" />
                {t(item.label)}
              </Link>
            </Button>
          );
        })}
      </nav>
      <div className="mt-auto">
        <Separator className="mb-4" />
        <div className="flex items-center gap-3 rounded-[18px] border border-border bg-card p-3 shadow-[var(--shadow-card)]">
          <Avatar className="size-10 border border-border">
            <AvatarFallback className="bg-[rgba(39,211,162,0.14)] text-[#9ff5dc]">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{displayName}</div>
            <div className="truncate text-xs text-muted-foreground">{accountLabel}</div>
          </div>
        </div>
        <div className="mt-2">
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}

function getInitials(value: string) {
  const words = value
    .replace(/@.*/, "")
    .split(/\s+/)
    .map((word) => word.trim())
    .filter(Boolean);

  const initials = words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

  return initials || "VH";
}
