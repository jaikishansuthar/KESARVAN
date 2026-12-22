import { invoiceText, type InvoiceDetails } from "./invoice";
import { db, rows, demo } from "./db";
import { sql } from "drizzle-orm";
import { gateway, ship } from "./providers";
import { capture, reconcile } from "./payment";
import { mail } from "./auth";
export async function release(id: string, status: "Expired" | "Failed" | "Cancelled") {
  await db().transaction(async (tx) => {
    const from =
      status !== "Cancelled"
        ? sql`status in ('Pending','Payment review')`
        : sql`status='Confirmed'`;
    const changed = await rows(
      sql`update orders set status=${status} where id=${id} and ${from} and shipment is null and not exists(select 1 from operations where order_id=orders.id) returning id`,
      tx,
    );
    if (changed.length)
      await tx.execute(
        sql`update variants v set stock=stock+i.qty from order_items i where i.id=${id} and i.sku=v.sku`,
      );
    else if (status === "Cancelled") throw Error("Check order status");
  });
}
export async function checkPayment(o: { id: string; payment: string; total: number }, unpaid: "Expired" | "Failed") {
  // No checkout session was exposed until the provider ID was persisted.
  if (!o.payment) {
    await release(o.id, unpaid);
    return;
  }
  const order = await gateway("orders/" + o.payment);
  if (
    order.id !== o.payment ||
    order.currency !== "INR" ||
    order.amount !== o.total ||
    order.receipt !== o.id
  ) {
    console.warn("Provider order mismatch");
    return;
  }
  if (
    (order.status === "paid" && order.amount_paid === o.total) ||
    order.status === "attempted"
  ) {
    const payments = await gateway("orders/" + o.payment + "/payments");
    const p = (payments.items ?? []).find((item: unknown) => {
      const r = capture.safeParse(item);
      return (
        r.success &&
        r.data.order_id === o.payment &&
        r.data.amount === o.total
      );
    });
    if (p) await reconcile(p);
    else if (order.status === "attempted") {
      if (
        order.amount_paid === 0 &&
        payments.items?.length &&
        payments.items.length === order.attempts &&
        payments.items.every(
          (p: { order_id: string; status: string; captured: boolean }) =>
            p.order_id === o.payment &&
            p.status === "failed" &&
            p.captured === false,
        )
      )
        await release(o.id, unpaid);
      else
        await db().execute(
          sql`update orders set status='Payment review' where id=${o.id} and status='Pending'`,
        );
    } else console.warn("Capture needs review");
  } else if (order.status === "created" && order.amount_paid === 0)
    await release(o.id, unpaid);
}

