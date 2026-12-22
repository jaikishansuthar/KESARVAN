import { it, expect } from "vitest";
import { orderState } from "../lib/order-state";

it.each(["Failed", "Expired", "Pending", "Payment review", "Late payment review", "Cancelled"])(
  "%s has no receipt, cancellation, refund or fulfillment action",
  (status) => {
    const state = orderState(status, "online");
    expect(state.document).toBe(false);
    expect(state.request).toBeNull();
    expect(state.next).toBeUndefined();
    expect(state.message).toBeTruthy();
  },
);
it("separates cancellation, delivery and refund review", () => {
  for (const status of ["Confirmed", "Paid", "Packed"])
    expect(orderState(status).request).toBe("cancellation");
  expect(orderState("Dispatched", "online").request).toBeNull();
  expect(orderState("Delivered", "cod").request).toBeNull();
  expect(orderState("Delivered", "online").request).toBe("refund");
  for (const status of ["Refund pending", "Refunded"])
    expect(orderState(status, "online").request).toBeNull();
});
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
