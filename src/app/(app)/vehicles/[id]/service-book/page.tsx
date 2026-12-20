import { getTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { loadServiceBook } from "@/lib/data/vehicles";
import { ServiceBookView } from "./service-book-view";

export const metadata = { title: "Servisní knížka" };

export default async function ServiceBookPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslator();
  const { id } = await params;
  const book = await loadServiceBook(id);
  if (!book) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link href={`/vehicles/${id}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={16} /> {t("Zpět na vozidlo")}
      </Link>
      <ServiceBookView book={book} />
    </div>
  );
}
