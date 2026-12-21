export async function gateway(path: string, body?: unknown) {
  if (
    !process.env.RAZOR_KEY ||
    !process.env.RAZOR_SECRET ||
    (process.env.DEMO_MODE === "true" &&
      !process.env.RAZOR_KEY.startsWith("rzp_test_"))
  )
    throw Error("Payment unavailable");
  const auth = Buffer.from(
    process.env.RAZOR_KEY + ":" + process.env.RAZOR_SECRET,
  ).toString("base64");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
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
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error("Carrier unavailable");
  return r.json();
}
