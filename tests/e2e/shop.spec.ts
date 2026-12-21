import { test, expect } from "@playwright/test";
test("browse, add, check out and track", async ({ page: p }) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.setViewportSize({ width: 1440, height: 960 });
  await p.goto("/");
  await p.waitForLoadState("networkidle");
  await expect(p.locator(".hero-controls")).toHaveCSS("opacity", "1");
  await p.screenshot({ path: "check.jpg" });
  await expect(p.locator("h1")).toContainText("Tradition");
  for (const width of [320, 390, 768, 1024, 1280, 1920]) {
    await p.setViewportSize({ width, height: 850 });
    if (width === 390) await p.screenshot({ path: "checkmobile.jpg" });
    expect(
      await p.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  expect(errors).toEqual([]);
  await p.goto("/product/kaju-katli");
  await p.locator("article.detail select").selectOption("1");
  await p.locator(".detail").getByText("Add to bag").click();
  await p.getByRole("dialog").getByText("Checkout").click();
  await p.waitForURL("**/checkout");
  for (const [key, value] of Object.entries({
    name: "Test",
    email: "buyer@example.com",
    phone: "9999999999",
    address: "Test street",
    city: "Test",
    state: "Rajasthan",
    pin: "334001",
  }))
    await p
      .locator("input[name=" + key + "]")
      .first()
      .fill(value);
  await p.getByText("Place order").click();
  await p.waitForURL("**/order/success*", { timeout: 8000 });
  const id = new URL(p.url()).searchParams.get("id")!;
  await p.goto("/track-order");
  await p.locator("[name=id]").fill(id);
  await p.locator("[name=email]").first().fill("buyer@example.com");
  await p.getByRole("button", { name: "Track order" }).click();
  await expect(p.locator("main output")).toContainText("Confirmed");
});
test("register and protect staff routes", async ({ page: p }) => {
  await p.goto("/register");
  await p.locator("[name=name]").fill("Test");
  await p
    .locator("[name=email]")
    .first()
    .fill(Date.now() + "@example.com");
  await p.locator("[name=password]").fill("test-only-password");
  await p.getByRole("button", { name: "Register" }).click();
  await p.waitForURL("**/account", { timeout: 8000 });
  expect((await p.goto("/admin"))?.status()).toBe(404);
});

test("KESARVAN hero, optimized images and reduced motion", async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page).toHaveTitle(/KESARVAN/);
  await expect(page.locator("header .logo")).toHaveText("KESARVAN");
  await expect
    .poll(() =>
      page
        .locator(".hero img")
        .evaluate(
          (img: HTMLImageElement) => img.naturalWidth && img.currentSrc,
        ),
    )
    .toContain("/_next/image");
  await page.locator(".dots button").nth(1).click();
  await expect(page.locator(".hero h1")).toContainText("Remember");
  await page
    .getByRole("button", { name: "Next collection", exact: true })
    .click();
  await expect(page.locator(".hero h1")).toContainText("Namkeen");
  await page
    .getByRole("button", { name: "Previous collection", exact: true })
    .click();
  await expect(page.locator(".hero h1")).toContainText("Remember");
  await page.mouse.wheel(0, 220);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".hero .copy")).toHaveCSS("transform", "none");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    "/blog",
  );
  expect((await request.get("/blog")).status()).toBe(404);
  expect((await request.get("/blog/choosing-a-gift-box")).status()).toBe(404);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.mouse.wheel(0, 230);
  await expect(page.locator(".hero-art")).not.toHaveCSS("transform", "none");
  await expect(page.locator(".hero .copy")).toHaveCSS("transform", "none");
  await expect(page.locator(".headline-accent")).toHaveCSS("transform", "none");
});
