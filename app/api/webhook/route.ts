import { valid } from "@/lib/commerce";
import { db, ready, rows } from "@/lib/db";
import { sql } from "drizzle-orm";
export async function POST(req: Request) {
  const body = await req.text();
  if (
    !valid(
      body,
      req.headers.get("x-razorpay-signature") || "",
      process.env.RAZOR_WEBHOOK_SECRET || "",
    )
  )
    return new Response(null, { status: 403 });
  const event = JSON.parse(body),
    p = event.payload.payment?.entity;
  await ready();
  if (event.event === "payment.captured" && p.currency === "INR")
    await db().transaction(async (tx) => {
      if (
        (
          await rows(
            sql`insert into events(id) values(${p.id}) on conflict do nothing returning id`,
            tx,
          )
        ).length
      )
        await tx.execute(
          sql`update orders set status=case when status='Expired' then 'Late payment review' else 'Paid' end where payment=${p.order_id} and status in ('Pending','Expired') and total=${p.amount}`,
        );
    });
  return Response.json({ ok: true });
}
