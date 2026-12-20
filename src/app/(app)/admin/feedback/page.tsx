import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { categories, statuses, isCategory, isStatus } from "@/lib/feedback";
import { Button } from "@/components/ui/button";

async function changeStatus(form: FormData) {
  "use server";
  await requireAdmin();
  const id = form.get("id");
  const status = form.get("status");
  const db = getSupabaseAdminClient();
  if (!db || typeof id !== "string" || !isStatus(status)) throw new Error("Neplatná změna.");
  const { error } = await db.from("feedback").update({ status }).eq("id", id).select("id").single();
  if (error) throw new Error("Stav se nepodařilo uložit.");
  revalidatePath("/admin/feedback");
}

const field = "h-12 rounded-xl border bg-background px-3";
const size = 20;
type Filters = { category?: string; status?: string; page?: string };

export default async function Inbox({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireAdmin();
  const db = getSupabaseAdminClient();
  if (!db) return <p>Správa zpráv není dostupná.</p>;
  const filters = await searchParams;
  const category = isCategory(filters.category) ? filters.category : "";
  const status = isStatus(filters.status) ? filters.status : "";
  const page = Math.max(1, Math.min(100000, Math.floor(Number(filters.page)) || 1));
  const link = (n: number) => "/admin/feedback?" + new URLSearchParams({ category, status, page: String(n) });
  let query = db.from("feedback").select("id,category,message,created_at,status,has_image", { count: "exact" });
  if (category) query = query.eq("category", category);
  if (status) query = query.eq("status", status);
  const { data, error, count } = await query.order("created_at", { ascending: false }).order("id")
    .range((page - 1) * size, page * size - 1);

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <Link href="/admin" className="text-teal-300">← Admin</Link>
      <h1 className="text-3xl font-bold">Zpětná vazba {count != null && <span className="text-teal-300">({count})</span>}</h1>
      <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <select className={field} name="category" aria-label="Typ zprávy" defaultValue={category}>
          <option value="">Všechny typy</option>
          {Object.entries(categories).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
        <select className={field} name="status" aria-label="Stav zprávy" defaultValue={status}>
          <option value="">Všechny stavy</option>
          {Object.entries(statuses).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
        <Button type="submit">Filtrovat</Button>
      </form>
      {error ? <p role="alert">Zprávy se nepodařilo načíst.</p> : !data.length && <p>Žádné zprávy pro tento výběr.</p>}
      {data?.map(item => (
        <article className="space-y-4 rounded-3xl border bg-card p-5" key={item.id}>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <h2 className="font-bold text-teal-300">{categories[item.category]}</h2>
            <time className="text-muted-foreground" dateTime={item.created_at}>
              {new Date(item.created_at).toLocaleString("cs-CZ", { timeZone: "Europe/Prague" })}
            </time>
          </div>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>
          {item.has_image && <a className="block text-teal-300 underline" href={"/api/admin/feedback/" + item.id}
            target="_blank" rel="noopener noreferrer">Otevřít přílohu ↗</a>}
          <form action={changeStatus} className="flex flex-wrap gap-2">
            <input type="hidden" name="id" value={item.id} />
            <select key={item.status} className={field} name="status" aria-label="Stav řešení" defaultValue={item.status}>
              {Object.entries(statuses).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
            </select>
            <Button type="submit" variant="outline">Uložit stav</Button>
          </form>
        </article>
      ))}
      <div className="flex justify-between text-teal-300">
        {page > 1 && <Link href={link(page - 1)}>← Předchozí</Link>}
        {(count ?? 0) > page * size && <Link href={link(page + 1)}>Další →</Link>}
      </div>
    </section>
  );
}
