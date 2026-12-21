export type PowertrainType =
  | "petrol"
  | "diesel"
  | "hybrid"
  | "plug_in_hybrid"
  | "electric"
  | "lpg"
  | "cng";

export type VehicleStatus = "active" | "sold" | "archived";
export type ReminderType = "date" | "mileage" | "combined";
export type ReminderStatus = "ok" | "upcoming" | "due_soon" | "overdue" | "done";
export type DocumentStatus = "valid" | "expiring_soon" | "expired";
export type EnergyEntryType = "fuel" | "charging" | "lpg" | "cng";
export type QuantityUnit = "liters" | "kWh" | "kg" | "gallons";

export interface Vehicle {
  id: string;
  user_id: string;
  name: string;
  brand: string;
  model: string;
  generation: string | null;
  trim: string | null;
  year: number | null;
  vin: string | null;
  license_plate: string | null;
  powertrain_type: PowertrainType;
  fuel_type: string | null;
  transmission: string | null;
  body_type: string | null;
  engine: string | null;
  power: string | null;
  battery_capacity_kwh: number | null;
  fuel_tank_size: number | null;
  lpg_cng_tank_size: number | null;
  purchase_date: string | null;
  purchase_mileage: number | null;
  current_mileage: number;
  purchase_price: number | null;
  current_value: number | null;
  currency: string;
  insurance_provider: string | null;
  primary_driver: string | null;
  status: VehicleStatus;
  notes: string | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  vehicle_id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  currency: string;
  mileage: number | null;
  payment_method: string | null;
  notes: string | null;
  receipt_url: string | null;
  created_at: string;
}

export interface EnergyEntry {
  id: string;
  user_id: string;
  vehicle_id: string;
  date: string;
  mileage: number;
  entry_type: EnergyEntryType;
  fuel_type: string | null;
  quantity: number;
  quantity_unit: QuantityUnit;
  total_price: number;
  unit_price: number | null;
  full_tank: boolean | null;
  full_charge: boolean | null;
  fuel_station: string | null;
  charging_location: string | null;
  charging_type: string | null;
  charging_provider: string | null;
  battery_before_percent: number | null;
  battery_after_percent: number | null;
  driving_type: string | null;
  notes: string | null;
  created_at: string;
}

export interface ServiceEntry {
  id: string;
  user_id: string;
  vehicle_id: string;
  date: string;
  mileage: number;
  service_type: string;
  provider: string | null;
  description: string;
  parts_changed: string | null;
  labor_cost: number | null;
  parts_cost: number | null;
  total_cost: number;
  currency: string;
  warranty_until_date: string | null;
  warranty_until_mileage: number | null;
  invoice_url: string | null;
  notes: string | null;
  created_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  vehicle_id: string;
  document_id: string | null;
  type: ReminderType;
  title: string;
  category: string;
  due_date: string | null;
  last_done_date: string | null;
  last_done_mileage: number | null;
  interval_days: number | null;
  interval_months: number | null;
  interval_years: number | null;
  interval_km: number | null;
  next_due_date: string | null;
  next_due_mileage: number | null;
  notify_before_days: number | null;
  notify_before_km: number | null;
  status: ReminderStatus;
  repeat_interval: string | null;
  notes: string | null;
  created_at: string;
}

export interface VehicleDocument {
  id: string;
  user_id: string;
  vehicle_id: string;
  name: string;
  category: string;
  issue_date: string | null;
  expiration_date: string | null;
  file_url: string | null;
  notes: string | null;
  status: DocumentStatus;
  created_at: string;
}

export interface Profile {
  id: string;
  name: string | null;
  email: string | null;
  currency: string;
  distance_unit: string;
  fuel_volume_unit: string;
  energy_unit: string;
  consumption_format: string;
  electric_consumption_format: string;
  language: string;
  theme: string;
  smart_push?: boolean;
  monthly_push?: boolean;
  monthly_email?: boolean;
  service_alert_limit?: number | null;
  default_reminder_notify_before_days: number;
  created_at: string;
  updated_at: string;
}

export interface GarageData {
  profile: Profile | null;
  vehicles: Vehicle[];
  expenses: Expense[];
  energyEntries: EnergyEntry[];
  serviceEntries: ServiceEntry[];
  reminders: Reminder[];
  documents: VehicleDocument[];
}
