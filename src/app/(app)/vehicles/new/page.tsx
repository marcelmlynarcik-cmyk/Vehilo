import { getTranslator } from "@/lib/i18n/server";
import { VehicleForm } from "@/components/forms/vehicle-form";
import { PageHeader } from "@/components/shared/page-header";
import { createVehicle } from "@/app/(app)/vehicles/actions";
import { loadVehicleFormContext } from "@/lib/data/vehicles";

export default async function NewVehiclePage() {
  const t = await getTranslator();
  const { profile } = await loadVehicleFormContext();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nové vozidlo"
        description={t("Vyplňte čtyři povinné údaje označené hvězdičkou a zkontrolujte typ pohonu. Ostatní můžete doplnit později.")}
      />
      <VehicleForm action={createVehicle} defaultCurrency={profile?.currency ?? "CZK"} />
    </div>
  );
}
