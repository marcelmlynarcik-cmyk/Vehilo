export type DriverTotal = {
  owner: boolean;
  author: string | null;
  currency: string;
  costs: number;
  energy: number;
  records: number;
};

export function familyMonth(requested: string | undefined, today: string) {
  const latest = today.slice(0, 7);
  return requested && /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(requested) && requested <= latest
    ? requested : latest;
}

export function driverGroups(rows: DriverTotal[]) {
  const groups = new Map<string, { total: number; drivers: (DriverTotal & { amount: number })[] }>();
  for (const row of rows) {
    const group = groups.get(row.currency) ?? { total: 0, drivers: [] };
    const amount = Math.round(row.costs * 100) + Math.round(row.energy * 100);
    group.total += amount;
    group.drivers.push({ ...row, amount });
    groups.set(row.currency, group);
  }
  return groups;
}
