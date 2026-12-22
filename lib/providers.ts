import { razorpay } from "./razorpay";
export async function gateway(path: string, body?: unknown) {
  const { enabled, key, secret } = razorpay();
  if (!enabled) throw Error("Payment unavailable");
  const auth = Buffer.from(key + ":" + secret).toString("base64");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    signal: AbortSignal.timeout(8000),
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }).catch(() => { throw Error("Payment service unavailable"); });
  if (!r.ok) throw Error("Payment service unavailable");
  return r.json();
}
export async function ship(path: string, body?: unknown) {
  if (!process.env.SHIPROCKET_TOKEN) throw Error("Shipping unavailable");
  const r = await fetch("https://apiv2.shiprocket.in/v1/external/" + path, {
    headers: {
      Authorization: "Bearer " + process.env.SHIPROCKET_TOKEN,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(8000),
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error("Carrier unavailable");
  return r.json();
}
