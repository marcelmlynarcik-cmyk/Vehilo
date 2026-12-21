import { runInactivity } from "@/lib/inactivity";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return new Response("Unauthorized", {status:401});
  }
  const result = await runInactivity().catch(() => ({failed:1}));
  console.info({event:"inactivity", ...result});
  return Response.json(result, {status: result.failed ? 500 : 200});
}
