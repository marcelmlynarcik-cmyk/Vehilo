import { PredictionDetails } from "@/components/predictions";
import { PageHeader } from "@/components/shared/page-header";
import { loadGarageData } from "@/lib/data/garage";

export default async function PredictionsPage() {
  const { data, error } = await loadGarageData();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Predikce"
        description="Odhady pro aktivní vozidla podle záznamů v garáži. Po každém novém záznamu se přepočítají."
      />
      {error ? (
        <p role="alert">Data se nepodařilo načíst. Zkuste stránku obnovit.</p>
      ) : (
        <PredictionDetails data={data} />
      )}
    </div>
  );
}
