import { getTranslator } from "@/lib/i18n/server";
import { PredictionDetails } from "@/components/predictions";
import { PageHeader } from "@/components/shared/page-header";
import { loadGarageData } from "@/lib/data/garage";

export default async function PredictionsPage() {
  const t = await getTranslator();
  const { data, error } = await loadGarageData();
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Predikce")}
        description={t("Odhady pro aktivní vozidla podle záznamů v garáži. Po každém novém záznamu se přepočítají.")}
      />
      {error ? (
        <p role="alert">{t("Data se nepodařilo načíst. Zkuste stránku obnovit.")}</p>
      ) : (
        <PredictionDetails data={data} />
      )}
    </div>
  );
}
