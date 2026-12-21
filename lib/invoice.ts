import { money } from "./data";
import { z } from "zod";

const rate = z.object({
  hsn: z.string().regex(/^\d{4,8}$/),
  bps: z.number().int().min(0).max(10000),
});
const policy = z.object({
  basis: z.literal("inclusive"),
  seller: z.string().trim().min(1),
  address: z.string().trim().min(1),
  gstin: z.string().regex(/^[A-Z0-9]{15}$/),
  state: z.string().trim().min(1),
  destinations: z.array(z.string().trim().min(1)).min(1),
  series: z.string().regex(/^[A-Z0-9/-]{1,7}$/),
  products: z.record(z.string(), rate),
  shipping: rate,
});

export function invoiceTerms(
  config: unknown,
  items: { sku: string; qty: number; v: { name: string; price: number } }[],
  discountPercent: number,
  shipping: number,
) {
  const { products, shipping: freight, ...seller } = policy.parse(config);
  let cumulative = 0;
  const lines = items.map(({ sku, qty, v }) => {
    const gross = v.price * qty;
    // Allocate fractional discount paise in the same sorted order as checkout.
    const prior = Math.floor((cumulative * discountPercent) / 100);
    cumulative += gross;
    const discount = Math.floor((cumulative * discountPercent) / 100) - prior;
    if (!Object.hasOwn(products, sku)) throw Error("Missing SKU tax policy");
    return {
      sku,
      qty,
      name: v.name,
      unit: v.price,
      discount,
      amount: gross - discount,
      ...products[sku],
    };
  });
  if (shipping)
    lines.push({
      sku: "shipping",
      qty: 1,
      name: "Shipping",
      unit: shipping,
      discount: 0,
      amount: shipping,
      ...freight,
    });
  const entries = lines.map((line) => {
    const tax = Math.round((line.amount * line.bps) / (10000 + line.bps));
    return { ...line, tax, taxable: line.amount - tax };
  });
  return {
    ...seller,
    entries,
    tax: entries.reduce((sum, line) => sum + line.tax, 0),
  };
}

export function issueInvoice(
  terms: ReturnType<typeof invoiceTerms>,
  destination: string,
  serial: number,
) {
  const { destinations, entries, series, ...seller } = terms;
  const state = destinations.find(
    (s) => s.toLowerCase() === destination.trim().toLowerCase(),
  );
  if (!state) throw Error("Enter the full delivery state");
  const local = state.toLowerCase() === seller.state.toLowerCase();
  return {
    ...seller,
    destination: state,
    number: series + String(serial).padStart(9, "0"),
    entries: entries.map((line) => {
      const cgst = local ? Math.floor(line.tax / 2) : 0;
      return {
        ...line,
        cgst,
        sgst: local ? line.tax - cgst : 0,
        igst: local ? 0 : line.tax,
      };
    }),
  };
}

export type Invoice = ReturnType<typeof issueInvoice>;

export type InvoiceDetails = {
  invoice?: Invoice;
  name: string;
  address: string;
  city: string;
  pin: string;
  total: number;
};
export function invoiceText(d: InvoiceDetails, created: Date) {
  const i = d.invoice;
  if (!i) return "";
  return [
    "Tax invoice " +
      i.number +
      " | " +
      new Date(created).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),
    i.seller + ", " + i.address + ", " + i.state + " | GSTIN " + i.gstin,
    "Ship to " + [d.name, d.address, d.city, i.destination, d.pin].join(", "),
    ...i.entries.map((l) =>
      [
        l.name,
        l.sku,
        "HSN " + l.hsn,
        l.qty + " x " + money(l.unit),
        "Discount " + money(l.discount),
        "Taxable " + money(l.taxable),
        "GST " + l.bps / 100 + "%",
        "CGST " + money(l.cgst),
        "SGST " + money(l.sgst),
        "IGST " + money(l.igst),
        money(l.amount),
      ].join(" | "),
    ),
    "Total " + money(d.total) + " including GST " + money(i.tax),
  ].join("\n");
}
