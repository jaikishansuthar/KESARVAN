import { Analytics } from "./analytics";
import {
  photo,
  brand,
  categories,
  slug,
  festivals,
  nav,
  Product,
  matches,
  money,
  Item,
} from "@/lib/data";
import { catalog, cms, demo, rows } from "@/lib/db";
import { viewer } from "@/lib/auth";
import { sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import {
  Header,
  Hero,
  Categories,
  Logo,
  Grid,
  Cart,
  Card,
  Gallery,
} from "./store";
import { Form, Checkout, Addresses, Reorder } from "./forms";
import { Gift, Package, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
export const titleFor = (s: string) =>
  s
    .split("/")
    .pop()!
    .replaceAll("-", " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
const policies = [
  "privacy-policy",
  "terms-and-conditions",
  "shipping-policy",
  "refund-policy",
  "cancellation-policy",
];
const links = (paths: string[]) =>
  paths.map((path) => (
    <Link key={path} href={"/" + path}>
      {titleFor(path)}
    </Link>
  ));
function schema(data: object) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          ...data,
        }).replaceAll("<", "\\u003c"),
      }}
    />
  );
}
export async function renderStore(path: string, q: Record<string, string>) {
  const [products, c, u] = await Promise.all([catalog(), cms(), viewer()]);
  const [route, sub, id] = path.split("/");
  const faq = Object.keys(c).filter((k) => k.endsWith("?"));
  const questions = (
    <>
      {faq.map((k) => (
        <details key={k}>
          <summary>{k}</summary>
          {c[k]}
        </details>
      ))}
    </>
  );
  const story = (
    <section className="story reveal">
      <Image
        sizes="(max-width: 740px) 91vw, 43vw"
        width={301}
        height={301}
        loading="lazy"
        src="/hero.webp"
        alt="A brass thali of mithai"
      />
      <div>
        <h2>From the Heart of Bikaner</h2>
        <p>{c.about}</p>
        <Link href="/about">Our Story →</Link>
      </div>
    </section>
  );
  const gift = (
    <section className="story reveal">
      <div>
        <h2>Gifts for every celebration</h2>
        <p>
          Build a personal selection for a birthday, wedding or anniversary. Add
          your note at checkout.
        </p>
        <Link className="btn" href="/build-your-box">
          Build Your Own Box <Gift />
        </Link>
        <p>{links(["corporate-gifting", "bulk-orders"])}</p>
      </div>
      <Image
        sizes="(max-width: 740px) 91vw, 43vw"
        width={301}
        height={301}
        loading="lazy"
        alt="Celebration gift box"
        src="/3.webp"
      />
    </section>
  );
  const fest = (
    <div className="chips">
      {festivals
        .filter(
          (f) =>
            !c["end-" + slug(f)] ||
            Date.parse(c["end-" + slug(f)]) > Date.now(),
        )
        .map((f) => (
          <Link key={f} href={"/collections/" + slug(f)}>
            {f}
          </Link>
        ))}
    </div>
  );
  const reviews = await rows(
    sql`select product,rating,message from reviews where approved order by product`,
  );
  function testimonials(list = reviews) {
    return list.map((r, i) => (
      <blockquote key={i}>
        {r.rating} ★ · Verified purchase ·{" "}
        <Link href={"/product/" + r.product}>{titleFor(r.product)}</Link>
        <p>{r.message}</p>
      </blockquote>
    ));
  }
  const addresses = async () =>
    u
      ? (
          await rows<{ data: string[] }>(
            sql`select data from preferences where uid=${u.id} and kind='address'`,
          )
        )[0]?.data || []
      : [];
  async function body() {
    if (!path)
      return (
        <>
          {schema({
            "@type": "Organization",
            name: brand,
            url: process.env.BETTER_AUTH_URL,
          })}
          {c.headline && c.hero ? <Hero cms={c} /> : <h1>{brand}</h1>}
          <Categories />
          <section className="wrap reveal">
            <h2>Customer Favourites</h2>
            <Grid products={products.slice(0, 4)} />
          </section>
          {story}
          <section className="wrap reveal">
            <h2>Signature Collection</h2>
            <Grid products={products.slice(4, 12)} />
          </section>
          {gift}
          <section className="wrap">
            <h2>Why shop with us?</h2>
            <div className="benefits">
              <span>
                <Gift />
                Personal gift notes
              </span>
              <span>
                <ShoppingBag />
                Choice of weights
              </span>
              <span>
                <Package />
                Order tracking
              </span>
            </div>
            <h2>Festive Collections</h2>
            {fest}
            {!!reviews.length && (
              <>
                <h2>Customer Reviews</h2>
                {testimonials(reviews.slice(0, 4))}
              </>
            )}
            <h2>At the sweet counter</h2>
            <div className="grid">
              {[0, 7, 2, 8].map((i) => (
                <Image
                  sizes="(max-width: 850px) 44vw, 22vw"
                  width={301}
                  height={301}
                  loading="lazy"
                  key={i}
                  src={"/" + i + ".webp"}
                  alt="KESARVAN selection"
                />
              ))}
            </div>
            <h2>Frequently Asked Questions</h2>
            {questions}
          </section>
        </>
      );
    if (route === "product") {
      const p = products.find((p) => "product/" + p.slug === path);
      if (!p) notFound();
      return (
        <div className="wrap">
          {!demo &&
            schema({
              "@type": "Product",
              name: p.name,
              description: p.description,
              image: new URL(photo(p), process.env.BETTER_AUTH_URL).href,
              offers: p.variants.map((v) => ({
                "@type": "Offer",
                sku: v.sku,
                price: v.price / 100,
                priceCurrency: "INR",
                availability:
                  "https://schema.org/" + (v.stock ? "InStock" : "OutOfStock"),
              })),
            })}
          <Link href="/shop">Shop</Link> /{" "}
          <Link href={"/category/" + slug(categories[p.category])}>
            {categories[p.category]}
          </Link>{" "}
          / {p.name}
          <div className="split">
            <Gallery p={p} />
            <div>
              <Card p={p} detail />
              <Form action="pin" fields={["pin"]} label="Check delivery" />
              {c.whatsapp && (
                <a
                  href={
                    "https://wa.me/" +
                    c.whatsapp +
                    "?text=" +
                    encodeURIComponent(p.name)
                  }
                >
                  WhatsApp enquiry
                </a>
              )}
            </div>
          </div>
          <h2>Customer Reviews</h2>
          {testimonials(reviews.filter((r) => r.product === p.slug))}
          {u ? (
            <Form
              action="review"
              data={{ product: p.slug }}
              fields={["message"]}
              label="Submit purchase review"
            >
              <select aria-label="Stars" name="rating">
                {[5, 4, 3, 2, 1].map((i) => (
                  <option key={i} value={i}>
                    {i} ★
                  </option>
                ))}
              </select>
            </Form>
          ) : (
            <Link href="/login">Sign in to review a delivered purchase</Link>
          )}
          <h2>You may also like</h2>
          <Grid
            products={products.filter((a) => a.slug !== p.slug).slice(0, 4)}
          />
        </div>
      );
    }
    let title = titleFor(path);
    async function inner() {
      const group: Record<string, number[]> = {
        sweets: [0, 2, 5, 6, 10],
        namkeen: [1, 7],
        "dry-fruits": [4],
        "gift-hampers": [3],
        "festive-specials": [11, 3],
      };
      if (route === "category") {
        const i = categories.findIndex((k) => "category/" + slug(k) === path);
        if (i < 0) notFound();
        group[path] = [i];
        title = categories[i];
      }
      if (route === "collections") {
        if (!festivals.some((f) => "collections/" + slug(f) === path))
          notFound();
        group[path] = [11, 3];
      }
      if (
        Object.hasOwn(group, path) ||
        ["shop", "search", "build-your-box", "wishlist"].includes(path)
      ) {
        let list = products.filter(
          (p) =>
            (!group[path] || group[path].includes(p.category)) &&
            (!q.q || matches(p, String(q.q))) &&
            (!q.cat || p.category === +q.cat) &&
            p.variants.some(
              (v) =>
                (!q.weight || +q.weight === v.grams) &&
                (!q.available || v.stock) &&
                (!q.max || v.price <= +q.max * 100),
            ),
        );
        const price = (p: Product) => p.variants[0].price;
        if (q.sort === "low" || q.sort === "high")
          list = list.sort(
            (a, b) => (price(a) - price(b)) * (q.sort === "low" ? 1 : -1),
          );
        if (q.sort === "rating") list.sort((a, b) => b.rating - a.rating);
        if (q.sort === "new") list.reverse();
        return (
          <>
            {path === "gift-hampers" && gift}
            {path === "festive-specials" && fest}
            {path === "build-your-box" && (
              <p>
                Select items for one gift order. Add your message at checkout.
              </p>
            )}
            {path !== "wishlist" && (
              <form className="filters">
                <input
                  name="q"
                  placeholder="Search products"
                  aria-label="Search"
                  defaultValue={q.q}
                />
                <select name="cat" aria-label="Category" defaultValue={q.cat}>
                  <option value="">All categories</option>
                  {categories.map((k, i) => (
                    <option key={k} value={i}>
                      {k}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Weight"
                  name="weight"
                  defaultValue={q.weight}
                >
                  <option value="">All weights</option>
                  {[250, 500, 1000, 2000].map((w) => (
                    <option key={w} value={w}>
                      {w} g
                    </option>
                  ))}
                </select>
                <input
                  name="max"
                  type="number"
                  placeholder="Max ₹"
                  defaultValue={q.max}
                />
                <select name="sort" aria-label="Sort" defaultValue={q.sort}>
                  <option value="">Featured</option>
                  <option value="low">Price ↑</option>
                  <option value="high">Price ↓</option>
                  <option value="rating">Rating</option>
                  <option value="new">Newest</option>
                </select>
                <label>
                  <input
                    type="checkbox"
                    name="available"
                    defaultChecked={!!q.available}
                  />{" "}
                  In stock
                </label>
                <button className="btn">Apply</button>
              </form>
            )}
            <Grid products={list} mode={path} />
          </>
        );
      }
      if (path === "cart") return <Cart products={products} />;
      if (path === "checkout")
        return (
          <Checkout
            products={products}
            addresses={await addresses()}
            email={u?.email || ""}
            online={
              !!(
                process.env.RAZOR_KEY &&
                process.env.RAZOR_SECRET &&
                process.env.RAZOR_WEBHOOK_SECRET &&
                (!demo || process.env.RAZOR_KEY.startsWith("rzp_test_"))
              )
            }
          />
        );
      if (path === "order/success")
        return (
          <>
            <p>Order reference {q.id}</p>
            <Link href="/track-order">Check order status →</Link>
          </>
        );
      if (path === "order/failed")
        return (
          <p>
            Payment could not be confirmed. {links(["track-order", "contact"])}
          </p>
        );
      if (path === "track-order")
        return (
          <Form action="track" fields={["id", "email"]} label="Track order" />
        );
      if (["login", "register", "forgot-password"].includes(path)) {
        const action =
          path === "forgot-password" ? (q.token ? "reset" : "forgot") : path;
        return (
          <>
            <Form
              action={action}
              data={q.token ? { token: q.token } : {}}
              fields={
                action === "reset"
                  ? ["newPassword"]
                  : action === "forgot"
                    ? ["email"]
                    : action === "register"
                      ? ["name", "email", "password"]
                      : ["email", "password"]
              }
              label={action === "reset" ? "Change password" : title}
            />
            <p>Passwords require at least 10 characters.</p>
            {links(
              ["login", "register", "forgot-password"].filter(
                (a) => a !== path,
              ),
            )}
          </>
        );
      }
      if (route === "account") {
        if (!u) redirect("/login");
        const menu = (
          <div className="chips">
            {links([
              "account/orders",
              "account/addresses",
              "account/profile",
              "wishlist",
            ])}
            {u.role && links(["admin"])}
          </div>
        );
        if (!sub)
          return (
            <>
              <p>
                {u.name} · {u.email}
              </p>
              {menu}
              <Form action="logout" label="Sign out" />
            </>
          );
        if (path === "account/addresses")
          return (
            <>
              {menu}
              <Addresses saved={await addresses()} />
            </>
          );
        if (path === "account/profile")
          return (
            <>
              {menu}
              <Form
                action="profile"
                fields={["name"]}
                defaults={{ name: u.name }}
              />
              <Form
                action="password"
                fields={["currentPassword", "newPassword"]}
                label="Change password"
              />
            </>
          );
        if (sub === "orders") {
          const orders = await rows<{
            id: string;
            total: number;
            status: string;
            lines: (Item & { name: string })[];
          }>(
            sql`select id,total,status,(select jsonb_agg(jsonb_build_object('sku',sku,'qty',qty,'name',snapshot->>'name')) from order_items i where i.id=o.id) lines from orders o where uid=${u.id} and (${id || ""}='' or id::text=${id || ""}) order by created desc`,
          );
          if (id && !orders.length) notFound();
          return (
            <>
              {menu}
              {!orders.length && "No orders yet."}
              {orders.map((o) => (
                <section key={o.id}>
                  <Link href={"/account/orders/" + o.id}>
                    {o.id} · {money(o.total)} · {o.status}
                  </Link>
                  {id && (
                    <>
                      {o.lines.map((l) => (
                        <p key={l.sku}>
                          {l.qty} × {l.name} ({l.sku})
                        </p>
                      ))}
                      <Reorder items={o.lines} />
                      <Form
                        action="enquiry"
                        data={{ email: u.email, topic: o.id }}
                        fields={["message"]}
                        label="Request cancellation or refund"
                      />
                    </>
                  )}
                </section>
              ))}
            </>
          );
        }
      }
      if (path === "about") return story;
      if (path === "faq") return questions;
      if (policies.includes(path))
        return <p>{c[path] || "Please contact the shop for details."}</p>;
      if (path === "store-locator")
        return c.location ? (
          <a
            href={
              "https://maps.google.com/?q=" + encodeURIComponent(c.location)
            }
          >
            {c.location} · Directions
          </a>
        ) : (
          <p>No verified locations listed.</p>
        );
      if (["contact", "corporate-gifting", "bulk-orders"].includes(path))
        return (
          <>
            {c.contact}
            <Form
              action="enquiry"
              data={{ topic: path }}
              fields={["email", "message"]}
              label="Send enquiry"
            />
          </>
        );
      notFound();
    }
    const inside = await inner();
    return (
      <div className="wrap page">
        <h1>{title}</h1>
        {inside}
      </div>
    );
  }
  return (
    <>
      <Header signed={!!u} products={products} announcement={c.announcement} />
      <main id="main">
        {demo && path && (
          <div className="demo">
            Demo store · Illustrative photography and unverified product data ·
            No dispatch
          </div>
        )}
        {await body()}
      </main>
      <footer>
        <div>
          <Logo />
          <p>
            {demo
              ? "Development preview · Sample products and generated photography."
              : c.contact}
          </p>
        </div>
        <div>
          <strong>Shop</strong>
          {links(Object.values(nav).slice(0, 6))}
        </div>
        <div>
          <strong>Help</strong>
          {links(["contact", "track-order", "faq", "store-locator", "about"])}
        </div>
        <div>
          <strong>Policies</strong>
          {(process.env.GA_ID || process.env.CLARITY_ID) && (
            <Analytics
              ga={process.env.GA_ID}
              clarity={process.env.CLARITY_ID}
            />
          )}
          {links(policies)}
        </div>
        <div>
          <strong>Sweet updates</strong>
          <Form action="newsletter" fields={["email"]} label="Subscribe">
            <label>
              <input type="checkbox" name="consent" required /> I agree to
              receive offers
            </label>
          </Form>
        </div>
      </footer>
    </>
  );
}
