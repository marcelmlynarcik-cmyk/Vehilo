import type {
  DocumentStatus,
  EnergyEntryType,
  PowertrainType,
  QuantityUnit,
  ReminderStatus,
  ReminderType,
  VehicleStatus,
} from "@/types/domain";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      account_activity: {
        Row: { user_id:string; active_at:string; hello_at:string|null; first_at:string|null; final_at:string|null; lease_until:string|null };
        Insert: never;
        Update: { hello_at?:string; first_at?:string; final_at?:string; lease_until?:string|null };
        Relationships: [];
      };
      retired_files: {
        Row: { bucket:string; path:string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      monthly_emails: {
        Row: { user_id: string; month: string; status: string; claimed_at: string };
        Insert: { user_id: string; month: string };
        Update: { status: "accepted" | "failed" };
        Relationships: [];
      };
      welcome_emails: {
        Row: { user_id: string; status: string; claimed_at: string };
        Insert: { user_id: string };
        Update: { status: "accepted" | "failed" };
        Relationships: [];
      };
      smart_alert_events: {
        Row: { user_id: string; alert_key: string; channel: string; created_at: string };
        Insert: { user_id: string; alert_key: string; channel: string };
        Update: never;
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string;
          category: "bug" | "idea" | "comment";
          message: string;
          image: string | null;
          has_image: boolean;
          created_at: string;
          status: "new" | "open" | "resolved";
        };
        Insert: { id: string; user_id: string; category: "bug" | "idea" | "comment"; message: string; image: string | null };
        Update: { status: "new" | "open" | "resolved" };
        Relationships: [];
      };
      gsc_connections: {
        Row: { admin_id: string; encrypted_token: string; report: Json };
        Insert: { admin_id: string; encrypted_token: string; report: Json };
        Update: { encrypted_token?: string; report?: Json };
        Relationships: [];
      };
      profiles: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      vehicles: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["vehicles"]["Row"]> & {
          user_id: string;
          name: string;
          brand: string;
          model: string;
          powertrain_type: PowertrainType;
        };
        Update: Partial<Database["public"]["Tables"]["vehicles"]["Row"]>;
        Relationships: [];
      };
      expenses: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["expenses"]["Row"]> & {
          user_id: string;
          vehicle_id: string;
          date: string;
          category: string;
          description: string;
          amount: number;
        };
        Update: Partial<Database["public"]["Tables"]["expenses"]["Row"]>;
        Relationships: [];
      };
      energy_entries: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["energy_entries"]["Row"]> & {
          user_id: string;
          vehicle_id: string;
          date: string;
          mileage: number;
          entry_type: EnergyEntryType;
          quantity: number;
          quantity_unit: QuantityUnit;
          total_price: number;
        };
        Update: Partial<Database["public"]["Tables"]["energy_entries"]["Row"]>;
        Relationships: [];
      };
      service_entries: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["service_entries"]["Row"]> & {
          user_id: string;
          vehicle_id: string;
          date: string;
          mileage: number;
          service_type: string;
          description: string;
          total_cost: number;
        };
        Update: Partial<Database["public"]["Tables"]["service_entries"]["Row"]>;
        Relationships: [];
      };
      reminders: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["reminders"]["Row"]> & {
          user_id: string;
          vehicle_id: string;
          type: ReminderType;
          title: string;
          category: string;
        };
        Update: Partial<Database["public"]["Tables"]["reminders"]["Row"]>;
        Relationships: [];
      };
      documents: {
        Row: {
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
        };
        Insert: Partial<Database["public"]["Tables"]["documents"]["Row"]> & {
          user_id: string;
          vehicle_id: string;
          name: string;
          category: string;
        };
        Update: Partial<Database["public"]["Tables"]["documents"]["Row"]>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          subscription: Json;
          user_agent: string | null;
          enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["push_subscriptions"]["Row"]> & {
          user_id: string;
          endpoint: string;
          subscription: Json;
        };
        Update: Partial<Database["public"]["Tables"]["push_subscriptions"]["Row"]>;
        Relationships: [];
      };
      reminder_push_notifications: {
        Row: {
          id: string;
          user_id: string;
          reminder_id: string;
          push_subscription_id: string;
          notification_key: string;
          success: boolean;
          error: string | null;
          sent_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["reminder_push_notifications"]["Row"]> & {
          user_id: string;
          reminder_id: string;
          push_subscription_id: string;
          notification_key: string;
        };
        Update: Partial<Database["public"]["Tables"]["reminder_push_notifications"]["Row"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      delete_own_account: { Args: { confirmation:string }; Returns:boolean };
      family_list: { Args: never; Returns: Json };
      family_month: { Args: {car_id:string; month_start:string}; Returns:Json };
      family_history: { Args: {car_id:string; page_no:number}; Returns:Json };
      family_change: { Args: {op:string; item:string; payload:Json}; Returns:string };
      record_activity: { Args: never; Returns: undefined };
      inactive_accounts: { Args: never; Returns: { uid:string; address:string; lang:string; seen:string; deadline:string; stage:"hello"|"first"|"final"|"delete"|null }[] };
      retire_account: { Args: { target:string; expected:string; expected_email:string }; Returns:boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
