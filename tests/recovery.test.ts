import { invoiceTerms, issueInvoice, invoiceText } from "../lib/invoice";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { money } from "../lib/data";
import { totals } from "../lib/commerce";
import { gateway } from "../lib/providers";

vi.mock("../lib/providers", () => ({ gateway: vi.fn(), ship: vi.fn() }));
vi.mock("../lib/auth", () => ({ mail: vi.fn() }));

let database: typeof import("../lib/db");
let jobs: typeof import("../lib/operations");
const id = "00000000-0000-4000-8000-000000000012";
const provider = {
  id: "order_test",
  receipt: id,
  currency: "INR",
  amount: 34000,
  amount_paid: 0,
};
beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("LOCAL_DB", "memory://");
  vi.stubEnv("DEMO_MODE", "true");
  database = await import("../lib/db");
  jobs = await import("../lib/operations");
  await database.migrate(true);
}, 30000);
afterAll(async () => {
  await database.db().$client.close();
  vi.unstubAllEnvs();
});
beforeEach(async () => {
  vi.mocked(gateway).mockReset();
  await database
    .db()
    .execute(sql`update variants set stock=0 where sku='BK100-250'`);
  await database.db()
    .execute(sql`insert into orders(id,email,details,total,status,payment,created)
 values(${id},'test@example.com','{"method":"online"}',34000,'Pending','order_test',now()-interval '1 hour')
 on conflict(id) do update set status='Pending'`);
  await database
    .db()
    .execute(
      sql`insert into order_items values(${id},'BK100-250',1,'{}') on conflict do nothing`,
    );
});
const state = () =>
  database.rows(
    sql`select status,stock from orders join order_items using(id) join variants using(sku) where id=${id}`,
  );
it("expires abandoned orders and restores stock exactly once", async () => {
  vi.mocked(gateway).mockResolvedValue({ ...provider, status: "created" });
  await jobs.processJobs();
  await jobs.processJobs();
  expect(await state()).toEqual([{ status: "Expired", stock: 1 }]);
  expect(gateway).toHaveBeenCalledTimes(1);
});
it("preserves reservations on timeout and retries on the next run", async () => {
  vi.mocked(gateway)
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue({ ...provider, status: "created" });
  await expect(jobs.processJobs()).rejects.toThrow("timeout");
  expect(await state()).toEqual([{ status: "Pending", stock: 0 }]);
  await jobs.processJobs();
  expect(await state()).toEqual([{ status: "Expired", stock: 1 }]);
});
it("routes persistently attempted unpaid orders to expiry or review", async () => {
  vi.mocked(gateway).mockResolvedValue({ ...provider, status: "attempted" });
  await jobs.processJobs();
  await jobs.processJobs();
  expect(await state()).toEqual([
    {
      status: expect.stringMatching(/expired|review/i),
      stock: expect.any(Number),
    },
  ]);
});
it("settles a reviewed reservation on a later verified capture", async () => {
  vi.mocked(gateway)
    .mockResolvedValueOnce({ ...provider, status: "attempted" })
    .mockResolvedValueOnce({ items: [] });
  await jobs.processJobs();
  expect(await state()).toEqual([{ status: "Payment review", stock: 0 }]);
  vi.mocked(gateway)
    .mockResolvedValueOnce({ ...provider, status: "paid", amount_paid: 34000 })
    .mockResolvedValueOnce({
      items: [
        {
          id: "pay_later",
          order_id: provider.id,
          amount: 34000,
          currency: "INR",
          status: "captured",
          captured: true,
          amount_refunded: 0,
        },
      ],
    });
  await jobs.processJobs();
  expect(await state()).toEqual([{ status: "Paid", stock: 0 }]);
});
it("does not fulfil a declined payment", async () => {
  vi.mocked(gateway)
    .mockResolvedValueOnce({ ...provider, status: "paid", amount_paid: 34000 })
    .mockResolvedValueOnce({
      items: [
        {
          id: "pay_test",
          order_id: provider.id,
          currency: "INR",
          amount: 34000,
          status: "failed",
          captured: false,
          amount_refunded: 0,
        },
      ],
    });
  await jobs.processJobs();
  expect(await state()).toEqual([{ status: "Pending", stock: 0 }]);
});
it("uses the exact free shipping boundary and Indian grouping", () => {
  expect(totals(99999).shipping).toBe(7900);
  expect(totals(100000, 10).total).toBe(90000);
  expect(money(12345678)).toBe("₹1,23,456.78");
});

