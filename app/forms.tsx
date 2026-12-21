"use client";
import { useState, useEffect, ReactNode } from "react";
import { useBag, Cart } from "./store";
import { money, Product, Item } from "@/lib/data";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { MapPin, ShoppingBag, Wallet } from "lucide-react";
import "./checkout.css";
async function send(data: object, url = "/api/store") {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || d.message || "Please try again");
  return d;
}
const enquiryHints = {
  contact: "What would you like to know?",
  order: "Include your order reference and tell us what happened.",
  product: "Which sweet or namkeen would you like to know more about?",
  "corporate-gifting":
    "Tell us the occasion, number of gifts and preferred delivery date.",
  "bulk-orders": "Include the products, quantities and delivery city.",
};

export function ContactForm({
  email,
  initialTopic,
}: {
  email: string;
  initialTopic: keyof typeof enquiryHints;
}) {
  const [topic, setTopic] = useState(initialTopic);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <form
      className="contact-form"
      onChange={() => {
        setError("");
        setSent(false);
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!message.trim()) return setError("Please enter a message.");
        const values = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          await send({
            action: "enquiry",
            email: values.get("email"),
            topic,
            message: message.trim(),
          });
          setMessage("");
          setSent(true);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Send an enquiry</h3>
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={200}
          defaultValue={email}
          disabled={busy}
          placeholder="you@example.com"
        />
      </label>
      <label>
        Enquiry topic
        <select
          name="topic"
          value={topic}
          disabled={busy}
          onChange={(e) =>
            setTopic(e.target.value as keyof typeof enquiryHints)
          }
        >
          <option value="contact">General enquiry</option>
          <option value="order">Order support</option>
          <option value="product">Product question</option>
          <option value="corporate-gifting">Corporate gifting</option>
          <option value="bulk-orders">Bulk orders</option>
        </select>
      </label>
      <label>
        Message <span>{message.length} / 500</span>
        <textarea
          name="message"
          rows={4}
          maxLength={500}
          required
          disabled={busy}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={enquiryHints[topic]}
        />
      </label>
      <button className="btn" disabled={busy}>
        {busy ? "Sending…" : "Send enquiry"}
      </button>
      {error && <output role="alert">{error}</output>}
      {sent && <output>Thank you. We’ve received your enquiry.</output>}
    </form>
  );
}

