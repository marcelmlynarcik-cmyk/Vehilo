import type { GarageData } from "@/types/domain";

export function garageView(garage: GarageData, id?: string) {
  const vehicle = garage.vehicles.find((v) => v.id === id);
  if (!vehicle) return garage;
  const belongs = (row: { vehicle_id: string }) => row.vehicle_id === vehicle.id;
  return {
    ...garage,
    vehicles: [vehicle],
    expenses: garage.expenses.filter(belongs),
    energyEntries: garage.energyEntries.filter(belongs),
    serviceEntries: garage.serviceEntries.filter(belongs),
    reminders: garage.reminders.filter(belongs),
    documents: garage.documents.filter(belongs),
  };
}