it("releases only a complete list of failed attempts once", async () => {
  vi.mocked(gateway)
    .mockResolvedValueOnce({ ...provider, status: "attempted", attempts: 1 })
    .mockResolvedValueOnce({
      items: [{ order_id: provider.id, status: "failed", captured: false }],
    });
  await jobs.processJobs();
  await jobs.processJobs();
  expect(await state()).toEqual([{ status: "Expired", stock: 1 }]);
});
it("processes later reservations despite a gateway timeout", async () => {
  const second = crypto.randomUUID();
  await database
    .db()
    .execute(sql`update orders set checked_at=null where id=${id}`);
  await database
    .db()
    .execute(
      sql`insert into orders(id,email,details,total,status,created) values(${second},'other@example.com','{}',34000,'Pending',now()-interval '45 minutes')`,
    );
  vi.mocked(gateway).mockRejectedValueOnce(Error("timeout"));
  await expect(jobs.processJobs()).rejects.toThrow("timeout");
  expect(
    await database.rows(sql`select status from orders where id=${second}`),
  ).toEqual([{ status: "Expired" }]);
  expect(await state()).toEqual([{ status: "Pending", stock: 0 }]);
});
it("shares concurrent limits across handlers and separates addresses and scopes", async () => {
  const { throttle } = await import("../lib/limits");
  vi.stubEnv("TRUSTED_IP_HEADER", "x-test-ip");
  const hit = (scope: string, address = "127.0.0.1") =>
    throttle(
      new Request("http://localhost", { headers: { "x-test-ip": address } }),
      scope,
      3,
      10,
    );
  for (const scope of [
    "sign-in/email",
    "request-password-reset",
    "sign-up/email",
  ]) {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => hit(scope)),
    );
    expect(results.filter(Boolean).map((r) => r?.status)).toEqual([429]);
    expect(await hit(scope, "127.0.0.2")).toBeUndefined();
    expect((await hit(scope, ""))?.status).toBe(503);
  }
});
it("reconciles inclusive tax, fractional discounts, freight and invoice splits", () => {
  const rate = { hsn: "1234", bps: 1000 };
  const config = {
    basis: "inclusive",
    seller: "Test",
    address: "Fixture",
    state: "A",
    destinations: ["A", "B"],
    gstin: "X".repeat(15),
    series: "QA",
    products: { a: rate, b: rate },
    shipping: rate,
  };
  const lines = ["a", "b"].map((sku) => ({
    sku,
    qty: 1,
    v: { name: sku, price: 105 },
  }));
  const terms = invoiceTerms(config, lines, 10, 7900);
  expect(terms.entries.map((e) => [e.amount, e.discount, e.tax])).toEqual([
    [95, 10, 9],
    [94, 11, 9],
    [7900, 0, 718],
  ]);
  expect(terms.tax).toBe(736);
  const invoice = issueInvoice(terms, "a", 1);
  expect(invoice.entries[0]).toMatchObject({ cgst: 4, sgst: 5, igst: 0 });
  expect(issueInvoice(terms, "B", 2).entries[0]).toMatchObject({
    cgst: 0,
    sgst: 0,
    igst: 9,
  });
  const total = totals(210, 10).total;
  expect(invoice.entries.reduce((t, e) => t + e.taxable + e.tax, 0)).toBe(
    total,
  );
  expect(
    invoiceText(
      {
        invoice,
        name: "Buyer",
        address: "Street",
        city: "Town",
        pin: "123456",
        total,
      },
      new Date(0),
    ),
  ).toContain("QA000000001");
  expect(() => issueInvoice(terms, "C", 1)).toThrow();
  expect(() =>
    invoiceTerms({ ...config, products: {} }, lines, 10, 0),
  ).toThrow();
  expect(() => invoiceTerms({}, lines, 10, 0)).toThrow();
});

it("requires a complete Razorpay test pair and separate webhook configuration in demo", async () => {
  const { razorpay } = await import("../lib/razorpay");
  for (const name of [
    "RAZOR_KEY",
    "RAZOR_SECRET",
    "RAZOR_WEBHOOK_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
  ])
    vi.stubEnv(name, "");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_fixture");
  vi.stubEnv("RAZORPAY_KEY_SECRET", crypto.randomUUID());
  expect(razorpay().enabled).toBe(false);
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", crypto.randomUUID());
  expect(razorpay().enabled).toBe(true);
  vi.stubEnv("RAZOR_KEY", "rzp_test_legacy");
  expect(razorpay().enabled).toBe(false);
  vi.stubEnv("RAZOR_SECRET", crypto.randomUUID());
  expect(razorpay().enabled).toBe(true);
  vi.stubEnv("RAZOR_KEY", "unsupported");
  expect(razorpay().enabled).toBe(false);
});
