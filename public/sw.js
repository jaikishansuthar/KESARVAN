const cacheName = "kesarvan-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches.open(cacheName).then((c) =>
      c.add(new Request("/offline.html", { cache: "reload" })),
    ),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin) return;
  if (r.mode === "navigate")
    e.respondWith(
      fetch(r).catch(() =>
        caches.open(cacheName).then((c) => c.match("/offline.html")),
      ),
    );
  else if (
    /^\/(?:_next\/static\/[^?]*[a-f0-9]{12,}|(?:hero-mobile|hero|\d+)\.webp$)/.test(
      url.pathname,
    )
  )
    e.respondWith(
      caches.open(cacheName).then(async (c) => {
        const old = await c.match(r);
        if (old) return old;
        const res = await fetch(r);
        if (res.ok) await c.put(r, res.clone());
        return res;
      }),
    );
});
