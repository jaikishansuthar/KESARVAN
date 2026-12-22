import { demo } from "./db";

export function razorpay() {
  // Select a matching key pair. Never combine credentials across naming schemes.
  const primary = [process.env.RAZORPAY_KEY_ID, process.env.RAZORPAY_KEY_SECRET];
  const alternate = [process.env.RAZOR_KEY_ID, process.env.RAZOR_KEY_SECRET];
  const legacy = [process.env.RAZOR_KEY, process.env.RAZOR_SECRET];
  const [key, secret] = primary.every(Boolean)
    ? primary
    : alternate.every(Boolean)
      ? alternate
      : legacy;
  const webhook =
    process.env.RAZOR_WEBHOOK_SECRET || process.env.RAZORPAY_WEBHOOK_SECRET;
  const enabled = !!(
    key && /^rzp_(test|live)_/.test(key) &&
    secret &&
    webhook &&
    (!demo || key.startsWith("rzp_test_"))
  );
  return { key, secret, webhook, enabled };
}
