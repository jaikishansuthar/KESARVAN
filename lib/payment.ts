import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, rows } from "./db";
export const capture = z.object({
  id: z.string().regex(/^pay_[a-zA-Z0-9]+$/),
  order_id: z.string().regex(/^order_[a-zA-Z0-9]+$/),
  currency: z.literal("INR"),
  amount: z.number().int().positive(),
  status: z.literal("captured"),
  captured: z.literal(true),
  amount_refunded: z.literal(0),
});
export async function reconcile(input: unknown) {
  const p = capture.parse(input);
  return db().transaction(async (tx) => {
    const [o] = await rows(
      sql`select id,status from orders where payment=${p.order_id} and total=${p.amount} and details->>'method'='online' for update`,
      tx,
    );
    if (!o) {
      console.warn("Payment reconciliation mismatch");
      return false;
    }
    const inserted = await rows(
      sql`insert into events(id) values(${p.id}) on conflict do nothing returning id`,
      tx,
    );
    const pending = ["Pending", "Payment review"].includes(o.status);
    const released = ["Expired", "Failed"].includes(o.status);
    if (inserted.length) {
      const outcome = pending
        ? "Paid"
        : released
          ? "Late payment review"
          : "Review duplicate capture";
      if (pending || released)
        await tx.execute(
          sql`update orders set status=${outcome} where id=${o.id}`,
        );
      await tx.execute(
        sql`insert into records(kind,data) values('reconciliation',${JSON.stringify({ id: o.id, outcome })})`,
      );
    }
    return [
      "Payment review",
      "Pending",
      "Paid",
      "Packed",
      "Dispatched",
      "Delivered",
    ].includes(o.status);
  });
}
