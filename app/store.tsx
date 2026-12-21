"use client";
import { create } from "zustand";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  UserRound,
  X,
  Gift,
  Truck,
  Minus,
  Plus,
  Share2,
} from "lucide-react";
import {
  brand,
  photo,
  matches,
  categories,
  nav,
  slug,
  pics,
  money,
  Product,
  Item,
} from "@/lib/data";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
type State = { items: Item[]; wish: string[]; panel: string };
export const useBag = create<State>(() => ({ items: [], wish: [], panel: "" }));
const set = useBag.setState;
export function change(sku: string, delta: number, open = false) {
  window.gtag?.("event", delta > 0 ? "add_to_cart" : "remove_from_cart", {
    items: [{ item_id: sku, quantity: Math.abs(delta) }],
  });
  const { items, panel } = useBag.getState();
  const qty = (items.find((i) => i.sku === sku)?.qty || 0) + delta;
  set({
    items: [
      ...items.filter((i) => i.sku !== sku),
      { sku, qty: Math.min(50, qty) },
    ].filter((i) => i.qty > 0),
    panel: open ? "Shopping bag" : panel,
  });
}
function toggle(id: string) {
  const { wish } = useBag.getState();
  if (!wish.includes(id))
    window.gtag?.("event", "add_to_wishlist", { items: [{ item_id: id }] });
  set({
    wish: wish.includes(id) ? wish.filter((s) => s !== id) : [...wish, id],
  });
}
export function Logo() {
  return (
    <Link className="logo" href="/">
      <svg
        viewBox="0 0 120 38"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        aria-hidden
      >
        <path d="M1 36h118M10 32h100M20 32V20h20v12m40 0V20h20v12M18 20q0-6 12-10 12 4 12 10m36 0q0-6 12-10 12 4 12 10M30 10V5m60 5V5M43 32V16h34v16M40 16Q40 9 60 4q20 5 20 12M60 4V0M51 32v-8q9-12 18 0v8M26 32v-6q4-6 8 0v6m52 0v-6q4-6 8 0v6M11 32V22L7 26m102 6V22l4 4" />
      </svg>
      {brand}
    </Link>
  );
}
export function Header({
  products,
  announcement,
  signed,
}: {
  products: Product[];
  announcement: string;
  signed: boolean;
}) {
  const { items, panel, wish } = useBag();
  const [q, Q] = useState("");
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const key = "guest-bag";
    localStorage.removeItem("bikaner");
    let active = true;
    async function hydrate() {
      const local = JSON.parse(localStorage.getItem(key) || "{}");
      const saved = signed
        ? await fetch("/api/store")
            .then((r) => r.json())
            .catch(() => null)
        : null;
      if (!active || (signed && !saved)) return;
      if (signed) localStorage.removeItem(key);
      set({
        items: saved?.items ?? local.items ?? [],
        wish: saved?.wish ?? local.wish ?? [],
      });
    }
    hydrate();
    let timer: ReturnType<typeof setTimeout>;
    const unsub = useBag.subscribe(({ items, wish }, prev) => {
      if (prev.items === items && prev.wish === wish) return;
      const data = JSON.stringify({ items, wish });
      if (!signed) localStorage.setItem(key, data);
      if (signed) {
        clearTimeout(timer);
        timer = setTimeout(
          () =>
            fetch("/api/store", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "bag", items, wish }),
              keepalive: true,
            }),
          20,
        );
      }
    });
    return () => {
      active = false;
      clearTimeout(timer);
      unsub();
    };
  }, [signed]);
  const links = Object.entries(nav).map(([name, path]) => (
    <div key={path}>
      <Link href={"/" + path}>
        {name}
        {path === "shop" && <ChevronDown size={14} />}
      </Link>
      {path === "shop" && (
        <div className="mega">
          {categories.map((c, i) => (
            <Link key={c} href={"/category/" + slug(c)}>
              <Image
                width={54}
                height={54}
                src={"/" + pics[i] + ".webp"}
                alt=""
              />
              {c}
            </Link>
          ))}
        </div>
      )}
    </div>
  ));
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <div className="notice">
        <span>✦</span>
        <Truck size={17} />
        {announcement}
        <span>✦</span>
      </div>
      <header>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => set({ panel: "Menu" })}
        >
          <Menu />
        </button>
        <Logo />
        <nav>{links}</nav>
        <aside>
          <button aria-label="Search" onClick={() => set({ panel: "Search" })}>
            <Search />
          </button>
          <Link aria-label="Account" href={signed ? "/account" : "/login"}>
            <UserRound />
          </Link>
          <Link aria-label="Wishlist" href="/wishlist">
            <Heart fill={wish.length ? "currentColor" : "none"} />
          </Link>
          <button
            aria-label="Shopping bag"
            onClick={() => set({ panel: "Shopping bag" })}
          >
            <ShoppingBag />
            <b>{items.reduce((n, i) => n + i.qty, 0)}</b>
          </button>
        </aside>
      </header>
      <Dialog.Root open={!!panel} onOpenChange={() => set({ panel: "" })}>
        <Dialog.Portal>
          <Dialog.Overlay className="shade" />
          <Dialog.Content
            className="drawer"
            aria-describedby={undefined}
            onClick={(e) => {
              if ((e.target as Element).closest("a")) set({ panel: "" });
            }}
          >
            <Dialog.Title>{panel}</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X />
            </Dialog.Close>
            {panel === "Menu" ? (
              <>
                <button onClick={() => set({ panel: "Search" })}>
                  <Search /> Search products
                </button>
                {links}
                <Link href="/account">Account</Link>
                <Link href="/wishlist">Wishlist</Link>
              </>
            ) : panel === "Search" ? (
              <>
                <form action="/search">
                  <input
                    type="search"
                    name="q"
                    aria-label="Search"
                    placeholder="Search sweets, namkeen, gifts…"
                    value={q}
                    onChange={(e) => Q(e.target.value)}
                  />
                </form>
                {products
                  .filter((p) => matches(p, q))
                  .slice(0, 6)
                  .map((p) => (
                    <Link key={p.slug} href={"/product/" + p.slug}>
                      <Image height={60} width={60} src={photo(p)} alt="" />
                      {p.name}
                    </Link>
                  ))}
                <Link href={"/search?q=" + encodeURIComponent(q)}>
                  View results <ArrowRight />
                </Link>
              </>
            ) : (
              <Cart products={products} />
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
export function Hero({ cms: c }: { cms: Record<string, string> }) {
  const [i, I] = useState(0);
  const slides = [
    [c.headline, c.description, c.hero, "shop"],
    [
      "Gifts to Remember",
      "Choose a celebration box or bring your favourite sweets together in a custom selection.",
      "/3.webp",
      "gift-hampers",
    ],
    [
      "Bikaneri Namkeen",
      "Explore crisp bhujia, savoury mixtures and spiced snacks for tea time.",
      "/2.webp",
      "namkeen",
    ],
  ];
  const [title, desc, img, url] = slides[i];
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    const hero = ref.current;
    if (!hero || reduced) return;
    let live = true,
      clean = () => {};
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (!live) return;
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia();
        media.add("(prefers-reduced-motion: no-preference)", () => {
          const small = window.matchMedia("(max-width:740px)");
          gsap.from(hero.querySelectorAll(".eyebrow,h1,.actions"), {
            y: 16,
            duration: 0.85,
            stagger: 0.07,
            ease: "power3.out",
            clearProps: "transform",
          });
          const timeline = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.45,
              invalidateOnRefresh: true,
            },
          });
          timeline
            .to(
              hero.querySelector(".copy"),
              { y: () => (small.matches ? 24 : 76) },
              0,
            )
            .to(
              hero.querySelector(".copy"),
              { "--drift": () => (small.matches ? "12px" : "46px") },
              0,
            )
            .to(hero.querySelector(".cover"), { scale: 1.07 }, 0);
          hero
            .closest("main")
            ?.querySelectorAll(".reveal, .cats")
            .forEach((section) => {
              gsap.from(
                section.querySelectorAll("h2, .card, .rail a, :scope > img"),
                {
                  y: 24,
                  opacity: 0.68,
                  duration: 0.8,
                  stagger: { amount: 0.26 },
                  ease: "power3.out",
                  scrollTrigger: {
                    trigger: section,
                    start: "top 94%",
                    once: true,
                  },
                  clearProps: "transform,opacity",
                },
              );
            });
        });
        clean = () => media.revert();
      },
    );
    return () => {
      live = false;
      clean();
    };
  }, [reduced]);
  const lines =
    title === "Tradition in Every Bite"
      ? ["Tradition in", "Every Bite"]
      : i === 1
        ? ["Gifts to", "Remember"]
        : i === 2
          ? ["Bikaneri", "Namkeen"]
          : [title];
  return (
    <section ref={ref} className={"hero " + (i ? "alt" : "")}>
      <picture style={{ display: "contents" }}>
        {img === "/hero.webp" && (
          <source
            media="(max-width:740px)"
            sizes="100vw"
            srcSet={
              getImageProps({
                src: "/hero-mobile.webp",
                width: 800,
                height: 600,
                alt: "",
                sizes: "100vw",
              }).props.srcSet
            }
          />
        )}
        <Image
          sizes={i ? "(max-width:740px) 100vw, 57vw" : "100vw"}
          width={2022}
          height={778}
          loading="eager"
          fetchPriority="high"
          className="cover"
          src={img}
          alt={
            [
              "Assorted Indian sweets on a brass platter",
              "Mithai gift box",
              "Crisp namkeen",
            ][i]
          }
        />
      </picture>
      <div className="copy" aria-live="polite">
        <motion.div
          key={i}
          initial={changed && !reduced ? "enter" : false}
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.07 } } }}
        >
          <div className="eyebrow">
            <i /> From the heart of Bikaner <i />
          </div>
          <h1>
            {lines.map((line, n) => (
              <span className={n ? "headline-accent" : "headline-line"} key={n}>
                <motion.span
                  variants={{
                    enter: { y: "36%", opacity: 0.65 },
                    show: { y: "0%", opacity: 1 },
                  }}
                  transition={{ duration: 0.75, ease: [0.2, 0.8, 0.22, 1] }}
                >
                  {line}
                </motion.span>
                {!n && " "}
              </span>
            ))}
          </h1>
          <motion.p
            variants={{
              enter: { y: 10, opacity: 0.75 },
              show: { y: 0, opacity: 1 },
            }}
            transition={{ duration: 0.5 }}
          >
            {desc}
          </motion.p>
          <div className="actions">
            <Link className="btn" href={"/" + url}>
              Shop Now <ArrowRight size={18} />
            </Link>
            <Link
              className="btn outline"
              href={i === 1 ? "/build-your-box" : "/gift-hampers"}
            >
              <Gift size={19} />
              {i === 1 ? "Build Your Box" : "Explore Gift Hampers"}
            </Link>
          </div>
        </motion.div>
      </div>
      <div className="dots">
        {slides.map(([t], j) => (
          <button
            key={t}
            aria-label={t}
            aria-pressed={i === j}
            onClick={() => {
              setChanged(true);
              I(j);
            }}
          />
        ))}
      </div>
    </section>
  );
}
export function Categories() {
  const ref = useRef<HTMLDivElement>(null);
  function move(d: number) {
    const el = ref.current!;
    el.scrollBy({
      left: d * el.clientWidth * 0.85,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <section className="cats">
      <h2>Shop by Category</h2>
      <div className="rail" ref={ref}>
        {categories.map((c, i) => (
          <Link key={c} href={"/category/" + slug(c)}>
            <Image
              sizes="(max-width:740px) 30vw, (max-width:1120px) 18vw, 12vw"
              width={301}
              height={301}
              src={"/" + pics[i] + ".webp"}
              alt=""
            />
            {c}
          </Link>
        ))}
      </div>
      <button aria-label="Previous categories" onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      <button aria-label="More categories" onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </section>
  );
}
export function Card({
  p,
  detail = false,
  box = false,
}: {
  p: Product;
  detail?: boolean;
  box?: boolean;
}) {
  const router = useRouter();
  const [idx, V] = useState(0),
    [qty, N] = useState(1),
    fav = useBag((s) => s.wish.includes(p.slug)),
    v = p.variants[idx];
  return (
    <article className={detail ? "detail" : "card"}>
      {!detail && (
        <Link href={"/product/" + p.slug}>
          <Image
            sizes="(max-width:850px) 44vw, (max-width:1120px) 29vw, 22vw"
            width={301}
            height={301}
            loading="lazy"
            src={photo(p)}
            alt={p.name}
          />
          <h3>{p.name}</h3>
        </Link>
      )}
      <button
        aria-label="Wishlist"
        aria-pressed={fav}
        className="fav"
        onClick={() => toggle(p.slug)}
      >
        <Heart size={19} fill={fav ? "currentColor" : "none"} />
      </button>
      {detail && (
        <>
          <h1>{p.name}</h1>
          <p>{p.description}</p>
        </>
      )}
      {!!p.reviews && (
        <small>
          ★ {p.rating} ({p.reviews})
        </small>
      )}
      <div className="row">
        <strong>{money(v.price)}</strong>
        <select
          aria-label="Weight"
          value={idx}
          onChange={(e) => V(+e.target.value)}
        >
          {p.variants.map((a, i) => (
            <option value={i} key={i}>
              {a.grams >= 1000 ? a.grams / 1000 + " kg" : a.grams + " g"}
            </option>
          ))}
        </select>
      </div>
      {detail && (
        <>
          <p>
            {v.stock ? "In stock" : "Sold out"} · {v.sku}
          </p>
          <Counter
            qty={qty}
            change={(d) => N(Math.max(1, Math.min(v.stock, qty + d)))}
          />
        </>
      )}
      <div className="buy">
        <button
          disabled={!v.stock}
          className="btn"
          onClick={() => change(v.sku, qty, !box)}
        >
          <ShoppingBag size={17} />
          {v.stock ? (box ? "Add to box" : "Add to bag") : "Sold out"}
        </button>
        {detail && (
          <button
            className="btn outline"
            disabled={!v.stock}
            onClick={() => {
              change(v.sku, qty);
              router.push("/checkout");
            }}
          >
            Buy now
          </button>
        )}
      </div>
      {detail && (
        <>
          <button
            onClick={async (e) => {
              const el = e.currentTarget;
              await navigator.clipboard.writeText(location.href);
              el.textContent = "Link copied";
            }}
          >
            <Share2 size={16} /> Share
          </button>
          {Object.entries({
            Ingredients: p.ingredients,
            Allergens: p.allergens,
            Storage: p.storage,
            "Shelf life": p.life,
          }).map(([k, v]) => (
            <details key={k}>
              <summary>{k}</summary>
              {v}
            </details>
          ))}
        </>
      )}
    </article>
  );
}
function Counter({
  qty,
  change,
}: {
  qty: number;
  change: (n: number) => void;
}) {
  return (
    <div className="counter">
      <button aria-label="Decrease" onClick={() => change(-1)}>
        <Minus size={15} />
      </button>
      {qty}
      <button aria-label="Increase" onClick={() => change(1)}>
        <Plus size={15} />
      </button>
    </div>
  );
}
export function Cart({
  products,
  checkout = false,
}: {
  products: Product[];
  checkout?: boolean;
}) {
  const items = useBag((s) => s.items);
  const total = items.reduce(
    (n, i) =>
      n +
      i.qty *
        (products.flatMap((p) => p.variants).find((v) => v.sku === i.sku)
          ?.price || 0),
    0,
  );
  const lines = items.map(({ sku, qty }) => {
    const p = products.find((p) => p.variants.some((v) => v.sku === sku)),
      v = p?.variants.find((v) => v.sku === sku);
    if (!p || !v)
      return (
        <button key={sku} onClick={() => change(sku, -qty)}>
          Remove unavailable {sku}
        </button>
      );

    return (
      <div className="line" key={sku}>
        <Image height={74} width={74} src={photo(p)} alt="" />
        <div>
          <Link href={"/product/" + p.slug}>{p.name}</Link>
          <small>
            {v.grams} g · {money(v.price * qty)}
          </small>
          <Counter qty={qty} change={(n) => change(sku, n)} />
        </div>
        <button
          aria-label="Save for later"
          onClick={() => {
            if (!useBag.getState().wish.includes(p.slug)) toggle(p.slug);
            change(sku, -qty);
          }}
        >
          <Heart size={18} />
        </button>
        <button aria-label="Remove" onClick={() => change(sku, -qty)}>
          <X size={18} />
        </button>
      </div>
    );
  });
  return items.length ? (
    <>
      {lines}
      <p>
        {total >= 100000
          ? "Free shipping unlocked"
          : money(100000 - total) + " away from free shipping"}
      </p>
      <strong>Subtotal {money(total)}</strong>
      {!checkout && (
        <Link className="btn" href="/checkout">
          Checkout <ArrowRight />
        </Link>
      )}
    </>
  ) : (
    <>
      <p>Your bag is empty.</p>
      <Link className="btn" href="/shop">
        Explore shop
      </Link>
    </>
  );
}
export function Grid({
  products,
  mode = "",
}: {
  products: Product[];
  mode?: string;
}) {
  const { wish, items } = useBag();
  const list =
    mode === "wishlist"
      ? products.filter((p) => wish.includes(p.slug))
      : products;
  return (
    <>
      {mode === "build-your-box" && (
        <Link className="btn" href="/cart">
          View box ({items.reduce((a, b) => a + b.qty, 0)})
        </Link>
      )}
      <div className="grid">
        {list.map((p) => (
          <Card key={p.slug} p={p} box={mode === "build-your-box"} />
        ))}
      </div>
      {!list.length && (
        <p>
          No items here yet. <Link href="/shop">Browse all products →</Link>
        </p>
      )}
    </>
  );
}
export function Gallery({ p }: { p: Product }) {
  const [zoom, Z] = useState(false);
  return (
    <button
      className="gallery"
      aria-label="Zoom product"
      onClick={() => Z(!zoom)}
    >
      <Image
        sizes="(max-width:740px) 92vw, 45vw"
        width={301}
        height={301}
        style={{ transform: zoom ? "scale(1.7)" : "" }}
        src={photo(p)}
        alt={p.name}
      />
    </button>
  );
}
