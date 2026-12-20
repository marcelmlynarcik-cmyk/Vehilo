"use client";
import { useTranslator } from "@/lib/i18n/client";

import { ReminderOption } from "./reminder-option";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { ReceiptText, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Expense, Vehicle } from "@/types/domain";

type ExpenseVehicle = Pick<Vehicle, "id" | "name" | "brand" | "model" | "current_mileage" | "currency">;

const categories = [
  "STK",
  "Dálniční známka",
  "Pojištění",
  "Příslušenství",
  "Pneumatiky",
  "Náhradní díly",
  "Mytí a detailing",
  "Parkování",
  "Mýto",
  "Pokuty",
  "Daně a poplatky",
  "Administrativa",
  "Financování",
  "Ostatní",
];

interface ExpenseFormProps {
  action: (formData: FormData) => void | Promise<void>;
  vehicles: ExpenseVehicle[];
  defaultDate: string;
  expense?: Expense;
}

export function ExpenseForm({ action, vehicles, defaultDate, expense }: ExpenseFormProps) {
  const t = useTranslator();
  const [vehicleId, setVehicleId] = useState(expense?.vehicle_id ?? vehicles[0]?.id ?? "");
  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === vehicleId) ?? vehicles[0] ?? null;
  const currency = expense?.currency ?? selectedVehicle?.currency ?? "CZK";

  if (vehicles.length === 0) {
    return (
      <div className="rounded-[20px] border border-dashed border-border bg-[rgba(8,17,23,0.42)] p-5 text-sm text-muted-foreground">
        {t("Nejdřív přidejte vozidlo. Potom půjde ukládat STK, pojištění, dálniční známky a další výdaje.")}
      </div>
    );
  }

  return (
    <form action={action} className="w-full min-w-0 space-y-5 overflow-x-hidden">
      {expense ? <input type="hidden" name="id" value={expense.id} /> : null}
      <input type="hidden" name="vehicle_id" value={selectedVehicle?.id ?? ""} />
      <input type="hidden" name="currency" value={currency} />

      <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SelectWithLabel
          label="Vozidlo"
          value={vehicleId}
          onValueChange={setVehicleId}
          items={vehicles.map((vehicle): [string, string] => [
            vehicle.id,
            `${vehicle.name} - ${vehicle.brand} ${vehicle.model}`,
          ])}
        />
        <InputWithLabel label={t("Datum")} name="date" type="date" defaultValue={expense?.date ?? defaultDate} required />
        <InputWithLabel
          label={t("Částka")}
          name="amount"
          min="0.01"
          type="number"
          step="0.01"
          defaultValue={expense?.amount}
          required
        />
        <InputWithLabel
          label={t("Nájezd")}
          key={`mileage-${vehicleId}`}
          name="mileage"
          min="0"
          type="number"
          defaultValue={expense?.mileage ?? selectedVehicle?.current_mileage}
        />
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <SelectWithLabel
          label={t("Kategorie")}
          name="category"
          value={expense?.category ?? "Ostatní"}
          items={categories.map((category): [string, string] => [category, category])}
          allowCustom
          customPlaceholder="Například Leasing nebo Čištění interiéru"
        />
        <InputWithLabel
          label="Popis"
          name="description"
          defaultValue={expense?.description}
          placeholder={t("Například Technická kontrola STK")}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="expense_notes">Poznámky</Label>
        <Textarea id="expense_notes" name="notes" defaultValue={expense?.notes ?? ""} placeholder={t("Detail účelu, číslo dokladu nebo kontext.")} />
      </div>

      <div className="space-y-3 rounded-[18px] border border-border bg-[rgba(8,17,23,0.42)] p-4">
        <div>
          <Label htmlFor="expense_receipt_file">Doklad / fotka</Label>
          <p className="mt-1 text-xs text-muted-foreground">{t("PDF nebo obrázek, maximálně 10 MB.")}</p>
        </div>
        <Input id="expense_receipt_file" name="receipt_file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif" />
        {expense?.receipt_url ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" name="remove_receipt" value="true" className="size-4 accent-[var(--accent)]" />
            {t("Odstranit stávající přílohu")}
          </label>
        ) : null}
      </div>

      {!expense && <ReminderOption />}
      <div className="flex justify-end">
        <SubmitButton />
      </div>
    </form>
  );
}

function InputWithLabel({
  label,
  name,
  type = "text",
  required = false,
  min,
  step,
  defaultValue,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  min?: string;
  step?: string;
  defaultValue?: string | number | null;
  placeholder?: string;
}) {
  const id = `expense_${name}`;

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive">*</span> : null}
      </Label>
      <Input
        id={id}
        name={name}
        type={type}
        required={required}
        min={min}
        step={step}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
      />
    </div>
  );
}

function SelectWithLabel({
  label,
  name,
  value,
  onValueChange,
  items,
  optional = false,
  allowCustom = false,
  customPlaceholder,
}: {
  label: string;
  name?: string;
  value: string;
  onValueChange?: (value: string) => void;
  items: Array<[string, string]>;
  optional?: boolean;
  allowCustom?: boolean;
  customPlaceholder?: string;
}) {
  const t = useTranslator();
  const noneValue = "__none";
  const customValue = "__custom";
  const valueInItems = value === "" || items.some(([itemValue]) => itemValue === value);
  const initialSelectValue = valueInItems ? value : customValue;
  const [internalValue, setInternalValue] = useState(initialSelectValue || noneValue);
  const [customInputValue, setCustomInputValue] = useState(valueInItems ? "" : value);
  const selectedValue = onValueChange ? (valueInItems ? value : customValue) : internalValue || noneValue;
  const formValue = selectedValue === noneValue ? "" : selectedValue === customValue ? customInputValue.trim() : selectedValue;
  const id = `expense_${name ?? label.toLowerCase().replace(/\s+/g, "_")}`;

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {name ? <input type="hidden" name={name} value={formValue} /> : null}
      <Select
        value={selectedValue}
        onValueChange={(nextValue) => {
          const resolvedValue = nextValue ?? noneValue;

          if (resolvedValue === noneValue && !optional) {
            return;
          }

          const nextFormValue = resolvedValue === noneValue || resolvedValue === customValue ? "" : resolvedValue;
          setInternalValue(nextFormValue);
          onValueChange?.(nextFormValue);
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <span className="truncate text-left">
            {(name === "vehicle_id" ? String : t)(items.find(([itemValue]) => itemValue === formValue)?.[1] ?? (optional ? t("Nevybráno") : "Vyberte"))}
          </span>
        </SelectTrigger>
        <SelectContent>
          {optional ? <SelectItem value={noneValue}>{t("Nevybráno")}</SelectItem> : null}
          {items.map(([itemValue, itemLabel]) => (
            <SelectItem key={itemValue} value={itemValue}>
              {name === "vehicle_id" ? itemLabel : t(itemLabel)}
            </SelectItem>
          ))}
          {allowCustom ? <SelectItem value={customValue}>{t("Vlastní kategorie")}</SelectItem> : null}
        </SelectContent>
      </Select>
      {allowCustom && selectedValue === customValue ? (
        <Input
          value={customInputValue}
          onChange={(event) => setCustomInputValue(event.target.value)}
          placeholder={customPlaceholder ?? t("Zadejte vlastní kategorii")}
          required={!optional}
        />
      ) : null}
    </div>
  );
}

function SubmitButton() {
  const t = useTranslator();
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} className="gap-2">
      {pending ? <ReceiptText className="size-4 animate-pulse" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
      {pending ? t("Ukládám...") : t("Uložit výdaj")}
    </Button>
  );
}
