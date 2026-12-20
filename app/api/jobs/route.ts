import { processJobs } from "@/lib/operations";
import { ready } from "@/lib/db";
export async function POST(req: Request) {
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    return new Response(null, { status: 403 });
  await ready();
  await processJobs();
  return Response.json({ ok: true });
}
