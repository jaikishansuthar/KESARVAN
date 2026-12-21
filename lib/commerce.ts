import { createHmac, timingSafeEqual } from "node:crypto";
export function totals(subtotal: number, percent = 0) {
  const discount = Math.floor((subtotal * percent) / 100),
    shipping = subtotal >= 100000 ? 0 : 7900;
  return {
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
  };
}
export function valid(body: string, signature: string, key: string) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature))
    return false;
  const digest = createHmac("sha256", key).update(body).digest();
  const bytes = Buffer.from(signature, "hex");
  return (
    !!key && bytes.length === digest.length && timingSafeEqual(bytes, digest)
  );
}
export const can = (role: string | undefined, scope: string) =>
  !!role &&
  (["owner", "admin"].includes(role) ||
    role === scope ||
    (role === "store" && ["inventory", "support"].includes(scope)));
