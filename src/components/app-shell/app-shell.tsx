import { AccountActivity } from "./activity";
import { getTranslator } from "@/lib/i18n/server";
import { LanguageProvider } from "@/lib/i18n/client";
import { GarageRecovery } from "./garage-recovery";
import { AlertTriangle, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { Sidebar } from "@/components/app-shell/sidebar";
import Link from "next/link";
import type { Profile } from "@/types/domain";

interface AppShellProps {
  children: ReactNode;
  configured: boolean;
  authenticated: boolean;
  profile: Profile | null;
  isAdmin?: boolean;
  error?: string;
}

export async function AppShell({ children, configured, authenticated, profile, isAdmin = false, error }: AppShellProps) {
  const t = await getTranslator();
  return (
    <LanguageProvider language={profile?.language}>
    <div lang={profile?.language === "sk" ? "sk" : "cs"} className="flex min-h-dvh text-foreground">
      {authenticated && <AccountActivity />}
      <Sidebar profile={profile} isAdmin={isAdmin} />
      <div className="flex min-w-0 flex-1 flex-col">
        <a href="#obsah" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-card focus:p-4">{t("Přejít k obsahu")}</a>
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/95 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] backdrop-blur-lg lg:hidden">
          <Link href="/dashboard" className="text-2xl font-extrabold tracking-tight text-white">Vehilo</Link>
          <Link href="/settings" className="max-w-[56%] truncate py-1 text-sm text-muted-foreground" aria-label={t("Nastavení účtu")}>{profile?.name || t("Nastavení účtu")}</Link>
        </header>
        <main id="obsah" tabIndex={-1} className="min-w-0 flex-1 px-4 py-4 pb-safe-nav md:px-6 lg:px-8 lg:py-8 lg:pb-10">
          <div className="mx-auto max-w-[1600px] space-y-5">
            {!configured ? <SetupAlert /> : null}
            {configured && !authenticated ? <AuthAlert /> : null}
            {error ? <GarageRecovery /> : null}
            {children}
          </div>
        </main>
      </div>
      <MobileNav isAdmin={isAdmin} />
    </div>
    </LanguageProvider>
  );
}

async function SetupAlert() {
  const t = await getTranslator();
  return (
    <Alert>
      <WifiOff className="size-4" aria-hidden="true" />
      <AlertTitle>{t("Supabase zatím není připojený")}</AlertTitle>
      <AlertDescription>
        {t("Pro práci se skutečnými daty Vehilo doplňte `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_ANON_KEY`.")}
      </AlertDescription>
    </Alert>
  );
}

async function AuthAlert() {
  const t = await getTranslator();
  return (
    <Alert>
      <AlertTriangle className="size-4" aria-hidden="true" />
      <AlertTitle>{t("Přihlášení je další backendový krok")}</AlertTitle>
      <AlertDescription>
        {t("Rozhraní je připravené na skutečné záznamy. Po nastavení Supabase Auth budou stránky načítat data patřící přihlášenému uživateli.")}
      </AlertDescription>
    </Alert>
  );
}
