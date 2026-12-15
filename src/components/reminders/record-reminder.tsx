import { BellPlus } from "lucide-react";
import { createReminder } from "@/app/(app)/reminders/actions";
import { ReminderForm } from "@/components/forms/reminder-form";
import { CreateRecordDialog } from "@/components/shared/create-record-dialog";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { reminderDraft } from "@/lib/record-reminder";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Expense, ServiceEntry, Vehicle } from "@/types/domain";

export async function RecordReminder({ record, vehicle, mode }: {
  record: Expense | ServiceEntry;
  vehicle: Vehicle;
  mode?: string;
}) {
  const draft = reminderDraft(record);
  const client = await getSupabaseServerClient();
  if (!client) return null;
  const [profile, existing] = await Promise.all([
    client.from("profiles").select("default_reminder_notify_before_days").eq("id", record.user_id).maybeSingle(),
    client.from("reminders").select("title,next_due_date,next_due_mileage")
      .eq("user_id", record.user_id).eq("vehicle_id", vehicle.id).neq("status", "done")
      .eq("category", draft.category).limit(100),
  ]);
  const match = existing.data?.find(row => draft.category === "STK/MOT" || row.title === draft.title);

  return (
    <CreateRecordDialog defaultOpen={mode === "reminder" || mode === "plan"}>
      <DialogTrigger render={<Button className="mt-4" />}>
        <BellPlus /> Přidat připomínku
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nová připomínka · {vehicle.name}</DialogTitle>
          <DialogDescription>
            {mode === "reminder" && "Záznam je uložený. "}
            {draft.dueDate
              ? "Navrhujeme termín za dva roky od kontroly. Ověřte ho podle platnosti uvedené v dokladu."
              : "Zadejte další termín, nájezd nebo obojí."}
          </DialogDescription>
        </DialogHeader>
        {match && (
          <p role="status" className="rounded-xl border border-amber-400/40 p-3 text-sm">
            Podobná připomínka už je aktivní · {match.title}
            {match.next_due_date && ` · ${new Date(match.next_due_date).toLocaleDateString("cs-CZ", { timeZone: "UTC" })}`}
            {match.next_due_mileage != null && ` · ${match.next_due_mileage.toLocaleString("cs-CZ")} km`}.
            Pokud jde o stejný termín, zavřete formulář bez uložení.
          </p>
        )}
        <ReminderForm action={createReminder} vehicles={[vehicle]} draft={draft}
          defaultDate={draft.dueDate} defaultNotifyBeforeDays={profile.data?.default_reminder_notify_before_days ?? 14} />
      </DialogContent>
    </CreateRecordDialog>
  );
}
