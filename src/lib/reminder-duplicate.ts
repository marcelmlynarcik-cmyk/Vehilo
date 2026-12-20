type Schedule = {
  title: string;
  next_due_mileage?: number | null;
  next_due_date?: string | null;
  due_date?: string | null;
};

export function sameReminder(a: Schedule, b: Schedule) {
  const title = (s: string) => s.trim().toLocaleLowerCase("cs").replace(/\s+/g, " ");
  return title(a.title) === title(b.title)
    && (a.next_due_date ?? a.due_date ?? null) === (b.next_due_date ?? b.due_date ?? null)
    && (a.next_due_mileage ?? null) === (b.next_due_mileage ?? null);
}
