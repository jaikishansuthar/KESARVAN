import { reconcile } from "@/lib/payment";
import { createHmac } from "node:crypto";
import { localImage } from "@/lib/data";
import { sql } from "drizzle-orm";
import { db, rows, demo } from "@/lib/db";
import { viewer } from "@/lib/auth";
import { can, totals, valid } from "@/lib/commerce";
import { gateway, ship } from "@/lib/providers";
import { z } from "zod";
const json = Response.json;
const items = z
  .array(
    z.strictObject({
      sku: z.string().min(1).max(80),
      qty: z.number().int().min(1).max(50),
    }),
  )
  .max(100)
  .refine((lines) => new Set(lines.map((i) => i.sku)).size === lines.length);
const email = z.email().max(200),
  pin = z.string().regex(/^[1-9]\d{5}$/),
  str = z.string().trim().min(1).max(500);
const rates = new Map<string, number>();
export async function GET() {
  const u = await viewer();
  return json(
    u
      ? (
          await rows(
            sql`select data from preferences where uid=${u.id} and kind='bag'`,
          )
        )[0]?.data || {}
      : {},
  );
}
async function delivery(code: string, weight: number, cod: boolean) {
  pin.parse(code);
  if (demo) return "Demo delivery · 3–6 days";
  const r = await ship(
    "courier/serviceability/?pickup_postcode=" +
      process.env.PICKUP_PIN +
      "&delivery_postcode=" +
      code +
      "&weight=" +
      weight +
      "&cod=" +
      Number(cod),
  );
  const c = r.data?.available_courier_companies?.[0];
  if (!c) throw Error("Delivery unavailable");
  return "Estimated delivery " + c.etd;
}
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("origin") !==
        new URL(process.env.BETTER_AUTH_URL || req.url).origin ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return json({ error: "Invalid origin" }, { status: 403 });
    const ip = req.headers.get("x-real-ip") || "local",
      bucket = ip + Math.floor(Date.now() / 60000);
    if (rates.size > 10000) rates.clear();
    rates.set(bucket, (rates.get(bucket) || 0) + 1);
    if (rates.get(bucket)! > 100)
      return json({ error: "Try again later" }, { status: 429 });
    const raw = await req.text();
    if (raw.length > 50000) throw Error();
    const b = JSON.parse(raw),
      u = await viewer(),
      uid = u?.id || null,
      a = b.action;
    const run = async (s: ReturnType<typeof sql>) => {
      await db().execute(s);
      return json({ message: "Saved" });
    };
    if (a === "pin") return json({ message: await delivery(b.pin, 1, false) });
    if (a === "newsletter" || a === "enquiry") {
      const data = {
        email: email.parse(b.email),
        message:
          a === "newsletter"
            ? z.literal(true).parse(b.consent)
            : str.parse(b.message),
        topic: b.topic,
      };
      return run(
        sql`insert into records(uid,kind,data) values(${uid},${a},${JSON.stringify(data)})`,
      );
    }
    if (a === "track") {
      const o = (
        await rows(
          sql`select status,shipment from orders where id=${z.uuid().parse(b.id)} and email=${email.parse(b.email).toLowerCase()}`,
        )
      )[0];
      return json({
        message: o ? [o.status, o.shipment].join(" ") : "Order not found",
      });
    }
    if (a === "verify") {
      const [o] = await rows(
        sql`select payment from orders where id=${z.uuid().parse(b.id)} and uid is not distinct from ${uid}::text`,
      );
      const pid = z
        .string()
        .regex(/^pay_[a-zA-Z0-9]+$/)
        .parse(b.payment);
      if (
        !o?.payment ||
        o.payment !== b.order ||
        !valid(
          o.payment + "|" + pid,
          b.signature,
          process.env.RAZOR_SECRET || "",
        )
      )
        throw Error();
      const p = await gateway("payments/" + pid);
      if (p.id !== pid || p.order_id !== o.payment || !(await reconcile(p)))
        throw Error("Awaiting capture");
      return json({ message: "Payment checked" });
    }
    if (a === "quote" || a === "order") {
      const base = {
        id: z.uuid(),
        items: items.min(1),
        code: z.string().max(60),
        action: z.enum(["quote", "order"]),
      };
      if (a === "quote") z.strictObject(base).parse(b);
      const lines = items
        .min(1)
        .parse(b.items)
        .sort((x, y) => x.sku.localeCompare(y.sku));
      if (new Set(lines.map((i) => i.sku)).size !== lines.length) throw Error();
      const online = b.method === "online";
      if (
        online &&
        (!(
          process.env.RAZOR_KEY &&
          process.env.RAZOR_SECRET &&
          process.env.RAZOR_WEBHOOK_SECRET
        ) ||
          (demo && !process.env.RAZOR_KEY.startsWith("rzp_test_")))
      )
        throw Error();
      const id = z.uuid().parse(b.id);
      const result = await db().transaction(async (tx) => {
        if (a === "order") {
          const fingerprint = createHmac(
            "sha256",
            process.env.BETTER_AUTH_SECRET!,
          )
            .update(JSON.stringify(["order", uid, b]))
            .digest("hex");
          const claim = await rows(
            sql`insert into checkout_requests(id,fingerprint) values(${id},${fingerprint}) on conflict do nothing returning id`,
            tx,
          );
          if (!claim.length) {
            const [previous] = await rows(
              sql`select response from checkout_requests where id=${id} and fingerprint=${fingerprint}`,
              tx,
            );
            if (!previous?.response) throw Error();
            return previous.response;
          }
        }
        let subtotal = 0,
          weight = 0,
          percent = 0;
        const snapshots = [];
        for (const l of lines) {
          const v = (
            await rows(
              sql`select v.*,p.data->>'name' as name from variants v join products p on p.slug=v.product where sku=${l.sku} and published and (verified or ${demo}) and stock>=${l.qty} for update of v`,
              tx,
            )
          )[0];
          if (!v) throw Error("Insufficient stock");
          subtotal += Number(v.price) * l.qty;
          weight += Number(v.grams) * l.qty;
          snapshots.push({ ...l, v });
        }
        if (b.code) {
          const c = (
            await rows(
              sql`select percent,max_uses from coupons where code=${str.parse(b.code).toUpperCase()} and minimum<=${subtotal} and (expires is null or expires>now()) for update`,
              tx,
            )
          )[0];
          if (!c) throw Error("Coupon not applicable");
          const [usage] = await rows(
            sql`select count(*) as used from redemptions where code=${b.code.trim().toUpperCase()}`,
            tx,
          );
          if (Number(usage.used) >= Number(c.max_uses))
            throw Error("Coupon not applicable");
          percent = Number(c.percent);
        }
        const quote = totals(subtotal, percent);
        const token = createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
          .update(JSON.stringify(["quote", uid, id, lines, b.code, quote]))
          .digest("hex");
        if (a === "quote") return { ...quote, token };
        if (b.token !== token) throw Error("Total changed");
        const details = z
          .strictObject({
            ...base,
            token: z.string(),
            name: str,
            email,
            phone: z.string().regex(/^[6-9]\d{9}$/),
            address: str,
            city: str,
            state: str,
            pin,
            method: z.enum(["cod", "online"]),
            gift: z.string().max(400),
            code: z.string().max(60),
          })
          .parse(b);
        const {
          name,
          email: contact,
          phone,
          address,
          city,
          state,
          pin: postcode,
          method,
          gift,
          code,
        } = details;
        await delivery(details.pin, weight / 1000, !online);
        await tx.execute(
          sql`insert into orders(id,uid,email,details,total,status) values(${id},${uid},${details.email.toLowerCase()},${JSON.stringify({ name, email: contact, phone, address, city, state, pin: postcode, method, gift, code, ...quote })},${quote.total},${online ? "Pending" : "Confirmed"})`,
        );
        if (code)
          await tx.execute(
            sql`insert into redemptions values(${id},${code.trim().toUpperCase()})`,
          );
        for (const { sku, qty, v } of snapshots) {
          await tx.execute(
            sql`update variants set stock=stock-${qty} where sku=${sku}`,
          );
          await tx.execute(
            sql`insert into order_items values(${id},${sku},${qty},${JSON.stringify(v)})`,
          );
        }
        await tx.execute(
          sql`insert into jobs(kind,data) values('receipt',${JSON.stringify({ id, email: details.email })})`,
        );
        const response: Record<string, unknown> = { ...quote };
        if (online) {
          const order = await gateway("orders", {
            amount: quote.total,
            currency: "INR",
            receipt: id,
          });
          if (
            !/^order_[a-zA-Z0-9]+$/.test(order.id) ||
            order.amount !== quote.total ||
            order.currency !== "INR" ||
            order.receipt !== id
          )
            throw Error();
          await tx.execute(
            sql`update orders set payment=${order.id} where id=${id}`,
          );
          Object.assign(response, {
            order: order.id,
            key: process.env.RAZOR_KEY,
          });
        }
        await tx.execute(
          sql`update checkout_requests set response=${JSON.stringify(response)} where id=${id}`,
        );
        return response;
      });
      return json(result);
    }
    if (!u) return json({ error: "Sign in required" }, { status: 401 });
    if (a === "address" || a === "bag") {
      if (a === "bag") {
        const lines = items.parse(b.items);
        for (const l of lines)
          if (
            !(
              await rows(
                sql`select 1 from variants v join products p on p.slug=v.product where v.sku=${l.sku} and v.stock>=${l.qty} and published and (verified or ${demo})`,
              )
            ).length
          )
            throw Error("Insufficient stock");
      }
      const data =
        a === "bag"
          ? {
              items: items.parse(b.items),
              wish: z.array(str).max(200).parse(b.wish),
            }
          : z.array(str).max(12).parse(b.address);
      return run(
        sql`insert into preferences values(${uid},${a},${JSON.stringify(data)}) on conflict(uid,kind) do update set data=excluded.data`,
      );
    }
    if (a === "review") {
      const found = await rows(
        sql`select 1 from orders join order_items using(id) where uid=${uid} and snapshot->>'product'=${str.parse(b.product)} and status='Delivered'`,
      );
      if (!found.length) throw Error("Delivered purchase required");
      return run(
        sql`insert into reviews(uid,product,rating,message) values(${uid},${b.product},${z.coerce.number().int().min(1).max(5).parse(b.rating)},${str.parse(b.message)})`,
      );
    }
    if (
      ["cancel", "dispatch", "refund"].includes(a) &&
      can(u.role, a === "refund" ? "admin" : "store")
    ) {
      const { handleOrder } = await import("@/lib/operations");
      await handleOrder(a, z.uuid().parse(b.id), u.id);
      return json({ message: "Processed" });
    }
    const scope: Record<string, string> = {
      content: "editor",
      variant: "inventory",
      product: "store",
      status: "support",
      coupon: "store",
      approve: "support",
    };
    if (!Object.hasOwn(scope, a) || !can(u.role, scope[a]))
      return json({ error: "Forbidden" }, { status: 403 });
    await db().transaction(async (tx) => {
      if (a === "content" && b.key === "hero")
        z.string().regex(localImage).parse(b.value);
      if (a === "content")
        await tx.execute(
          sql`insert into content values(${str.regex(/^(?:[\w-]+|.+\?)$/).parse(b.key)},${z.string().max(12000).parse(b.value)}) on conflict(key) do update set value=excluded.value`,
        );
      if (a === "coupon")
        await tx.execute(
          sql`insert into coupons(code,percent,minimum,expires,max_uses) values(${str.max(60).parse(b.code).toUpperCase()},${z.coerce.number().int().min(1).max(100).parse(b.percent)},${z.coerce.number().int().nonnegative().parse(b.minimum)},${b.expires ? z.iso.datetime({ offset: true }).parse(b.expires) : null},${z.coerce
            .number()
            .int()
            .positive()
            .parse(
              b.limit || 100,
            )}) on conflict(code) do update set percent=excluded.percent,minimum=excluded.minimum,expires=excluded.expires,max_uses=case when ${!!b.limit} then excluded.max_uses else coupons.max_uses end`,
        );
      if (a === "approve")
        await tx.execute(
          sql`update reviews set approved=${!!b.approved} where uid=${b.uid} and product=${b.product}`,
        );
      if (a === "status") {
        const status = z
          .enum(["Packed", "Dispatched", "Delivered"])
          .parse(b.status);
        const shipment = b.shipment ? str.parse(b.shipment) : null;
        const changed = await rows(
          sql`update orders set status=${status},shipment=coalesce(shipment,${shipment}::text) where id=${z.uuid().parse(b.id)} and ((status in ('Confirmed','Paid') and ${status}='Packed') or (status='Packed' and ${status}='Dispatched') or (status='Dispatched' and ${status}='Delivered')) and not exists(select 1 from operations where order_id=orders.id and not completed) returning id`,
          tx,
        );
        if (!changed.length) throw Error();
      }
      if (a === "product") {
        const { slug, variants, published, verified, ...data } = z
          .object({
            slug: z.string().regex(/^[a-z0-9-]+$/),
            name: str,
            category: z.number().int().min(0).max(11),
            description: str,
            ingredients: str,
            allergens: str,
            storage: str,
            life: str,
            image: z.union([
              z.number().int().min(0).max(15),
              z.string().regex(localImage),
            ]),
            published: z.boolean(),
            verified: z.boolean(),
            variants: z
              .array(
                z.object({
                  sku: str,
                  grams: z.number().int().positive(),
                  price: z.number().int().positive(),
                  stock: z.number().int().nonnegative(),
                }),
              )
              .min(1),
          })
          .parse(b.product);
        if (
          !demo &&
          published &&
          (!verified ||
            typeof data.image !== "string" ||
            /unverified/i.test(JSON.stringify(data)))
        )
          throw Error("Verification required");
        await tx.execute(
          sql`insert into products values(${slug},${JSON.stringify(data)},${published},${verified}) on conflict(slug) do update set data=excluded.data,published=excluded.published,verified=excluded.verified`,
        );
        for (const v of variants)
          await tx.execute(
            sql`insert into variants values(${v.sku},${slug},${v.grams},${v.price},${v.stock}) on conflict(sku) do update set grams=excluded.grams,price=excluded.price,stock=excluded.stock where variants.product=excluded.product`,
          );
      }
      if (a === "variant")
        await tx.execute(
          sql`update variants set stock=${z.coerce.number().int().nonnegative().parse(b.stock)}, price=${z.coerce.number().int().positive().parse(b.price)} where sku=${str.parse(b.sku)}`,
        );
      await tx.execute(
        sql`insert into records(uid,kind,data) values(${uid},'audit',${JSON.stringify({ action: a, key: b.key || b.id || b.sku || b.product?.slug })})`,
      );
    });
    return json({ message: "Saved" });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return json(
      {
        error:
          /^(Total changed|Insufficient stock|Verification required|Awaiting capture|Delivery unavailable|Coupon not applicable|Delivered purchase required)$/.test(
            msg,
          )
            ? msg
            : "Unable to save. Check details and try again.",
      },
      { status: 400 },
    );
  }
}
