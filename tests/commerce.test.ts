import { it, expect } from "vitest";
import { seeds, matches } from "../lib/data";
import { totals, valid, can } from "../lib/commerce";
import { createHmac } from "node:crypto";
it("applies discounts in paise and shipping before discounts", () => {
  expect(totals(99900).shipping).toBe(7900);
  expect(totals(100001, 10)).toEqual({
    subtotal: 100001,
    shipping: 0,
    discount: 10000,
    total: 90001,
  });
});
it("checks payment signatures against the exact body", () => {
  const sig = createHmac("sha256", "test")
    .update("order|payment")
    .digest("hex");
  expect(valid("order|payment", sig, "test")).toBe(true);
  expect(valid("other|payment", sig, "test")).toBe(false);
  expect(valid("order|payment", "bad", "test")).toBe(false);
});
it("limits staff permissions", () => {
  expect(can("editor", "inventory")).toBe(false);
  expect(can(undefined, "support")).toBe(false);
  expect(can("store", "inventory")).toBe(true);
});
it("seeds unique weights and supports search", () => {
  expect(new Set(seeds.flatMap((p) => p.variants.map((v) => v.sku))).size).toBe(
    160,
  );
  expect(matches({ ...seeds[0], rating: 0, reviews: 0 }, "kaju")).toBe(true);
});