export async function processJobs() {
  let failure: unknown;
  await db().execute(sql`delete from request_limits where expires<now()`);
  for (const o of await rows<{ id: string; payment: string; total: number }>(
    sql`select id,payment,total from orders where status in ('Pending','Payment review') and created<now()-interval '30 minutes' order by checked_at nulls first,created,id limit 20`,
  )) {
    try {
      await db().execute(
        sql`update orders set checked_at=now() where id=${o.id}`,
      );
      await checkPayment(o, "Expired");
    } catch (error) {
      failure ??= error;
    }
  }
  if (process.env.RESEND_KEY && !demo) await sendReceipts();
  if (failure) throw failure;
}
async function sendReceipts() {
  let failure: unknown;
  await db().transaction(async (tx) => {
    const jobs = await rows<{
      id: string;
      details: InvoiceDetails;
      created: Date;
      data: { email: string; id: string };
      status: string;
    }>(
      sql`select j.id,j.data,o.status,o.details,o.created from jobs j join orders o on o.id::text=j.data->>'id' where not j.done and o.status in ('Confirmed','Paid','Packed','Dispatched','Delivered') limit 10 for update of j skip locked`,
      tx,
    );
    for (const j of jobs) {
      try {
        await mail(
          j.data.email,
          "KESARVAN order " + j.data.id,
          "Thank you for your order. Your reference is " +
            j.data.id +
            ". Status is " +
            j.status +
            ". Track it at " +
            process.env.BETTER_AUTH_URL +
            "/track-order" +
            "\n\n" +
            invoiceText(j.details, j.created),
        );
      } catch (error) {
        failure ??= error;
        continue;
      }
      await tx.execute(sql`update jobs set done=true where id=${j.id}`);
    }
  });
  if (failure) throw failure;
}
type Address = {
  name: string;
  address: string;
  city: string;
  pin: string;
  state: string;
  email: string;
  phone: string;
  method: string;
  discount: number;
  shipping: number;
  subtotal: number;
};
export async function handleOrder(action: string, id: string, uid: string) {
  if (action === "cancel") return release(id, "Cancelled");
  if (demo || !["refund", "dispatch"].includes(action)) throw Error();
  // Commit a claim before external I/O. Ambiguous outcomes require manual reconciliation.
  const claim = await db().transaction(async (tx) => {
    const [o] = await rows(
      sql`select status,shipment,payment from orders where id=${id} for update`,
      tx,
    );
    if (
      !o ||
      (action === "refund"
        ? !o.payment || !["Paid", "Delivered"].includes(o.status)
        : o.shipment || !["Paid", "Confirmed", "Packed"].includes(o.status))
    )
      throw Error();
    return rows(
      sql`insert into operations(order_id,action) select ${id},${action} where not exists(select 1 from operations where order_id=${id} and not completed) on conflict do nothing returning order_id`,
      tx,
    );
  });
  if (!claim.length) throw Error();
  await db().transaction(async (tx) => {
    const [o] = await rows<{
      details: Address;
      total: number;
      payment: string;
      created: Date;
      shipment: string;
      status: string;
    }>(sql`select * from orders where id=${id} for update`, tx);
    if (action === "refund") {
      if (!o.payment || !["Paid", "Delivered"].includes(o.status))
        throw Error();
      const payments = await gateway("orders/" + o.payment + "/payments");
      const p = payments.items.find((item: unknown) => {
        const r = capture.safeParse(item);
        return (
          r.success &&
          r.data.order_id === o.payment &&
          r.data.amount === o.total
        );
      });
      if (!p) throw Error();
      const refund = await gateway("payments/" + p.id + "/refund", {
        amount: o.total,
        receipt: id,
      });
      if (!refund.id) throw Error();
      await tx.execute(
        sql`update orders set status=${refund.status === "processed" ? "Refunded" : "Refund pending"} where id=${id}`,
      );
      await tx.execute(
        sql`insert into records values(${uid},'refund',${JSON.stringify({ id, refund: refund.id })},now())`,
      );
    } else {
      if (o.shipment || !["Paid", "Confirmed", "Packed"].includes(o.status))
        throw Error();
      const d = o.details;
      const lines = await rows<{
        sku: string;
        qty: number;
        snapshot: { name: string; price: number; grams: number };
      }>(sql`select * from order_items where id=${id}`, tx);
      const result = await ship("orders/create/adhoc", {
        order_id: id,
        order_date: new Date(o.created)
          .toISOString()
          .slice(0, 16)
          .replace("T", " "),
        pickup_location: process.env.PICKUP_LOCATION,
        billing_customer_name: d.name,
        billing_last_name: "",
        billing_address: d.address,
        billing_city: d.city,
        billing_pincode: d.pin,
        billing_state: d.state,
        billing_country: "India",
        billing_email: d.email,
        billing_phone: d.phone,
        shipping_is_billing: true,
        order_items: lines.map((i) => ({
          name: i.snapshot.name,
          sku: i.sku,
          units: i.qty,
          selling_price: i.snapshot.price / 100,
        })),
        payment_method: d.method === "cod" ? "COD" : "Prepaid",
        shipping_charges: d.shipping / 100,
        total_discount: d.discount / 100,
        sub_total: d.subtotal / 100,
        length: Number(process.env.BOX_LENGTH),
        breadth: Number(process.env.BOX_WIDTH),
        height: Number(process.env.BOX_HEIGHT),
        weight:
          lines.reduce((n, i) => n + i.qty * i.snapshot.grams, 0) / 1000 +
          Number(process.env.PACKAGING_KG),
      });
      if (!result.shipment_id) throw Error();
      await tx.execute(
        sql`update orders set shipment=${String(result.shipment_id)},status='Packed' where id=${id}`,
      );
    }
    await tx.execute(
      sql`update operations set completed=true where order_id=${id} and action=${action}`,
    );
    await tx.execute(
      sql`insert into records(uid,kind,data) values(${uid},'audit',${JSON.stringify({ action, id })})`,
    );
  });
}
