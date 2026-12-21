import { test, expect } from "@playwright/test";
const headers = {
  "x-fixture-ip": "192.0.2.3",
  origin: "http://localhost:3249",
};
const items = [{ sku: "BK105-250", qty: 1 }];
const credentials = {
  email: "store@example.com",
  password: "fixture-only-password",
};
test.beforeEach(() => {
  expect(process.env.LOCAL_DB).toMatch(/^\.testdb\/run-\d+$/);
  expect(process.env.DATABASE_URL).toBeFalsy();
});
test("expired, minimum, stacked coupons and stale inventory", async ({
  request,
}) => {
  const post = (data: object) => request.post("/api/store", { headers, data });
  expect(
    (
      await request.post("/api/auth/sign-in/email", {
        headers,
        data: credentials,
      })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await post({
        action: "approve",
        approved: "false",
        uid: "fixture",
        product: "kaju-katli",
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await post({
        action: "enquiry",
        topic: "unknown",
        email: credentials.email,
        message: "Test",
      })
    ).status(),
  ).toBe(400);
  const quote = { action: "quote", id: crypto.randomUUID(), items, code: "" };
  const set = (stock: number, price: number) =>
    post({ action: "variant", sku: items[0].sku, stock, price });
  expect((await set(1, 49999)).ok()).toBe(true);
  expect(
    (
      await post({
        action: "coupon",
        code: "PAST",
        percent: 10,
        minimum: 0,
        expires: "2000-01-01T00:00:00Z",
      })
    ).ok(),
  ).toBe(true);
  for (const code of ["PAST", "SWEET10"])
    expect(await (await post({ ...quote, code })).json()).toEqual({
      error: "Coupon not applicable",
    });
  expect((await post({ ...quote, code: ["SWEET10", "PAST"] })).status()).toBe(
    400,
  );
  const { token } = await (await post(quote)).json();
  expect(token).toBeTruthy();
  const order = {
    ...quote,
    action: "order",
    token,
    method: "cod",
    name: "Buyer",
    email: "qa@example.com",
    phone: "9999999999",
    address: "Street",
    city: "Test",
    state: "Test",
    pin: "334001",
    gift: "",
  };
  expect((await set(1, 50000)).ok()).toBe(true);
  expect(await (await post(order)).json()).toEqual({ error: "Total changed" });
  expect(
    await (await post({ ...quote, code: "sweet10" })).json(),
  ).toMatchObject({ discount: 5000 });
  expect((await set(1, 49999)).ok()).toBe(true);
  const id = crypto.randomUUID();
  const other = await (await post({ ...quote, id })).json();
  expect(other.token).toBeTruthy();
  const attempts = [order, { ...order, id, token: other.token }];
  const results = await Promise.all(attempts.map(post));
  expect(results.map((r) => r.status()).sort()).toEqual([200, 400]);
  const loser = attempts[results.findIndex((r) => !r.ok())];
  expect(await (await post(loser)).json()).toEqual({
    error: "Insufficient stock",
  });
});
test("guest quantity survives refresh and removal", async ({ page }) => {
  await page.goto("/product/kaju-katli");
  await page.locator(".detail").getByText("Add to bag").click();
  await page.getByRole("dialog").getByLabel("Increase").click();
  await page.goto("/cart");
  await expect(page.locator("main .counter")).toContainText("2");
  await page.getByLabel("Decrease", { exact: true }).click();
  await page.reload();
  await expect(page.locator("main .counter")).toContainText("1");
  await page.getByLabel("Remove", { exact: true }).click();
  await page.reload();
  await expect(page.locator("main .counter")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("guest-bag")!).items,
    ),
  ).toEqual([]);
});
test("login keeps saved and guest lines", async ({ page }) => {
  await page.goto("/product/kaju-katli");
  await page.locator(".detail").getByText("Add to bag").click();
  const r = page.request;
  expect(
    (
      await r.post("/api/auth/sign-in/email", { headers, data: credentials })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await r.post("/api/store", {
        headers,
        data: {
          action: "bag",
          items: [{ sku: "BK106-250", qty: 1 }],
          wish: [],
        },
      })
    ).ok(),
  ).toBe(true);
  await page.goto("/cart");
  await expect(page.locator("main .counter")).toHaveCount(2);
});
test("mobile checkout retains retry identity after lost confirmation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/product/kaju-katli");
  await page.locator(".detail").getByText("Add to bag").click();
  await page.goto("/checkout");
  const button = page.getByRole("button", { name: /Place order/ });
  await expect(button).toBeEnabled();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  for (const field of ["phone", "pin"])
    await expect(
      page.locator("main input[name=" + field + "]"),
    ).toHaveAttribute("inputmode", "numeric");
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  for (const [k, v] of Object.entries({
    name: "Buyer",
    email: "qa@example.com",
    phone: "9999999999",
    address: "Street",
    city: "Test",
    state: "Test",
    pin: "334001",
  }))
    await page.locator("main input[name=" + k + "]").fill(v);
  let accepted = "";
  await page.route("**/api/store", async (route) => {
    const data = route.request().postDataJSON();
    if (data?.action !== "order") return route.continue();
    const response = await route.fetch();
    if (response.ok()) accepted = data.id;
    await route.abort("timedout");
  });
  await button.click();
  await expect(page.locator("main output")).toBeVisible();
  expect(accepted).toBeTruthy();
  const retry = page.waitForRequest(
    (r) =>
      r.url().endsWith("/api/store") && r.postDataJSON()?.action === "quote",
  );
  await page.reload();
  expect((await retry).postDataJSON().id).toBe(accepted);
  await expect(
    page.getByRole("heading", { name: "Order " + accepted }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View confirmation" }).click();
  await expect(page).toHaveURL("/order/success?id=" + accepted);
});
for (const path of ["/product/kaju-katli", "/category/traditional-sweets"])
  test("SSR " + path, async ({ browser }) => {
    const page = await browser.newPage({ javaScriptEnabled: false });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
      "href",
      new RegExp(path + "$"),
    );
    await expect
      .soft(page.locator("meta[name=description]"))
      .toHaveAttribute("content", /.+/);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("main img[srcset]").first()).toBeAttached();
    const schemas = (
      await page.locator('script[type="application/ld+json"]').allTextContents()
    ).map((s) => JSON.parse(s)["@type"]);
    // app/site.tsx deliberately suppresses Product offers for demo merchandise.
    if (path.startsWith("/product") && process.env.DEMO_MODE === "true")
      expect(schemas).not.toContain("Product");
    else
      expect(schemas).toContain(
        path.startsWith("/product") ? "Product" : "ItemList",
      );
  });

test("sign-in throttles the fourth request from one fixture address", async ({
  request,
}) => {
  for (const status of [200, 200, 200, 429]) {
    const response = await request.post("/api/auth/sign-in/email", {
      headers: { ...headers, "x-fixture-ip": "192.0.2.4" },
      data: credentials,
    });
    expect(response.status()).toBe(status);
  }
});
