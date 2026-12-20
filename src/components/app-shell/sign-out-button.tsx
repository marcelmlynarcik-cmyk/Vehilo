import { useTranslator } from "@/lib/i18n/client";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/auth/sign-out/actions";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const t = useTranslator();
  return (
    <form action={signOut}>
      <Button type="submit" variant="ghost" size="sm" className="w-full justify-start gap-2">
        <LogOut className="size-4" aria-hidden="true" />
        {t("Odhlásit")}
      </Button>
    </form>
  );
}
