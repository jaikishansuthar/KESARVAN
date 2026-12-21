import { expect, test } from "@playwright/test";
test("quotes enforce coupons, price integrity and inventory", async ({
  request,
}) => {
  const post = (data: object) =>
    request.post("/api/store", {
      data,
      headers: { origin: "http://localhost:3249" },
    });
  const id = crypto.randomUUID(),
    items = [{ sku: "BK100-250", qty: 2 }];
  const quote = { action: "quote", items, id, code: "SWEET10" };
  const r = await post(quote);
  expect(await r.json()).toMatchObject({
    total: 69100,
    discount: 6800,
    shipping: 7900,
  });
  expect((await post({ ...quote, code: "unknown" })).status()).toBe(400);
  expect((await post({ ...quote, action: "order", total: 1 })).status()).toBe(
    400,
  );
  expect(
    (await post({ ...quote, items: [{ sku: "BK100-250", qty: 50 }] })).status(),
  ).toBe(400);
  expect(
    (await post({ action: "content", key: "headline", value: "x" })).status(),
  ).toBe(401);
});
test("discovery, wishlist and offline fallback", async ({
  page: p,
  context,
}) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/category/traditional-sweets");
  await expect(p.locator("h1")).toContainText("Traditional Sweets");
  await p.locator(".fav").first().click();
  await p.goto("/wishlist");
  await expect(p.locator("article")).toHaveCount(1);
  await p.goto("/search?q=kaju");
  await expect(p.locator(".grid")).toContainText("Kaju Katli");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.reload();
  await context.setOffline(true);
  await p.goto("/about");
  await expect(p.locator("body")).toContainText("offline");
  await context.setOffline(false);
});
test("sitemap and unknown product", async ({ request }) => {
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/product/kaju-katli",
  );
  expect((await request.get("/product/no-such-product")).status()).toBe(404);
});

test("competing orders cannot oversell or replay", async ({ request }) => {
  const order = {
    action: "order",
    items: [{ sku: "BK101-250", qty: 15 }],

    code: "",
    method: "cod",
    name: "Buyer",
    email: "buyer@example.com",
    phone: "9999999999",
    address: "Test street",
    state: "Rajasthan",
    city: "Bikaner",
    pin: "334001",
    gift: "",
  };
  const tokens = new Map<string, string>();
  const post = (id: string) =>
    request.post("/api/store", {
      headers: { origin: "http://localhost:3249" },
      data: { ...order, id, token: tokens.get(id) },
    });
  const ids = [crypto.randomUUID(), crypto.randomUUID()];
  for (const id of ids)
    tokens.set(
      id,
      (
        await (
          await request.post("/api/store", {
            headers: { origin: "http://localhost:3249" },
            data: { action: "quote", code: "", items: order.items, id },
          })
        ).json()
      ).token,
    );
  const results = await Promise.all(ids.map(post));
  expect(results.map((r) => r.status()).sort()).toEqual([200, 400]);
  expect((await post(ids[results.findIndex((r) => r.ok())])).status()).toBe(
    200,
  );
});
test("homepage lab sample", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 100,
    downloadThroughput: 500000,
    uploadThroughput: 100000,
  });
  await page.addInitScript(() => {
    const metrics = { lcp: 0, shift: 0 };
    Object.assign(window, { metrics });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) metrics.lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        metrics.shift += (e as PerformanceEntry & { value: number }).value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  console.log(
    "Mobile sample",
    await page.evaluate(() => ({
      ...Reflect.get(window, "metrics"),
      ttfb: (
        performance.getEntriesByType(
          "navigation",
        )[0] as PerformanceNavigationTiming
      ).responseStart,
      transfer: performance
        .getEntriesByType("resource")
        .reduce((s, r) => s + (r as PerformanceResourceTiming).transferSize, 0),
    })),
  );
});