export function Form({
  action,
  fields = [],
  label = "Save",
  data = {},
  children,
  defaults = {},
  refresh = false,
}: {
  action: string;
  fields?: string[];
  label?: string;
  data?: Record<string, unknown>;
  children?: ReactNode;
  defaults?: Record<string, string>;
  refresh?: boolean;
}) {
  const router = useRouter();
  const [message, M] = useState(""),
    [busy, B] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        B(true);
        M("");
        try {
          const values = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          const body = {
            ...data,
            ...values,
            action,
            consent: values.consent === "on",
          };
          const auth: Record<string, string> = {
            login: "sign-in/email",
            register: "sign-up/email",
            logout: "sign-out",
            profile: "update-user",
            password: "change-password",
            forgot: "request-password-reset",
            reset: "reset-password",
          };
          const result = auth[action]
            ? await send(
                { ...values, ...data, redirectTo: "/forgot-password" },
                "/api/auth/" + auth[action],
              )
            : await send(
                action === "product"
                  ? { action, product: JSON.parse(values.product) }
                  : body,
              );
          if (action === "logout") {
            sessionStorage.removeItem("pending-checkout");
            localStorage.removeItem("guest-bag");
            useBag.setState({ items: [], wish: [] });
            localStorage.removeItem("guest-bag");
            router.replace("/");
            router.refresh();
          } else if (["login", "register", "reset"].includes(action)) {
            router.replace("/account");
            router.refresh();
          } else if (action === "profile") {
            M("Name updated.");
            router.refresh();
          } else if (action === "password") {
            form.reset();
            M("Password updated.");
          } else if (refresh) location.reload();
          else
            M(
              result.message ||
                (action === "forgot" ? "Check your email." : "Saved"),
            );
        } catch (e) {
          M(e instanceof Error ? e.message : "Try again");
        } finally {
          B(false);
        }
      }}
    >
      {fields.map((f) => (
        <label key={f}>
          {f.replace(/([A-Z])/g, " $1")}
          {["message", "value", "product"].includes(f) ? (
            <textarea
              name={f}
              rows={f === "product" ? 16 : 3}
              defaultValue={defaults[f]}
              required
            />
          ) : (
            <input
              name={f}
              autoComplete={
                f === "newPassword" ||
                (f === "password" && action === "register")
                  ? "new-password"
                  : /password/i.test(f)
                    ? "current-password"
                    : f === "name" || f === "email"
                      ? f
                      : undefined
              }
              minLength={
                f === "newPassword" ||
                (f === "password" && action === "register")
                  ? 10
                  : undefined
              }
              defaultValue={defaults[f]}
              type={
                f === "email"
                  ? "email"
                  : /password/i.test(f)
                    ? "password"
                    : "text"
              }
              required={!["expires", "shipment"].includes(f)}
            />
          )}
        </label>
      ))}
      {children}
      <button className="btn" disabled={busy}>
        {busy ? "Sending…" : label}
      </button>
      <output>{message}</output>
    </form>
  );
}
type Quote = {
  tax?: number;
  token: string;
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
};
export function Checkout({
  products,
  online,
  addresses,
  email,
}: {
  products: Product[];
  online: boolean;
  addresses: string[];
  email: string;
}) {
  const router = useRouter();
  const items = useBag((s) => s.items);
  const [recovery, setRecovery] = useState("");
  const [recovered, setRecovered] = useState<{
    recovered: string;
    order?: string;
    total: number;
    key?: string;
  }>();
  const [code, C] = useState(""),
    [pricing, setPricing] = useState<{
      items: Item[];
      code: string;
      quote?: Quote;
      error?: string;
    }>(),
    [error, E] = useState(""),
    [id, I] = useState(""),
    [busy, B] = useState(false);
  const current =
    pricing?.items === items && pricing.code === code ? pricing : undefined;
  const quote = current?.quote;
  const { register, handleSubmit, setValue } =
    useForm<Record<string, string>>();
  useEffect(() => {
    queueMicrotask(() => {
      const saved = sessionStorage.getItem("pending-checkout");
      const attempt = saved
        ? JSON.parse(saved)
        : { id: crypto.randomUUID(), recovery: crypto.randomUUID() };
      I(attempt.id);
      setRecovery(attempt.recovery);
    });
  }, []);
  useEffect(() => {
    let live = true;
    if (id && items.length)
      send({ action: "quote", items, code, id, recovery })
        .then((q) => {
          if (live && q.recovered) {
            setRecovered(q);
            return;
          }
          if (live) {
            setPricing({ items, code, quote: q });
          }
        })
        .catch((e) => {
          if (live) {
            setPricing({ items, code, error: e.message });
          }
        });
    return () => {
      live = false;
    };
  }, [items, id, code, recovery]);
  const [sdk, setSdk] = useState<"loading" | "ready" | "failed">("loading");
  const paymentScript = online && (
    <Script
      src="https://checkout.razorpay.com/v1/checkout.js"
      onReady={() => setSdk("ready")}
      onError={() => setSdk("failed")}
    />
  );
  const paymentError = sdk === "failed" && (
    <output>Razorpay could not load. Refresh to retry.</output>
  );
  function openPayment(d: { order?: string; key?: string; total: number }) {
    const Razorpay = (
      window as unknown as {
        Razorpay: new (o: object) => { open: () => void };
      }
    ).Razorpay;
    new Razorpay({
      order_id: d.order,
      key: d.key,
      amount: d.total,
      currency: "INR",
      modal: { ondismiss: () => router.push("/order/failed") },
      handler: async (r: Record<string, string>) => {
        try {
          await send({
            action: "verify",
            id,
            order: r.razorpay_order_id,
            payment: r.razorpay_payment_id,
            signature: r.razorpay_signature,
          });
          done();
        } catch {
          router.push("/order/failed");
        }
      },
    }).open();
  }
  function done() {
    const submitted = JSON.parse(
      sessionStorage.getItem("pending-checkout") || "{}",
    ).items;
    sessionStorage.removeItem("pending-checkout");
    if (!localStorage.getItem(id) && window.gtag) {
      window.gtag("event", "purchase", {
        transaction_id: id,
        value: (quote?.total ?? recovered?.total ?? 0) / 100,
        currency: "INR",
      });
      localStorage.setItem(id, "tracked");
    }
    if (JSON.stringify(submitted) === JSON.stringify(useBag.getState().items)) {
      useBag.setState({ items: [] });
      navigator.sendBeacon(
        "/api/store",
        new Blob(
          [
            JSON.stringify({
              action: "bag",
              items: [],
              wish: useBag.getState().wish,
            }),
          ],
          { type: "application/json" },
        ),
      );
    }
    router.push("/order/success?id=" + id);
  }
  if (recovered)
    return (
      <section>
        <h3>Order {id}</h3>
        <p>{recovered.recovered}</p>
        {recovered.recovered === "Pending" && recovered.order && (
          <>
            {paymentScript}
            {paymentError}
            <button
              className="btn"
              disabled={sdk !== "ready"}
              onClick={() => openPayment(recovered)}
            >
              Resume payment
            </button>
          </>
        )}
        {["Confirmed", "Paid", "Packed", "Dispatched", "Delivered"].includes(
          recovered.recovered,
        ) ? (
          <button className="btn" onClick={done}>
            View confirmation
          </button>
        ) : ["Expired", "Cancelled", "Refunded"].includes(
            recovered.recovered,
          ) ? (
          <button
            onClick={() => {
              sessionStorage.removeItem("pending-checkout");
              location.reload();
            }}
          >
            Start new checkout
          </button>
        ) : (
          <button onClick={() => location.reload()}>Check status again</button>
        )}
      </section>
    );
  return (
    <div className="checkout">
      <section className="order-summary">
        <h3>
          <ShoppingBag aria-hidden />
          Order summary
        </h3>
        <Cart products={products} checkout />
        {items.length > 0 && (
          <form
            className="coupon"
            onSubmit={(e) => {
              e.preventDefault();
              const entered = String(
                new FormData(e.currentTarget).get("code"),
              ).trim();
              if (!code && !entered) return;
              C(code ? "" : entered.toUpperCase());
              setPricing(undefined);
              E("");
            }}
          >
            <input
              key={code}
              defaultValue={code}
              readOnly={!!code}
              required
              maxLength={60}
              name="code"
              aria-label="Coupon"
              placeholder="Coupon code"
            />
            <button className="btn outline" disabled={busy}>
              {code ? "Remove" : "Apply"}
            </button>
          </form>
        )}
        {!!items.length && (
          <div aria-live="polite">
            {quote ? (
              <dl>
                <dt>Subtotal</dt>
                <dd>{money(quote.subtotal)}</dd>
                <dt>Shipping</dt>
                <dd>{quote.shipping ? money(quote.shipping) : "Free"}</dd>
                {quote.discount > 0 && (
                  <>
                    <dt>Coupon discount</dt>
                    <dd>−{money(quote.discount)}</dd>
                  </>
                )}
                {quote.tax !== undefined && (
                  <>
                    <dt>Included GST</dt>
                    <dd>{money(quote.tax)}</dd>
                  </>
                )}
                <dt>Total</dt>
                <dd>{money(quote.total)}</dd>
              </dl>
            ) : (
              <output>{current?.error || "Updating total…"}</output>
            )}
          </div>
        )}
      </section>
      {!!items.length && (
        <form
          className="delivery"
          onSubmit={handleSubmit(async (values) => {
            if (!quote || busy) return;
            E("");
            B(true);
            try {
              sessionStorage.setItem(
                "pending-checkout",
                JSON.stringify({ id, recovery, items }),
              );
              const d = await send({
                ...values,
                recovery,
                action: "order",
                items,
                id,
                code,
                token: quote?.token,
              });
              if (!d.order) return done();
              openPayment(d);
            } catch (e) {
              E(
                (e as Error).message +
                  " · Reference " +
                  id +
                  ". Refresh checkout to check the order before retrying.",
              );
              B(false);
            }
          })}
        >
          <h3>
            <MapPin aria-hidden />
            Delivery details
          </h3>
          {addresses.map((a) => (
            <button
              type="button"
              key={a}
              onClick={() => setValue("address", a)}
            >
              {a}
            </button>
          ))}
          {[
            ["name", "Full name", "name"],
            ["phone", "Mobile number", "tel-national", "10-digit number"],
            ["email", "Email address", "email"],
            [
              "address",
              "Street address",
              "street-address",
              "House number, street and locality",
            ],
            ["city", "City", "address-level2"],
            ["state", "State", "address-level1"],
            ["pin", "PIN code", "postal-code", "6-digit PIN"],
          ].map(([f, label, complete, placeholder]) => (
            <label
              key={f}
              className={
                f === "address" || f === "email"
                  ? "wide"
                  : ["city", "state", "pin"].includes(f)
                    ? "third"
                    : undefined
              }
            >
              {label}
              <input
                {...register(f)}
                autoComplete={complete}
                placeholder={placeholder}
                inputMode={f === "pin" || f === "phone" ? "numeric" : undefined}
                maxLength={f === "pin" ? 6 : f === "phone" ? 10 : undefined}
                defaultValue={f === "email" ? email : ""}
                type={f === "email" ? "email" : f === "phone" ? "tel" : "text"}
                required
                pattern={
                  f === "pin"
                    ? "[1-9][0-9]{5}"
                    : f === "phone"
                      ? "[6-9][0-9]{9}"
                      : undefined
                }
              />
            </label>
          ))}
          <label className="wide">
            Gift message or delivery instructions (optional)
            <textarea rows={2} maxLength={400} {...register("gift")} />
          </label>
          <h3>
            <Wallet aria-hidden />
            Payment
          </h3>
          <select className="wide" aria-label="Payment" {...register("method")}>
            <option value="cod">Cash on Delivery</option>
            {online && (
              <option value="online" disabled={sdk !== "ready"}>
                Razorpay · UPI / Cards / Net banking
              </option>
            )}
          </select>
          {paymentScript}
          {paymentError}
          {(error || current?.error) && (
            <output className="wide">{error || current?.error}</output>
          )}
          <button className="btn wide" disabled={!quote || busy}>
            {busy ? "Processing…" : "Place order"} {quote && money(quote.total)}
          </button>
        </form>
      )}
    </div>
  );
}
export function Addresses({ saved }: { saved: string[] }) {
  const [list, L] = useState(saved),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function save(address: string[], form?: HTMLFormElement) {
    setBusy(true);
    setMessage("");
    try {
      await send({ action: "address", address });
      L(address);
      form?.reset();
      setMessage(form ? "Address saved." : "Address removed.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!list.length && <p>Save a delivery address to use at checkout.</p>}
      {list.map((a, i) => (
        <p className="saved-address" key={i}>
          {a}
          <button
            disabled={busy}
            onClick={() => save(list.filter((_, j) => j !== i))}
          >
            Remove
          </button>
        </p>
      ))}
      {list.length < 12 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const address = String(
              new FormData(e.currentTarget).get("address"),
            ).trim();
            if (!address) return setMessage("Enter a delivery address.");
            if (list.includes(address))
              return setMessage("This address is already saved.");
            save([...list, address], e.currentTarget);
          }}
        >
          <label>
            New address
            <textarea
              rows={3}
              disabled={busy}
              maxLength={500}
              autoComplete="street-address"
              required
              name="address"
              placeholder="House, street and locality"
            />
          </label>
          <button className="btn" disabled={busy}>
            Save address
          </button>
        </form>
      ) : (
        <p>Remove an address to save another.</p>
      )}
      <output>{message}</output>
    </>
  );
}
export function Reorder({ items }: { items: Item[] }) {
  return (
    <>
      <button
        className="btn"
        onClick={() => useBag.setState({ items, panel: "Shopping bag" })}
      >
        Reorder · replace bag
      </button>
      <button className="btn outline" onClick={() => window.print()}>
        Print receipt
      </button>
    </>
  );
}
