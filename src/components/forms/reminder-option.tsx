import { useTranslator } from "@/lib/i18n/client";
import { BellPlus } from "lucide-react";

export function ReminderOption() {
  const t = useTranslator();
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-2xl border bg-muted/35 p-4">
      <BellPlus className="size-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
      <span className="flex-1 text-sm font-medium">
        {t("Po uložení nastavit připomínku")}
        <span className="mt-1 block text-xs font-normal text-muted-foreground">
          {t("V dalším kroku vyberete datum nebo nájezd.")}
        </span>
      </span>
      <input type="checkbox" name="add_reminder" value="yes" className="size-5 accent-[var(--accent)]" />
    </label>
  );
}
