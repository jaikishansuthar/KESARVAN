import { razorpay } from "@/lib/razorpay";
import { valid } from "@/lib/commerce";
import { ready } from "@/lib/db";
import { capture, reconcile } from "@/lib/payment";
export async function POST(req: Request) {
  const body = await req.text();
  if (
    !valid(
      body,
      req.headers.get("x-razorpay-signature") || "",
      razorpay().webhook || "",
    )
  )
    return new Response(null, { status: 403 });
  const event = await Promise.resolve()
    .then(() => JSON.parse(body))
    .catch(() => null);
  if (!event?.event) return new Response(null, { status: 400 });
  if (event.event !== "payment.captured") return Response.json({ ok: true });
  const p = capture.safeParse(event.payload?.payment?.entity);
  if (!p.success) return new Response(null, { status: 400 });
  await ready();
  await reconcile(p.data);
  return Response.json({ ok: true });
}
