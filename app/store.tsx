"use client";
import { create } from "zustand";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  ShoppingBag,
  X,
  Gift,
  Minus,
  Plus,
  Share2,
} from "lucide-react";
import {
  photo,
  categories,
  slug,
  pics,
  money,
  Product,
  Item,
} from "@/lib/data";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image, { getImageProps } from "next/image";
import Link from "@/components/layout/StoreLink";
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
export function Hero({ cms: c }: { cms: Record<string, string> }) {
  const [i, I] = useState(0);
  const slides = [
    [c.headline, c.description, c.hero, "shop"],
    [
      "Gifts to Remember",
      "Choose a celebration box or bring your favourite sweets together in a custom selection.",
      "/hero2.webp",
      "gift-hampers",
    ],
    [
      "Bikaneri Namkeen",
      "Explore crisp bhujia, savoury mixtures and spiced snacks for tea time.",
      "/hero-namkeen.webp",
      "namkeen",
    ],
  ];
  const [title, desc, img, url] = slides[i];
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [changed, setChanged] = useState(false);
  function select(index: number) {
    const next = (index + slides.length) % slides.length;
    if (next === i) return;
    setChanged(true);
    I(next);
  }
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
          const background = hero.querySelector(".hero-art")!;
          gsap.to(background, {
            ease: "none",
            scale: 1.1,
            yPercent: 4,
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.45,
              invalidateOnRefresh: true,
            },
          });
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
    <motion.section
      ref={ref}
      className="hero"
      aria-label="Featured collections"
      aria-roledescription="carousel"
      onPanEnd={(_, { offset }) => {
        if (
          Math.abs(offset.x) > 65 &&
          Math.abs(offset.x) > Math.abs(offset.y) * 1.5
        )
          select(i + (offset.x < 0 ? 1 : -1));
      }}
    >
      <div className="hero-art">
        <div className="hero-frame">
          <AnimatePresence initial={false}>
            <motion.picture
              key={i}
              className={i === 1 ? "alt" : ""}
              initial={reduced ? false : { opacity: 0, scale: 1.07 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{
                opacity: 0,
                transition: { duration: reduced ? 0 : 0.65 },
              }}
              transition={{
                duration: reduced ? 0 : 1.1,
                ease: [0.22, 1, 0.36, 1],
                opacity: { duration: reduced ? 0 : 0.46 },
              }}
            >
              {img === "/hero.webp" && (
                <source
                  media="(max-width:740px)"
                  sizes="100vw"
                  srcSet={
                    getImageProps({
                      src: "/hero.webp",
                      width: 800,
                      height: 600,
                      alt: "",
                      sizes: "100vw",
                    }).props.srcSet
                  }
                />
              )}
              <Image
                sizes={i === 1 ? "(max-width:740px) 100vw, 57vw" : "100vw"}
                width={i === 2 ? 1672 : 2022}
                height={i === 2 ? 941 : 778}
                loading="eager"
                fetchPriority="high"
                className="cover"
                src={img}
                alt={
                  [
                    "Assorted Indian sweets on a brass platter",
                    "Mithai gift box",
                    "Bikaneri bhujia, savoury mixture and spiced peanuts with chai",
                  ][i]
                }
              />
            </motion.picture>
          </AnimatePresence>
        </div>
      </div>
      <div className="copy" aria-live="polite">
        <motion.div
          key={i}
          initial={changed && !reduced ? "enter" : false}
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.07 } } }}
        >
          <motion.div
            className="eyebrow"
            variants={{
              enter: { opacity: 0, y: 8 },
              show: { opacity: 1, y: 0 },
            }}
          >
            <i /> From the heart of Bikaner <i />
          </motion.div>
          <h1>
            {lines.map((line, n) => (
              <span className={n ? "headline-accent" : "headline-line"} key={n}>
                <motion.span
                  variants={{
                    enter: { y: "55%", opacity: 0 },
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
          <motion.div
            className="actions"
            variants={{
              enter: { y: 15, opacity: 0 },
              show: { y: 0, opacity: 1 },
            }}
            transition={{ duration: 0.5 }}
          >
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
          </motion.div>
        </motion.div>
      </div>
      <div className="hero-controls">
        <div className="hero-index">
          <span>0{i + 1}</span>
          <div className="dots">
            {slides.map(([t], j) => (
              <button
                key={j}
                aria-label={t}
                aria-pressed={i === j}
                onClick={() => select(j)}
              >
                <span />
              </button>
            ))}
            <motion.i
              animate={{ scaleX: (i + 1) / slides.length }}
              transition={{
                duration: reduced ? 0 : 0.6,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </div>
          <span>0{slides.length}</span>
        </div>
        <a href="#categories" aria-label="Scroll to categories">
          <ArrowDown size={21} />
        </a>
        <div className="hero-arrows">
          <button
            aria-label="Previous collection"
            onClick={() => select(i - 1)}
          >
            <ArrowLeft size={20} />
          </button>
          <button aria-label="Next collection" onClick={() => select(i + 1)}>
            <ArrowRight size={20} />
          </button>
        </div>
      </div>
    </motion.section>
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
    <section className="cats" id="categories">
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
      {!checkout && <strong>Subtotal {money(total)}</strong>}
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
  query,
}: {
  products: Product[];
  mode?: string;
  query?: Record<string, string>;
}) {
  const { wish, items } = useBag();
  const list =
    mode === "wishlist"
      ? products.filter((p) => wish.includes(p.slug))
      : products;
  const size = 12;
  const pages = Math.max(1, Math.ceil(list.length / size));
  const requested = Number(query?.page);
  const page = Number.isSafeInteger(requested)
    ? Math.min(pages, Math.max(1, requested))
    : 1;
  const start = (page - 1) * size;
  const visible = query ? list.slice(start, start + size) : list;
  const first = Math.max(1, Math.min(page - 2, pages - 4));
  function href(n: number) {
    const params = new URLSearchParams();
    for (const key of ["q", "cat", "weight", "max", "sort", "available"]) {
      if (query?.[key]) params.set(key, query[key]);
    }
    if (n > 1) params.set("page", String(n));
    return "/" + mode + (params.size ? "?" + params : "") + "#products";
  }
  return (
    <>
      {mode === "build-your-box" && (
        <Link className="btn" href="/cart">
          View box ({items.reduce((a, b) => a + b.qty, 0)})
        </Link>
      )}
      {query && (
        <div id="products" role="status" className="product-count">
          {list.length > 0 &&
            `Showing ${start + 1}–${start + visible.length} of ${list.length} ${list.length === 1 ? "product" : "products"}`}
        </div>
      )}
      <div className="grid">
        {visible.map((p) => (
          <Card key={p.slug} p={p} box={mode === "build-your-box"} />
        ))}
      </div>
      {query && pages > 1 && (
        <nav className="pagination" aria-label="Product pages">
          {page > 1 ? (
            <Link href={href(page - 1)} rel="prev" aria-label="Previous page">
              <ChevronLeft />
            </Link>
          ) : (
            <span aria-hidden>
              <ChevronLeft />
            </span>
          )}
          {Array.from({ length: Math.min(5, pages) }, (_, i) => first + i).map(
            (n) => (
              <Link
                key={n}
                href={href(n)}
                aria-label={`Page ${n}`}
                aria-current={n === page ? "page" : undefined}
              >
                {n}
              </Link>
            ),
          )}
          {page < pages ? (
            <Link href={href(page + 1)} rel="next" aria-label="Next page">
              <ChevronRight />
            </Link>
          ) : (
            <span aria-hidden>
              <ChevronRight />
            </span>
          )}
        </nav>
      )}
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
