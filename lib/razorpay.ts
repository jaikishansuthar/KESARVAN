import { demo } from "./db";

export function razorpay() {
  // Select a matching key pair. Never combine credentials across naming schemes.
  const legacy = !!(process.env.RAZOR_KEY || process.env.RAZOR_SECRET);
  const key = legacy ? process.env.RAZOR_KEY : process.env.RAZORPAY_KEY_ID;
  const secret = legacy
    ? process.env.RAZOR_SECRET
    : process.env.RAZORPAY_KEY_SECRET;
  const webhook =
    process.env.RAZOR_WEBHOOK_SECRET || process.env.RAZORPAY_WEBHOOK_SECRET;
  const enabled = !!(
    key &&
    secret &&
    webhook &&
    (!demo || key.startsWith("rzp_test_"))
  );
  return { key, secret, webhook, enabled };
}
