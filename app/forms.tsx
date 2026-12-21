"use client";
import { useState, useEffect, ReactNode } from "react";
import { useBag, Cart } from "./store";
import { money, Product, Item } from "@/lib/data";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Script from "next/script";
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
            localStorage.removeItem("guest-bag");
            useBag.setState({ items: [], wish: [] });
            localStorage.removeItem("guest-bag");
            router.replace("/");
            router.refresh();
          } else if (["login", "register", "reset"].includes(action)) {
            router.replace("/account");
            router.refresh();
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
  const [code, C] = useState(""),
    [quote, Q] = useState<Quote>(),
    [error, E] = useState(""),
    [id, I] = useState(""),
    [busy, B] = useState(false);
  const { register, handleSubmit, setValue } =
    useForm<Record<string, string>>();
  useEffect(() => {
    queueMicrotask(() => I(crypto.randomUUID()));
  }, []);
  useEffect(() => {
    let live = true;
    if (id && items.length)
      send({ action: "quote", items, code, id })
        .then((q) => {
          if (live) {
            Q(q);
            E("");
          }
        })
        .catch((e) => {
          if (live) {
            E(e.message);
            Q(undefined);
          }
        });
    return () => {
      live = false;
    };
  }, [items, id, code]);
  function done() {
    if (!localStorage.getItem(id) && window.gtag) {
      window.gtag("event", "purchase", {
        transaction_id: id,
        value: (quote?.total || 0) / 100,
        currency: "INR",
      });
      localStorage.setItem(id, "tracked");
    }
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
    router.push("/order/success?id=" + id);
  }
  return (
    <div className="split">
      <div>
        <Cart products={products} checkout />
        {items.length > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              C(String(new FormData(e.currentTarget).get("code")).trim());
            }}
          >
            <input name="code" aria-label="Coupon" placeholder="Coupon code" />
            <button className="btn outline">Apply coupon</button>
          </form>
        )}
        {quote && !!items.length && (
          <p>
            Shipping {money(quote.shipping)} · Discount {money(quote.discount)}
            <br />
            <strong>Total {money(quote.total)}</strong>
          </p>
        )}
      </div>
      {!!items.length && (
        <form
          onSubmit={handleSubmit(async (values) => {
            B(true);
            try {
              const d = await send({
                ...values,
                action: "order",
                items,
                id,
                code,
                token: quote?.token,
              });
              if (!d.order) return done();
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
            } catch (e) {
              E((e as Error).message);
              B(false);
            }
          })}
        >
          <h3>Delivery details</h3>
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
            "name",
            "email",
            "phone",
            "address",
            "city",
            "state",
            "pin",
            "gift",
          ].map((f) => (
            <label key={f}>
              {f === "gift"
                ? "Gift message or delivery instructions"
                : f === "pin"
                  ? "Pincode"
                  : f}
              <input
                {...register(f)}
                defaultValue={f === "email" ? email : ""}
                type={f === "email" ? "email" : "text"}
                required={f !== "gift"}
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
          <select aria-label="Payment" {...register("method")}>
            <option value="cod">Cash on Delivery</option>
            {online && (
              <option value="online">
                Razorpay · UPI / Cards / Net banking
              </option>
            )}
          </select>
          {online && (
            <Script src="https://checkout.razorpay.com/v1/checkout.js" />
          )}
          <output>{error}</output>
          <button className="btn" disabled={!quote || busy}>
            Place order {quote && money(quote.total)}
          </button>
        </form>
      )}
    </div>
  );
}
export function Addresses({ saved }: { saved: string[] }) {
  const [list, L] = useState(saved),
    [err, E] = useState("");
  async function save(address: string[]) {
    try {
      await send({ action: "address", address });
      L(address);
    } catch (e) {
      E((e as Error).message);
    }
  }
  return (
    <>
      {list.map((a, i) => (
        <p key={i}>
          {a}
          <button onClick={() => save(list.filter((_, j) => j !== i))}>
            Remove
          </button>
        </p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save([...list, String(new FormData(e.currentTarget).get("address"))]);
          e.currentTarget.reset();
        }}
      >
        <input
          required
          name="address"
          placeholder="House, street and locality"
        />
        <button className="btn">Save address</button>
        {err}
      </form>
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
