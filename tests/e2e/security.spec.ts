import { test, expect, APIRequestContext as R } from "@playwright/test";
import { createHmac } from "node:crypto";
const headers = { origin: "http://localhost:3249" },
  password = "fixture-only-password";
const post = (r: R, data: object, path = "/api/store") =>
  r.post(path, { headers, data }).then((x) => x.status());
async function login(r: R, role: string) {
  expect(
    await post(
      r,
      { email: role + "@example.com", password },
      "/api/auth/sign-in/email",
    ),
  ).toBe(200);
}
async function order(r: R, sku = "BK102-250", code = "") {
  const b = { id: crypto.randomUUID(), items: [{ sku, qty: 1 }], code };
  const q = await r.post("/api/store", {
    headers,
    data: { ...b, action: "quote" },
  });
  expect(q.status()).toBe(200);
  return {
    ...b,
    action: "order",
    token: (await q.json()).token,
    name: "Buyer",
    email: "buyer@example.com",
    phone: "9999999999",
    address: "Main",
    city: "Test",
    state: "Test",
    pin: "334001",
    gift: "",
    method: "cod",
  };
}
test("customer isolation, profile text, privilege and quantity checks", async ({
  page,
  browser,
}) => {
  const a = page.request,
    b = (
      await browser.newContext({
        extraHTTPHeaders: { "x-fixture-ip": "192.0.2.2" },
      })
    ).request,
    name = "<b data-fixture>Buyer</b>";
  for (const r of [a, b]) {
    const data = {
        name,
        password,
        email: crypto.randomUUID() + "@example.com",
      },
      path = "/api/auth/sign-up/email";
    expect(await post(r, { ...data, role: "admin" }, path)).toBe(400);
    expect(await post(r, data, path)).toBe(200);
    expect(await post(r, { role: "owner" }, "/api/auth/update-user")).toBe(400);
  }
  const res = await page.goto("/account");
  expect(res?.headers()["content-security-policy"]).toContain("'nonce-");
  await expect(page.locator("main")).toContainText(name);
  await expect(page.locator("[data-fixture]")).toHaveCount(0);
  for (const action of [
    "approve",
    "status",
    "product",
    "variant",
    "coupon",
    "content",
    "dispatch",
    "cancel",
    "refund",
    "grant",
  ])
    expect(await post(a, { action })).toBe(403);
  const o = await order(a);
  expect(await post(a, { ...o, total: 1 })).toBe(400);
  expect(await post(a, o)).toBe(200);
  expect((await b.get("/account/orders/" + o.id)).status()).toBe(404);
  expect(await (await a.get("/account/orders/" + o.id)).text()).toContain(o.id);
  expect(
    await post(a, { action: "address", address: ["Private Street"] }),
  ).toBe(200);
  expect(await (await b.get("/account/addresses")).text()).not.toContain(
    "Private Street",
  );
  const bag = { action: "bag", items: o.items, wish: ["private"] };
  expect(await post(a, bag)).toBe(200);
  expect(await (await b.get("/api/store")).json()).toEqual({});
  for (const qty of [-1, 0, 0.1, 21, 51])
    expect(
      await post(a, { ...bag, items: [{ sku: o.items[0].sku, qty }] }),
    ).toBe(400);
  expect(await post(a, { ...bag, items: [...o.items, ...o.items] })).toBe(400);
});
test("coupon contention and replay", async ({ request: r }) => {
  await login(r, "store");
  expect(
    await post(r, {
      action: "coupon",
      code: "LAST",
      percent: 5,
      minimum: 0,
      limit: 1,
    }),
  ).toBe(200);
  const orders = [
    await order(r, "BK103-250", "LAST"),
    await order(r, "BK104-250", "LAST"),
  ];
  const res = await Promise.all(orders.map((o) => post(r, o)));
  expect([...res].sort()).toEqual([200, 400]);
  expect(await post(r, orders[res.indexOf(200)])).toBe(200);
  expect(await post(r, { action: "refund" })).toBe(403);
});
test("editor cannot read orders or change status", async ({ request: r }) => {
  await login(r, "editor");
  const html = await (await r.get("/admin")).text();
  expect(html).toContain("Store operations");
  expect(html).not.toMatch(/<(header|footer)\b/);
  expect(html).not.toContain("test@example.com");
  expect(await post(r, { action: "status" })).toBe(403);
});
test("support dashboard, local signed payment, replay and fulfillment", async ({
  request: r,
  page,
}) => {
  await login(r, "support");
  const status = (status: string) =>
    post(r, {
      action: "status",
      id: "00000000-0000-4000-8000-000000000001",
      status,
    });
  const send = async (changes: object, valid = true) => {
    const entity = {
      id: "pay_fixture",
      order_id: "order_fixture",
      amount: 10000,
      currency: "INR",
      status: "captured",
      captured: true,
      amount_refunded: 0,
      ...changes,
    };
    const data = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity } },
    });
    return (
      await r.post("/api/webhook", {
        data,
        headers: {
          "x-razorpay-signature":
            createHmac("sha256", process.env.RAZOR_WEBHOOK_SECRET!)
              .update(data)
              .digest("hex") + (valid ? "" : "00"),
        },
      })
    ).status();
  };
  expect(await send({}, false)).toBe(403);
  expect(await send({ captured: false })).toBe(400);
  await send({ amount: 1 });
  expect(await status("Packed")).toBe(400);
  expect(await send({})).toBe(200);
  expect(await status("Delivered")).toBe(400);
  expect(await status("Packed")).toBe(200);
  await send({});
  expect(await status("Packed")).toBe(400);
  expect(await status("Dispatched")).toBe(200);
  expect(await status("Packed")).toBe(400);
  if (process.env.LOCAL_DB?.startsWith(".testdb/run-")) {
    await test.step("guest enquiry reaches the support dashboard", async () => {
      const message = "Test enquiry " + crypto.randomUUID();
      await page.goto("/contact");
      const form = page.locator(".contact-form");
      await form.locator("input").fill("buyer@example.com");
      await form.locator("select").selectOption("bulk-orders");
      await form.locator("textarea").fill(message);
      await form.getByRole("button").click();
      await expect(form.locator("output")).toContainText("received");
      await expect(form.locator("textarea")).toHaveValue("");
      const dashboard = await r.get("/admin");
      expect(dashboard.ok()).toBe(true);
      const html = await dashboard.text();
      expect(html).toContain(message);
      expect(html).toContain("bulk-orders");
    });
  }
});
