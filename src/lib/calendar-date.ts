// Anchor monthly recurrences to the original day, clamping short months.
export function addMonths(time: number, months: number) {
  const d = new Date(time);
  const y = d.getUTCFullYear(),
    m = d.getUTCMonth() + months;
  return Date.UTC(y, m, Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()));
}
