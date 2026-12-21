import { monthlyBatch } from "@/lib/monthly-email";
import { pragueDay } from "@/lib/calculations/monthly";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return new Response("Unauthorized", {status:401});
  }
  const now = new Date();
  if (!pragueDay(now).endsWith("-01")) return new Response(null, {status:204});
  const result = await monthlyBatch(now).catch(() => ({failed:1}));
  console.info({event:"monthly-email", ...result});
  return Response.json(result, {status: result.failed ? 500 : 200});
}
