import type { ReminderStatus } from "@/types/domain";

const pragueDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit",
});

export function daysUntil(date: string, now = new Date()) {
  // Subtract calendar dates, so daylight saving changes never shift a deadline.
  return (Date.parse(date) - Date.parse(pragueDate.format(now))) / 86_400_000;
}

export function calculateStatus({
  dueDate, dueMileage, notifyBeforeDays, notifyBeforeKm, currentMileage,
}: {
  dueDate: string | null;
  dueMileage: number | null;
  notifyBeforeDays: number | null;
  notifyBeforeKm: number | null;
  currentMileage: number;
}): ReminderStatus {
  const days = dueDate ? daysUntil(dueDate) : Infinity;
  const km = dueMileage == null ? Infinity : dueMileage - currentMileage;
  if (days < 0 || km < 0) return "overdue";
  if (days <= (notifyBeforeDays ?? 0) || km <= (notifyBeforeKm ?? 0)) return "due_soon";
  return "upcoming";
}
