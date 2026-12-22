import { razorpay } from "@/lib/razorpay";
import { invoiceText, type InvoiceDetails } from "@/lib/invoice";
import { links, policies, titleFor } from "@/components/layout/navigation";
import {
  photo,
  brand,
  categories,
  slug,
  festivals,
  Product,
  matches,
  money,
  Item,
  type SavedAddress,
} from "@/lib/data";
import { demo, rows } from "@/lib/db";
import { getStorefront } from "@/lib/storefront";
import { sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { Hero, Categories, Grid, Cart, Card, Gallery } from "./store";
import { orderState } from "@/lib/order-state";
import { Form, Checkout, Addresses, Reorder, ContactForm } from "./forms";
import { Palace } from "@/components/layout/Logo";
import "./contact.css";
import {
  Gift,
  Package,
  ShoppingBag,
  Heart,
  MapPin,
  UserRound,
  LayoutGrid,
  ChevronRight,
  Settings,
  CircleHelp,
  MessageCircle,
} from "lucide-react";
import "./account.css";
import Image from "next/image";
import Link from "@/components/layout/StoreLink";
const accountLinks = [
  ["/account/orders", "Orders", Package, "View purchases and reorder items"],
  [
    "/account/addresses",
    "Addresses",
    MapPin,
    "Manage saved delivery addresses",
  ],
  ["/account/profile", "Profile", UserRound, "Update your name or password"],
  ["/wishlist", "Wishlist", Heart, "Browse your saved favourites"],
] as const;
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
  const { products, content: c, user: u } = await getStorefront();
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
        src="/hero2.webp"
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
          await rows<{ data: SavedAddress[] }>(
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
        const requested = Number(q.page);
        const start = Number.isSafeInteger(requested)
          ? 12 *
            Math.max(0, Math.min(requested, Math.ceil(list.length / 12)) - 1)
          : 0;
        return (
          <>
            {route === "category" &&
              schema({
                "@type": "ItemList",
                name: title,
                itemListElement: list.slice(start, start + 12).map((p, i) => ({
                  "@type": "ListItem",
                  position: start + i + 1,
                  name: p.name,
                  url: new URL(
                    "/product/" + p.slug,
                    process.env.BETTER_AUTH_URL || "http://localhost:3000",
                  ).href,
                })),
              })}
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
            <Grid products={list} mode={path} query={q} />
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
            online={razorpay().enabled}
          />
        );
      if (path === "order/success")
        return (
          <>
            <p>Order reference {q.id}</p>
            <Link href={"/track-order?id=" + encodeURIComponent(q.id || "")}>Check order status →</Link>
          </>
        );
      if (path === "order/failed") {
        const uncertain = q.reason === "unverified";
        title = uncertain ? "Payment status unconfirmed" : "Checkout incomplete";
        return (
          <section>
            <p>{uncertain
              ? "We couldn’t confirm your payment. Check the status before paying again."
              : "Checkout failed. Your items are still in your bag. If you were charged, contact support before retrying."}</p>
            {q.id && <p>Reference {q.id}</p>}
            {uncertain ? (
              <Link className="btn" href={"/track-order?id=" + encodeURIComponent(q.id || "")}>Check order status</Link>
            ) : (
              <Link className="btn" href="/checkout">Return to checkout</Link>
            )}
            <p><Link href="/contact">Contact support</Link></p>
          </section>
        );
      }
      if (path === "track-order")
        return (
          <Form action="track" fields={["id", "email"]} defaults={{ id: q.id || "", email: u?.email || "" }} label="Track order" />
        );
      if (["login", "register", "forgot-password"].includes(path)) {
        if (q.token && path === "forgot-password") title = "Reset password";
        const action =
          path === "forgot-password" ? (q.token ? "reset" : "forgot") : path;
        return (
          <div className="account-access">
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
            {["register", "reset"].includes(action) && (
              <p>Use at least 10 characters for your password.</p>
            )}
            <div>
              {action !== "login" && <Link href="/login">Back to login</Link>}
              {action !== "register" && (
                <Link href="/register">Create an account</Link>
              )}
              {action === "login" && (
                <Link href="/forgot-password">Forgot password?</Link>
              )}
            </div>
          </div>
        );
      }
      if (route === "account") {
        if (!u) redirect("/login");
        if (!sub)
          return (
            <div className="account-shortcuts">
              {accountLinks.map(([href, label, Icon, hint]) => (
                <Link key={href} href={href}>
                  <Icon aria-hidden />
                  <h3>{label}</h3>
                  <span>{hint}</span>
                  <ChevronRight aria-hidden />
                </Link>
              ))}
            </div>
          );
        if (path === "account/addresses")
          return (
            <section>
              <h3>Saved addresses</h3>
              <Addresses saved={await addresses()} email={u.email} />
            </section>
          );
        if (path === "account/profile")
          return (
            <>
              <section>
                <h3>Personal details</h3>
                <Form
                  action="profile"
                  fields={["name"]}
                  label="Save changes"
                  defaults={{ name: u.name }}
                >
                  <label>
                    Email
                    <input readOnly type="email" value={u.email} />
                  </label>
                </Form>
              </section>
              <section>
                <h3>Change password</h3>
                <p>Use at least 10 characters for your new password.</p>
                <Form
                  action="password"
                  fields={["currentPassword", "newPassword"]}
                  label="Change password"
                />
              </section>
            </>
          );
        if (sub === "orders") {
          if (id) title = "Order details";
          const orders = await rows<{
            id: string;
            total: number;
            status: string;
            details: InvoiceDetails & { method?: string };
            created: Date;
            lines: (Item & { name: string })[];
          }>(
            sql`select id,total,status,details,created,(select jsonb_agg(jsonb_build_object('sku',sku,'qty',qty,'name',snapshot->>'name')) from order_items i where i.id=o.id) lines from orders o where uid=${u.id} and (${id || ""}='' or id::text=${id || ""}) order by created desc`,
          );
          if (id && !orders.length) notFound();
          if (id) {
            const state = orderState(orders[0].status);
            if (state.failed || state.review) title = "Checkout details";
          }
          return (
            <>
              {!orders.length && (
                <section>
                  <h3>No orders yet</h3>
                  <p>Your orders will appear here after checkout.</p>
                  <Link className="btn" href="/shop">
                    Explore shop
                  </Link>
                </section>
              )}
              {orders.map((o) => {
                const state = orderState(o.status, o.details.method);
                const attempt = state.failed || state.review;
                return (
                <section key={o.id} className="order-record">
                  <div className="account-order">
                    <strong>{attempt ? "Checkout amount " : "Order total "}{money(o.total)}</strong>
                    <span>{o.status}</span>
                    <small>{new Date(o.created).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} · {attempt ? "Reference" : "Order"} {o.id}</small>
                  </div>
                  {state.message && <p>{state.message}</p>}
                  {!id ? (
                    <Link className="order-link" href={"/account/orders/" + o.id}>
                      {attempt ? "View checkout details" : "View order details"}
                    </Link>
                  ) : (
                    <>
                      {(o.lines || []).map((l) => (
                        <p key={l.sku}>{l.qty} × {l.name} ({l.sku})</p>
                      ))}
                      {o.details.invoice && state.document && (
                        <pre style={{ whiteSpace: "pre-wrap" }}>
                          {invoiceText(o.details, o.created)}
                        </pre>
                      )}
                      <div className="order-actions">
                        {state.failed && <Link className="btn" href="/cart">Review bag</Link>}
                        {(state.document || o.status === "Cancelled") && (
                          <Reorder items={o.lines || []} printable={state.document} />
                        )}
                        {!state.request && <Link className="order-link" href="/contact">Contact support</Link>}
                      </div>
                      {state.request && (
                        <details className="order-request">
                          <summary>Request {state.request}</summary>
                          <p>The shop will review your request. Sending it won’t change your order status.</p>
                          <Form
                            action="enquiry"
                            data={{ email: u.email, topic: "order", orderId: o.id, request: state.request }}
                            fields={["message"]}
                            label={"Send " + state.request + " request"}
                          />
                        </details>
                      )}
                    </>
                  )}
                </section>
                );
              })}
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
      if (
        path === "contact" ||
        path === "corporate-gifting" ||
        path === "bulk-orders"
      ) {
        if (path === "contact") title = "Contact us";
        const whatsapp = c.whatsapp?.replace(/\D/g, "");
        return (
          <div className="contact-layout">
            <section className="contact-help">
              <Palace />
              <h3>How can we help?</h3>
              <p>
                {path === "contact"
                  ? "Ask us about an order, a favourite sweet or a gift you’re planning."
                  : "Tell us what you’re planning, how much you need and when you need it."}
              </p>
              {c.contact && <p>{c.contact}</p>}
              {whatsapp && (
                <a href={"https://wa.me/" + whatsapp}>
                  <MessageCircle />
                  Chat on WhatsApp
                  <ChevronRight />
                </a>
              )}
              {c.location && (
                <Link href="/store-locator">
                  <MapPin />
                  Find our shop
                  <ChevronRight />
                </Link>
              )}
              <Link href="/track-order">
                <Package />
                Track an order
                <ChevronRight />
              </Link>
              <Link href="/faq">
                <CircleHelp />
                Frequently asked questions
                <ChevronRight />
              </Link>
            </section>
            <ContactForm
              key={path}
              initialTopic={path}
              email={u?.email || ""}
            />
          </div>
        );
      }
      notFound();
    }
    const inside = await inner();
    return (
      <div className="wrap page">
        <h1>{title}</h1>
        {route === "account" && u ? (
          <div className="account-layout">
            <div className="account-menu">
              <div className="account-identity">
                <span aria-hidden>
                  {u.name.trim().slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <strong>{u.name}</strong>
                  <small>{u.email}</small>
                </div>
              </div>
              <nav aria-label="My account">
                <Link href="/account" aria-current={!sub ? "page" : undefined}>
                  <LayoutGrid />
                  Overview
                </Link>
                {accountLinks.map(([href, label, Icon]) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={
                      href === "/account/" + sub ? "page" : undefined
                    }
                  >
                    <Icon />
                    {label}
                  </Link>
                ))}
                {u.role && (
                  <Link href="/admin">
                    <Settings />
                    Admin
                  </Link>
                )}
              </nav>
              <Form action="logout" label="Sign out" />
            </div>
            <div className="account-content">{inside}</div>
          </div>
        ) : (
          inside
        )}
      </div>
    );
  }
  return (
    <>
      {demo && path && (
        <div className="demo">
          Demo store · Illustrative photography and unverified product data · No
          dispatch
        </div>
      )}
      {await body()}
    </>
  );
}
