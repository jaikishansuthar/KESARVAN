"use client";
import { useState, useEffect } from "react";
import { useBag } from "@/app/store";
import type { Product, Item } from "@/lib/data";
export function useBagSync(signed: boolean, products: Product[]) {
  const [message, notify] = useState("");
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
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        : null;
      if (!active || (signed && !saved)) return;
      if (signed && (local.items?.length || local.wish?.length)) {
        const stock = new Map(
          products.flatMap((p) =>
            p.variants.map((v) => [v.sku, v.stock] as const),
          ),
        );
        const merged = new Map<string, number>();
        let adjusted = false;
        for (const line of [
          ...(saved.items ?? []),
          ...(local.items ?? []),
        ] as Item[]) {
          const requested = (merged.get(line.sku) ?? 0) + line.qty;
          const qty = Math.min(50, stock.get(line.sku) ?? 0, requested);
          if (qty !== requested) adjusted = true;
          if (qty > 0) merged.set(line.sku, qty);
        }
        const items = Array.from(merged, ([sku, qty]) => ({ sku, qty }));
        const wish = Array.from(
          new Set<string>([...(saved.wish ?? []), ...(local.wish ?? [])]),
        );
        const response = await fetch("/api/store", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "bag", items, wish }),
        }).catch(() => null);
        if (!active) return;
        if (response?.ok) {
          localStorage.removeItem(key);
          if (adjusted)
            notify(
              "Some quantities changed to match available stock. Please review your bag.",
            );
        } else
          notify(
            "Could not save your merged bag. Check availability and refresh to retry.",
          );
        hydrating = true;
        useBag.setState({ items, wish });
        hydrating = false;
        return;
      }
      hydrating = true;
      useBag.setState({
        items: saved?.items ?? local.items ?? [],
        wish: saved?.wish ?? local.wish ?? [],
      });
      hydrating = false;
    }
    let hydrating = false;
    hydrate();
    let timer: ReturnType<typeof setTimeout>;
    const unsub = useBag.subscribe(({ items, wish }, prev) => {
      if (hydrating) return;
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
  }, [signed, products]);
  return message;
}
