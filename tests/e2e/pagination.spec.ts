import { test, expect } from "@playwright/test";

test("catalog pages preserve filters, reset on Apply and fit mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/shop?sort=low&weight=250&available=on");
  const cards = page.locator(".grid .card h3");
  const pager = page.getByRole("navigation", { name: "Product pages" });
  await expect(cards).toHaveCount(12);
  const first = await cards.allTextContents();
  await pager.getByLabel("Next page").click();
  await expect(pager.locator("[aria-current]")).toHaveText("2");
  const params = new URL(page.url()).searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    sort: "low",
    weight: "250",
    available: "on",
    page: "2",
  });
  expect(
    (await cards.allTextContents()).some((name) => first.includes(name)),
  ).toBe(false);
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.goBack();
  await expect(pager.locator("[aria-current]")).toHaveText("1");
  await pager.getByLabel("Page 2", { exact: true }).click();
  await expect(pager.locator("[aria-current]")).toHaveText("2");
  await page.locator(".filters input[name=q]").fill("Kaju Katli");
  await page.locator(".filters button").click();
  await expect(cards).toHaveText(["Kaju Katli"]);
  await expect(pager).toHaveCount(0);
  expect(new URL(page.url()).searchParams.has("page")).toBe(false);
});

test("out-of-range pages stay within the catalog", async ({ page }) => {
  await page.goto("/shop?page=9999");
  await expect(page.locator(".pagination [aria-current]")).toHaveText("4");
  await expect(page.locator(".grid .card")).toHaveCount(4);
  await page.getByLabel("Previous page").click();
  await expect(page.locator(".pagination [aria-current]")).toHaveText("3");
  await page.goto("/shop?page=invalid");
  await expect(page.locator(".pagination [aria-current]")).toHaveText("1");
});
