import { expect, test } from "@playwright/test";

test("storefront navigation shares one header and footer", async ({ page }) => {
  await page.goto("/");
  const header = page.locator("header");
  const footer = page.locator("footer");
  await expect(header).toHaveCount(1);
  await expect(footer).toHaveCount(1);
  await footer.locator('a[href="/faq"]').click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(header).toHaveCount(1);
  await expect(footer).toHaveCount(1);
  await expect(page.locator("main#main")).toHaveCount(1);
  await header.locator(".logo").click();
  await expect(page.locator(".hero")).toBeVisible();
});

test("Shop dropdown, keyboard and consistent header on category pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const header = page.locator("header"),
    toggle = header.getByRole("button", { name: "Shop categories" }),
    menu = header.locator(".mega");
  const style = () =>
    header.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.backgroundColor, s.height, s.color];
    });
  await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const home = await style();
  await toggle.hover();
  await expect(menu).toBeVisible();
  await expect(menu.locator(".category-list a")).toHaveCount(12);
  await page.screenshot({ animations: "disabled", path: "check-dropdown.jpg" });
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.click();
  await menu.getByText("Bikaneri Namkeen").click();
  await expect(page).toHaveURL(/category\/bikaneri-namkeen$/);
  await expect(menu).toBeHidden();
  await expect.poll(style).toEqual(["rgb(70, 19, 27)", ...home.slice(1)]);
  await toggle.click();
  await page.locator("main").click({ position: { x: 4, y: 5 } });
  await expect(menu).toBeHidden();
});
test("mobile shop categories can be expanded and followed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/faq");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const drawer = page.getByRole("dialog");
  await drawer.locator("summary").click();
  await expect(drawer.locator(".category-list a")).toHaveCount(12);
  await page.screenshot({ animations: "disabled", path: "check-drawer.jpg" });
  await drawer.getByText("Traditional Sweets").click();
  await expect(page).toHaveURL(/category\/traditional-sweets$/);
  await expect(drawer).toBeHidden();
});

for (const width of [390, 1280]) {
  test(
    "header overlays hero and changes on scroll at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const header = page.locator("header");
      const transparent = "rgba(0, 0, 0, 0)";
      await expect(header).toHaveCSS("background-color", transparent);
      const top = await header.boundingBox();
      expect((await page.locator(".hero").boundingBox())?.y).toBeCloseTo(
        top!.y,
        0,
      );
      await page.mouse.wheel(0, 180);
      await expect(header).toHaveCSS("background-color", "rgb(70, 19, 27)");
      expect((await header.boundingBox())!.height).toBeLessThan(top!.height);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(header).toHaveCSS("background-color", transparent);
    },
  );
}
