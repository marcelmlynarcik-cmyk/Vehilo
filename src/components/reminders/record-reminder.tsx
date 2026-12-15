import { BellPlus } from "lucide-react";
import { completeFromRecord, createReminder } from "@/app/(app)/reminders/actions";
import { ReminderForm } from "@/components/forms/reminder-form";
import { CreateRecordDialog } from "@/components/shared/create-record-dialog";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { reminderDraft } from "@/lib/record-reminder";
import { recordMatches } from "@/lib/record-matches";
import { canComplete, completionPreview, nextOccurrence, pragueToday } from "@/lib/reminder-match";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Expense, ServiceEntry, Vehicle } from "@/types/domain";

function term(date: string | null, km: number | null) {
  return [
    date && new Date(date).toLocaleDateString("cs-CZ", { timeZone: "UTC" }),
    km != null && km.toLocaleString("cs-CZ") + " km",
  ]
    .filter(Boolean)
    .join(" · ");
}

export async function RecordReminder({
  record,
  vehicle,
  mode,
}: {
  record: Expense | ServiceEntry;
  vehicle: Vehicle;
  mode?: string;
}) {
  const draft = reminderDraft(record);
  const client = await getSupabaseServerClient();
  if (!client) return null;
  const [profile, matches] = await Promise.all([
    client
      .from("profiles")
      .select("default_reminder_notify_before_days")
      .eq("id", record.user_id)
      .maybeSingle(),
    recordMatches(client, record),
  ]);
  const today = pragueToday();
  const candidates = matches?.filter((r) => canComplete(record, r, today)) ?? [];
  const createForm = (
    <ReminderForm
      action={createReminder}
      vehicles={[vehicle]}
      draft={draft}
      defaultDate={draft.dueDate}
      defaultNotifyBeforeDays={profile.data?.default_reminder_notify_before_days ?? 14}
    />
  );
  return (
    <CreateRecordDialog defaultOpen={mode === "reminder" || mode === "plan"}>
      <DialogTrigger render={<Button className="mt-4" />}>
        <BellPlus /> {matches?.length ? "Spravovat připomínku" : "Přidat připomínku"}
      </DialogTrigger>
      <DialogContent className={matches?.length ? "sm:max-w-xl" : "sm:max-w-4xl"}>
        <DialogHeader>
          <DialogTitle>
            {candidates.length
              ? "Označit připomínku jako splněnou?"
              : matches?.length
                ? "Aktivní připomínka"
                : "Nová připomínka"}{" "}
            · {vehicle.name}
          </DialogTitle>
          <DialogDescription>
            {mode === "reminder" && "Záznam je uložený. "}
            {matches?.length
              ? record.description + " · " + term(record.date, record.mileage)
              : draft.dueDate
                ? "Navrhujeme termín za dva roky od kontroly. Ověřte ho podle platnosti uvedené v dokladu."
                : "Zadejte další termín, nájezd nebo obojí."}
          </DialogDescription>
        </DialogHeader>
        {matches == null && <p role="alert">Aktivní připomínky se nepodařilo načíst. Obnovte stránku.</p>}
        {matches?.length === 0 && createForm}
        {matches && matches.length > 1 && (
          <p>
            Našli jsme více podobných připomínek. Vyberte pouze splněnou. Další termín ověřte v přehledu
            připomínek.
          </p>
        )}
        {matches?.map((r) => {
          const { nextDate, nextKm } = nextOccurrence(r, record.date, record.mileage);
          const missingKm = !!r.interval_km && record.mileage == null;
          const repeat = matches.length === 1 && !missingKm && !!(nextDate || nextKm);
          return (
            <div key={r.id} className="space-y-3 rounded-xl border p-4 text-sm">
              <strong>{r.title}</strong>
              <p>Aktuální termín · {term(r.next_due_date ?? r.due_date, r.next_due_mileage)}</p>
              {!candidates.includes(r) ? (
                <p>Tento záznam nelze použít pro další splnění. Zkontrolujte datum a nájezd.</p>
              ) : (
                <form action={completeFromRecord} className="grid gap-3">
                  <input
                    type="hidden"
                    name="source"
                    value={"service_type" in record ? "service" : "expense"}
                  />
                  <input type="hidden" name="record_id" value={record.id} />
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="preview" value={completionPreview(record, r)} />
                  {missingKm && <p>Pro opakování podle kilometrů doplňte nájezd v záznamu.</p>}
                  {!nextDate && !nextKm && !missingKm && (
                    <p>Bez nastaveného intervalu se další připomínka nevytvoří.</p>
                  )}
                  {repeat && (
                    <>
                      <p className="font-semibold text-teal-300">Další termín · {term(nextDate, nextKm)}</p>
                      <p>Počítáme od uloženého záznamu. Interval i předstih upozornění zůstanou stejné.</p>
                      <Button type="submit" name="repeat" value="yes">
                        Splnit a naplánovat další
                      </Button>
                    </>
                  )}
                  <Button type="submit" variant="outline" name="repeat" value="no">
                    Pouze označit jako splněnou
                  </Button>
                </form>
              )}
            </div>
          );
        })}
        {!!matches?.length && (
          <>
            <DialogClose render={<Button variant="ghost" />}>Ponechat beze změny</DialogClose>
            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">
                Jde o jiný úkon? Přidat samostatnou připomínku
              </summary>
              <div className="mt-4">{createForm}</div>
            </details>
          </>
        )}
      </DialogContent>
    </CreateRecordDialog>
  );
}
