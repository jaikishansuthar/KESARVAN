"use client";
import { useState, useRef, useEffect } from "react";
import { Dialog } from "radix-ui";
import {
  ArrowRight,
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  UserRound,
  X,
  Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "@/components/layout/StoreLink";
import {
  categories,
  nav,
  slug,
  pics,
  photo,
  matches,
  type Product,
} from "@/lib/data";
import { Cart, useBag } from "@/app/store";
import { Logo } from "./Logo";
import { useBagSync } from "./useBagSync";

function CategoriesMenu() {
  return (
    <div className="category-list">
      {categories.map((category, i) => (
        <Link key={category} href={"/category/" + slug(category)}>
          <Image width={48} height={48} src={"/" + pics[i] + ".webp"} alt="" />
          {category}
        </Link>
      ))}
    </div>
  );
}
function ShopMenu() {
  const [mode, show] = useState<"closed" | "hover" | "open">("closed");
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const delay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const visible = mode !== "closed";
  useEffect(() => {
    if (!visible) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) show("closed");
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (root.current?.contains(document.activeElement))
          trigger.current?.focus();
        show("closed");
      }
    }
    const mobile = matchMedia("(max-width:1120px)");
    const close = () => show("closed");
    mobile.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      clearTimeout(delay.current);
      mobile.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [visible]);
  return (
    <div
      ref={root}
      className="shop-menu"
      onPointerEnter={(e) => {
        clearTimeout(delay.current);
        if (e.pointerType === "mouse" && mode === "closed") show("hover");
      }}
      onPointerLeave={() => {
        if (mode === "hover")
          delay.current = setTimeout(() => {
            if (!root.current?.contains(document.activeElement)) show("closed");
          }, 180);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show("closed");
      }}
    >
      <Link href="/shop" onClick={() => show("closed")}>
        Shop
      </Link>
      <button
        ref={trigger}
        aria-label="Shop categories"
        aria-expanded={visible}
        aria-controls="shop-categories"
        onClick={() => show(mode === "open" ? "closed" : "open")}
      >
        <ChevronDown size={16} />
      </button>
      <div
        className="mega"
        id="shop-categories"
        hidden={!visible}
        onClick={(e) => {
          if ((e.target as Element).closest("a")) show("closed");
        }}
      >
        <div className="mega-title">
          Shop by category{" "}
          <Link href="/shop">
            View all <ArrowRight size={16} />
          </Link>
        </div>
        <CategoriesMenu />
      </div>
    </div>
  );
}
const set = useBag.setState;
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
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const sync = () => setScrolled(window.scrollY > 16);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, []);
  const bagMessage = useBagSync(signed, products);
  const links = Object.entries(nav)
    .filter(([, path]) => path !== "shop")
    .map(([name, path]) => (
      <Link key={path} href={"/" + path}>
        {name}
      </Link>
    ));
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      {bagMessage && <p role="status">{bagMessage}</p>}
      <div className="notice">
        <span>✦</span>
        <Truck size={17} />
        {announcement}
        <span>✦</span>
      </div>
      <header data-scrolled={scrolled}>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => set({ panel: "Menu" })}
        >
          <Menu />
        </button>
        <Logo />
        <nav aria-label="Main">
          <ShopMenu />
          {links}
        </nav>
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
                <details className="mobile-shop">
                  <summary>
                    Shop by category <ChevronDown size={18} />
                  </summary>
                  <Link href="/shop">
                    View all products <ArrowRight size={16} />
                  </Link>
                  <CategoriesMenu />
                </details>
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
