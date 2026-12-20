import { getCurrentAdminState } from "@/lib/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { isAdmin } = await getCurrentAdminState();
  if (!isAdmin) return new Response(null, { status: 403 });
  const db = getSupabaseAdminClient();
  const { id } = await params;
  if (!db) return new Response(null, { status: 503 });
  const { data } = await db.from("feedback").select("image").eq("id", id).maybeSingle();
  if (!data?.image) return new Response(null, { status: 404 });
  return new Response(Buffer.from(data.image, "base64"), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
