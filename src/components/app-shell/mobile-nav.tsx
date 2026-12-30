"use client";
import { useTranslator } from "@/lib/i18n/client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SignOutButton } from "./sign-out-button";
import { LoaderCircle, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { adminNavigationItem, mobileNavigationItems, navigationItems } from "@/components/app-shell/navigation";
import { QuickAdd } from "@/components/app-shell/quick-add";
import { cn } from "@/lib/utils";

function PendingIcon({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle aria-hidden="true" className="size-5 animate-spin" /> : children;
}

export function MobileNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const t = useTranslator();
  const pathname = usePathname();

  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    // WebKit can retain the keyboard-sized fixed layer after the viewport recovers.
    const viewport = window.visualViewport;
    let timer: number;
    function settle() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const bar = nav.current;
        if (document.hidden || !bar || !bar.offsetHeight || (viewport && viewport.scale !== 1)) return;
        // Recompute fixed positioning without storing a keyboard offset.
        bar.style.bottom = "1px";
        void bar.offsetHeight;
        bar.style.removeProperty("bottom");
      }, 250);
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    viewport?.addEventListener("resize", settle, options);
    viewport?.addEventListener("scroll", settle, options);
    window.addEventListener("orientationchange", settle, options);
    window.addEventListener("resize", settle, options);
    window.addEventListener("pageshow", settle, options);
    document.addEventListener("focusout", settle, options);
    document.addEventListener("visibilitychange", settle, options);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <nav ref={nav} className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pt-5 lg:hidden">
      <div className="pointer-events-auto mx-auto grid max-w-[520px] grid-cols-5 items-end gap-1 rounded-t-[28px] border border-border bg-[rgba(8,17,23,0.94)] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-20px_55px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-[22px]">
        {mobileNavigationItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Button
              key={item.href}
              asChild
              variant="ghost"
              className={cn(
                "h-[58px] min-h-[58px] flex-col gap-1 rounded-[18px] px-1 text-[11px] max-[365px]:text-[10px] font-semibold text-muted-foreground",
                active && "bg-[rgba(39,211,162,0.1)] text-[var(--accent)]"
              )}
            >
              <Link aria-current={active ? "page" : undefined} href={item.href} className="touch-manipulation active:bg-teal-400/20">
                <PendingIcon><Icon className="size-5" strokeWidth={2.2} aria-hidden="true" /></PendingIcon>
                {t(item.label)}
              </Link>
            </Button>
          );
        })}
        <QuickAddButton />
        {mobileNavigationItems.slice(2, 3).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Button
              key={item.href}
              asChild
              variant="ghost"
              className={cn(
                "h-[58px] min-h-[58px] flex-col gap-1 rounded-[18px] px-1 text-[11px] max-[365px]:text-[10px] font-semibold text-muted-foreground",
                active && "bg-[rgba(39,211,162,0.1)] text-[var(--accent)]"
              )}
            >
              <Link aria-current={active ? "page" : undefined} href={item.href} className="touch-manipulation active:bg-teal-400/20">
                <PendingIcon><Icon className="size-5" strokeWidth={2.2} aria-hidden="true" /></PendingIcon>
                {t(item.label)}
              </Link>
            </Button>
          );
        })}
        <MobileMenu pathname={pathname} isAdmin={isAdmin} />
      </div>
    </nav>
  );
}

function MobileMenu({ pathname, isAdmin }: { pathname: string; isAdmin: boolean }) {
  const t = useTranslator();
  const [open, setOpen] = useState(false);
  const visibleNavigationItems = isAdmin ? [...navigationItems, adminNavigationItem] : navigationItems;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            className="h-[58px] min-h-[58px] flex-col gap-1 rounded-[18px] px-1 text-[11px] max-[365px]:text-[10px] font-semibold text-muted-foreground"
          />
        }
      >
        <Menu className="size-5" strokeWidth={2.2} aria-hidden="true" />
        Menu
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <SheetHeader className="text-left">
          <SheetTitle>Menu</SheetTitle>
          <SheetDescription>{t("Všechny sekce Vehilo.")}</SheetDescription>
        </SheetHeader>
        <div className="grid grid-cols-2 gap-2 px-4 pb-5">
          {visibleNavigationItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Button
                key={item.href}
                asChild
                variant="outline"
                className={cn(
                  "h-auto min-h-12 whitespace-normal justify-start gap-2 rounded-[16px] px-2 py-2 text-left text-sm",
                  active && "border-[rgba(45,212,163,0.34)] bg-[rgba(39,211,162,0.12)] text-foreground"
                )}
              >
                <Link aria-current={active ? "page" : undefined} href={item.href} onClick={() => setOpen(false)}>
                  <Icon className={cn("size-4", active && "text-[var(--accent)]")} aria-hidden="true" />
                  {t(item.label)}
                </Link>
              </Button>
            );
          })}
          <SignOutButton />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function QuickAddButton() {
  return (
    <div className="relative flex justify-center">
      <div className="-mt-5 rounded-full bg-[var(--background)] p-1.5 shadow-[0_0_0_1px_rgba(148,163,184,0.12)] [&>button]:size-[60px] [&>button]:min-h-[60px] [&>button]:rounded-full [&>button]:px-0 [&>button]:shadow-[0_18px_42px_rgba(45,212,163,0.26),inset_0_1px_0_rgba(255,255,255,0.22)] [&_span]:hidden">
        <QuickAdd />
      </div>
    </div>
  );
}
