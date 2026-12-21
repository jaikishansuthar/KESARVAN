"use client";
import { useEffect } from "react";
import { useBag } from "@/app/store";
export function useBagSync(signed: boolean) {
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
      useBag.setState({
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
}
