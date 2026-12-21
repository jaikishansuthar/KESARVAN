// Preload only in the isolated staging servers. Never forward provider requests.
import assert from "node:assert/strict";
assert.equal(process.env.RAZORPAY_KEY_ID, "rzp_test_local");
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1") return original(request);
  if (url.origin === "https://apiv2.shiprocket.in")
    return Response.json({
      data: { available_courier_companies: [{ etd: "Test delivery" }] },
    });
  if (url.href === "https://api.resend.com/emails") {
    const mail = await request.json();
    assert.match(mail.text, /Tax invoice QA[0-9]{9}/);
    return Response.json({ id: crypto.randomUUID() });
  }
  assert.equal(url.origin, "https://api.razorpay.com");
  const auth = Buffer.from(
    "rzp_test_local:" + process.env.RAZORPAY_KEY_SECRET,
  ).toString("base64");
  assert.equal(request.headers.get("authorization"), "Basic " + auth);
  const route = url.pathname.slice(4);
  if (route === "orders") {
    const body = await request.json();
    assert.equal(body.currency, "INR");
    return Response.json({
      ...body,
      id: "order_" + body.receipt.replaceAll("-", "") + "A" + body.amount,
    });
  }
  if (route.startsWith("orders/")) {
    const id = route.slice(7);
    const [raw, amount] = id.slice(6).split("A");
    const receipt = [
      raw.slice(0, 8),
      raw.slice(8, 12),
      raw.slice(12, 16),
      raw.slice(16, 20),
      raw.slice(20),
    ].join("-");
    return Response.json({
      id,
      receipt,
      amount: Number(amount),
      amount_paid: 0,
      currency: "INR",
      status: "created",
    });
  }
  if (route.startsWith("payments/")) {
    const [, order, amount] = route.split("_")[1].split("Z");
    return Response.json({
      id: route.slice(9),
      order_id: "order_" + order,
      amount: Number(amount),
      currency: "INR",
      captured: true,
      status: "captured",
      amount_refunded: 0,
    });
  }
  throw Error("Unexpected provider request");
};
