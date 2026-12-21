import Link from "next/link";
import { viewer } from "@/lib/auth";
import { can } from "@/lib/commerce";
import { catalog, cms, rows } from "@/lib/db";
import { sql } from "drizzle-orm";
import { redirect, notFound } from "next/navigation";
import { Form } from "../forms";
import { money } from "@/lib/data";
export const metadata = { title: "Administration", robots: { index: false } };
export default async function Admin() {
  const u = await viewer();
  if (!u) redirect("/login");
  if (!u.role) notFound();
  const orders = can(u.role, "support")
    ? await rows(
        sql`select *, (select jsonb_agg(to_jsonb(i)) from order_items i where i.id=orders.id) as lines from orders order by created desc limit 100`,
      )
    : [];
  const products = can(u.role, "inventory") ? await catalog(true) : [];
  const c = await cms();
  return (
    <main className="admin">
      <Link href="/">← Storefront</Link>
      <h1>Store operations</h1>
      {u.role} · {u.email}
      {can(u.role, "support") && (
        <>
          <h2>Recent orders</h2>
          <p>
            {orders.length} orders ·{" "}
            {money(
              orders
                .filter((o) => ["Paid", "Delivered"].includes(o.status))
                .reduce((n, o) => n + Number(o.total), 0),
            )}{" "}
            paid or delivered
          </p>
          {orders.map((o) => (
            <details key={o.id}>
              <summary>
                {o.email} · {money(+o.total)} · {o.status}
              </summary>
              <pre>
                {JSON.stringify(o.details, null, 2)}
                {JSON.stringify(o.lines)}
              </pre>
              <Form
                action="status"
                fields={["shipment"]}
                data={{ id: o.id }}
                refresh
              >
                <select name="status">
                  <option>Packed</option>
                  <option>Dispatched</option>
                  <option>Delivered</option>
                </select>
              </Form>
              {can(u.role, "store") &&
                o.status === "Confirmed" &&
                !o.shipment && (
                  <Form
                    action="cancel"
                    label="Cancel COD and release stock"
                    data={{ id: o.id }}
                    refresh
                  />
                )}
              {can(u.role, "store") &&
                process.env.SHIPROCKET_TOKEN &&
                !o.shipment &&
                ["Confirmed", "Paid", "Packed"].includes(o.status) && (
                  <Form
                    action="dispatch"
                    label="Create Shiprocket shipment"
                    data={{ id: o.id }}
                    refresh
                  />
                )}
              {can(u.role, "admin") &&
                o.payment &&
                ["Paid", "Delivered"].includes(o.status) && (
                  <Form
                    action="refund"
                    data={{ id: o.id }}
                    label="Issue full refund"
                    refresh
                  >
                    <label>
                      <input type="checkbox" required /> Confirm full refund
                    </label>
                  </Form>
                )}
            </details>
          ))}
          <h2>Reviews</h2>
          {(await rows(sql`select * from reviews`)).map((r) => (
            <Form
              key={r.uid + r.product}
              action="approve"
              data={{ uid: r.uid, product: r.product, approved: !r.approved }}
              label={r.approved ? "Hide" : "Publish"}
              refresh
            >
              {r.product} · {r.message}
            </Form>
          ))}
          <h2>Customer requests</h2>
          {(
            await rows(
              sql`select * from records where kind='enquiry' order by created desc limit 100`,
            )
          ).map((r, i) => (
            <pre key={i}>{JSON.stringify(r.data, null, 2)}</pre>
          ))}
        </>
      )}
      {!!products.length && <h2>Inventory</h2>}
      {products.map((p) => (
        <details key={p.slug}>
          <summary>
            {p.name} · {p.variants.reduce((a, v) => a + v.stock, 0)} available
          </summary>
          {p.variants.map((v) => (
            <Form
              key={v.sku}
              action="variant"
              data={{ sku: v.sku }}
              fields={["price", "stock"]}
              defaults={{ price: String(v.price), stock: String(v.stock) }}
              refresh
            >
              {v.sku} · prices in paise
            </Form>
          ))}
          {can(u.role, "store") && (
            <Form
              action="product"
              fields={["product"]}
              defaults={{ product: JSON.stringify(p, null, 2) }}
              refresh
            />
          )}
        </details>
      ))}
      {can(u.role, "store") && (
        <>
          <details>
            <summary>Create product</summary>
            <p>
              Place photos under public/products before deploying. Set image to
              a path such as /products/kaju.webp.
            </p>
            <Form
              action="product"
              fields={["product"]}
              defaults={{
                product: JSON.stringify(
                  {
                    category: 0,
                    image: "",
                    description: "",
                    ingredients: "",
                    allergens: "",
                    storage: "",
                    life: "",
                    slug: "",
                    name: "",
                    published: false,
                    verified: false,
                    variants: [{ sku: "", price: 10000, stock: 0, grams: 250 }],
                  },
                  null,
                  2,
                ),
              }}
              refresh
            />
          </details>
          <details>
            <summary>Coupons</summary>
            <Form
              action="coupon"
              fields={["code", "percent", "minimum", "expires", "limit"]}
            >
              Minimum in paise · ISO expiry · maximum uses (default 100)
            </Form>
          </details>
        </>
      )}
      {can(u.role, "editor") && (
        <>
          <h2>Content</h2>
          <p>Use a local image path for the hero, such as /hero.webp.</p>
          {Object.entries(c).map(([key, value]) => (
            <details key={key}>
              <summary>{key}</summary>
              <Form
                action="content"
                data={{ key }}
                fields={["value"]}
                defaults={{ value }}
              />
            </details>
          ))}
          <Form
            action="content"
            fields={["key", "value"]}
            label="Add content"
            refresh
          />
        </>
      )}
    </main>
  );
}
export const dynamic = "force-dynamic";
