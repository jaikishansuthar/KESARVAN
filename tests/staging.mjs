import { chromium } from "@playwright/test";
// Run with node --import tsx tests/staging.mjs after a demo build.
import { execFileSync, spawn } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createHmac, randomUUID as uuid } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import postgres from "postgres";
import { createServer } from "node:net";
async function port() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const n = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return n;
}
const bin =
  process.env.PG_BIN ||
  ".testdb/pg-tools/node_modules/@embedded-postgres/windows-x64/native/bin";
const pg = (name, ...args) =>
  execFileSync(join(bin, name), args, { windowsHide: true, stdio: "inherit" });
mkdirSync(".testdb", { recursive: true });
const root = mkdtempSync(resolve(".testdb/staging-")),
  data = join(root, "data"),
  pw = join(root, "password");
const password = uuid(),
  appPassword = uuid(),
  dbPort = await port();
const connection = (user, pass) =>
  "postgres://" + user + ":" + pass + "@127.0.0.1:" + dbPort + "/postgres";
writeFileSync(pw, password + "\n", { mode: 0o600 });
try {
  pg(
    "initdb",
    "-D",
    data,
    "-U",
    "qa",
    "--pwfile=" + pw,
    "-A",
    "scram-sha-256",
    "--no-locale",
    "-E",
    "UTF8",
  );
} finally {
  unlinkSync(pw);
}
const ctl = (...args) => pg("pg_ctl", "-D", data, "-w", ...args);
ctl("-l", join(root, "pg.log"), "-o", "-h 127.0.0.1 -p " + dbPort, "start");
const servers = [];
const admin = postgres(connection("qa", password));
try {
  process.env.DATABASE_URL = connection("qa", password);
  process.env.DEMO_MODE = "true";
  const { migrate, db } = await import("../lib/db.ts");
  await migrate(true);
  await db().$client.end();
  await admin.unsafe(readFileSync("db/runtime-role.sql", "utf8"));
  await admin.unsafe(
    "alter role shop_runtime login password '" + appPassword + "'",
  );
  console.log(
    "PostgreSQL",
    (await admin`show server_version`)[0].server_version,
  );
  await admin`update products set verified=true`;
  const rate = { hsn: "1234", bps: 1000 };
  const products = Object.fromEntries(
    (await admin`select sku from variants`).map(({ sku }) => [sku, rate]),
  );
  const policy = {
    basis: "inclusive",
    seller: "QA",
    address: "Fixture",
    state: "Test",
    destinations: ["Test"],
    gstin: "X".repeat(15),
    series: "QA",
    products,
    shipping: rate,
  };
  const urls = [],
    secret = uuid(),
    hook = uuid(),
    cron = uuid(),
    auth = uuid();
  for (let i = 0; i < 2; i++) {
    const p = await port();
    urls.push("http://127.0.0.1:" + p);
    const child = spawn(
      process.execPath,
      [
        "--import",
        "./tests/staging-provider.mjs",
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        String(p),
      ],
      {
        stdio: "inherit",
        windowsHide: true,
        env: {
          ...process.env,
          DATABASE_URL: connection("shop_runtime", appPassword),
          BETTER_AUTH_URL: urls[0],
          BETTER_AUTH_SECRET: auth,
          TRUSTED_IP_HEADER: "x-fixture-ip",
          CRON_SECRET: cron,
          RAZOR_KEY: "",
          RAZOR_SECRET: "",
          RAZOR_WEBHOOK_SECRET: "",
          RAZORPAY_KEY_ID: "rzp_test_local",
          RAZORPAY_KEY_SECRET: secret,
          RAZORPAY_WEBHOOK_SECRET: hook,
          DEMO_MODE: "false",
          TAX_POLICY: JSON.stringify(policy),
          SHIPROCKET_TOKEN: uuid(),
          PICKUP_PIN: "334001",
          RESEND_KEY: uuid(),
          MAIL_FROM: "qa@example.com",
          GA_ID: "",
          CLARITY_ID: "",
        },
      },
    );
    servers.push(child);
    for (let tries = 0; ; tries++) {
      assert.ok(tries < 60 && child.exitCode === null, "server startup failed");
      if (
        (await fetch(urls[i] + "/api/jobs").catch(() => null))?.status === 405
      )
        break;
      await delay(250);
    }
  }
  const post = (i, body, path = "store", headers = {}) =>
    fetch(urls[i % 2] + "/api/" + path, {
      method: "POST",
      headers: {
        origin: urls[0],
        "content-type": "application/json",
        "x-fixture-ip": "192.0.2.8",
        ...headers,
      },
      body: JSON.stringify(body),
    });
  const ok = async (r) => {
    const res = await r;
    const text = await res.text();
    assert.equal(res.status, 200, text.slice(0, 150));
    return JSON.parse(text);
  };
  const sku = "BK100-250";
  await admin`update variants set stock=1 where sku=${sku}`;
  async function attempt(i, method = "cod") {
    const data = {
      items: [{ sku, qty: 1 }],
      code: "",
      id: uuid(),
      recovery: uuid(),
    };
    const quote = await ok(post(i, { ...data, action: "quote" }));
    return {
      ...data,
      action: "order",
      method,
      token: quote.token,
      name: "QA",
      email: "test@example.com",
      phone: "9999999999",
      address: "Street",
      city: "Test",
      state: "Test",
      pin: "334001",
      gift: "",
    };
  }
  const orders = await Promise.all(
    Array.from({ length: 8 }, (_, i) => attempt(i)),
  );
  const results = await Promise.all(orders.map((o, i) => post(i, o)));
  assert.deepEqual(
    results.map((r) => r.status).sort(),
    [200, 400, 400, 400, 400, 400, 400, 400],
  );
  const winner = orders[results.findIndex((r) => r.ok)];
  await Promise.all([0, 1].map((i) => ok(post(i, winner))));
  const stock = async () =>
    (await admin`select stock from variants where sku=${sku}`)[0].stock;
  assert.equal(await stock(), 0);
  assert.equal((await admin`select id from orders`).length, 1);
  const sessions =
    await admin`select pid from pg_stat_activity where usename='shop_runtime'`;
  assert.ok(sessions.length >= 2);
  console.log("Last unit and replay passed", sessions.length, "sessions");
  await admin`update variants set stock=2 where sku=${sku}`;
  const online = await attempt(0, "online");
  const checkout = await ok(post(0, online));
  assert.equal(checkout.key, "rzp_test_local");
  assert.deepEqual(await ok(post(1, online)), checkout);
  const sign = (key, data) =>
    createHmac("sha256", key).update(data).digest("hex");
  const payment = "pay_Z" + checkout.order.slice(6) + "Z" + checkout.total;
  const verify = {
    id: online.id,
    action: "verify",
    order: checkout.order,
    payment,
  };
  assert.equal(
    (await post(1, { ...verify, signature: "0".repeat(64) })).status,
    400,
  );
  const event = {
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: payment,
          order_id: checkout.order,
          amount: checkout.total,
          currency: "INR",
          captured: true,
          status: "captured",
          amount_refunded: 0,
        },
      },
    },
  };
  const webhook = () =>
    ok(
      post(1, event, "webhook", {
        "x-razorpay-signature": sign(hook, JSON.stringify(event)),
      }),
    );
  await Promise.all([
    webhook(),
    ok(
      post(0, {
        ...verify,
        signature: sign(secret, checkout.order + "|" + payment),
      }),
    ),
  ]);
  await webhook();
  assert.equal(
    (await admin`select status from orders where id=${online.id}`)[0].status,
    "Paid",
  );
  assert.equal((await admin`select id from events`).length, 1);
  console.log("Mock Razorpay create, verify, webhook race and replay passed");
  const abandoned = await attempt(1, "online");
  await ok(post(1, abandoned));
  await admin`update orders set created=now()-interval '1 hour' where id=${abandoned.id}`;
  const job = (i) =>
    ok(post(i, {}, "jobs", { authorization: "Bearer " + cron }));
  assert.equal((await post(0, {}, "jobs")).status, 403);
  await Promise.all([job(0), job(1)]);
  await job(1);
  assert.equal(await stock(), 1);
  assert.equal(
    (await admin`select status from orders where id=${abandoned.id}`)[0].status,
    "Expired",
  );
  const receipts =
    await admin`select done,details from jobs join orders on orders.id::text=jobs.data->>'id' where status in ('Confirmed','Paid')`;
  assert.equal(receipts.length, 2);
  assert.ok(receipts.every((r) => r.done && r.details.invoice.tax > 0));
  assert.equal(new Set(receipts.map((r) => r.details.invoice.number)).size, 2);
  console.log("Synthetic tax and mocked receipt delivery passed");
  console.log("Concurrent recovery and repeat passed");
  const burst = await Promise.all(
    Array.from({ length: 101 }, (_, i) =>
      post(i, { action: "pin", pin: "334001" }, "store", {
        "x-fixture-ip": "192.0.2.10",
      }),
    ),
  );
  assert.equal(burst.filter((r) => r.status === 200).length, 100);
  assert.equal(burst.filter((r) => r.status === 429).length, 1);
  await admin`update request_limits set expires=now()-interval '1 second'`;
  await ok(
    post(1, { action: "pin", pin: "334001" }, "store", {
      "x-fixture-ip": "192.0.2.10",
    }),
  );
  await job(0);
  assert.equal(
    (await admin`select bucket from request_limits where expires<now()`).length,
    0,
  );
  console.log("Distributed store limit, rollover and cleanup passed");

  const customer = { name: "Buyer", email: "qa@example.com", password: uuid() };
  for (const path of [
    "sign-up/email",
    "sign-in/email",
    "request-password-reset",
  ]) {
    for (let i = 0; i < 4; i++) {
      const data =
        path === "sign-up/email" && i
          ? { ...customer, email: "buyer" + i + "@example.com" }
          : path === "request-password-reset"
            ? { email: "unregistered@example.com" }
            : customer;
      const response = await post(i, data, "auth/" + path, {
        "x-fixture-ip": "192.0.2.11",
      });
      assert.equal(
        response.status,
        i === 3 ? 429 : 200,
        path + " " + i + " " + response.status,
      );
    }
  }
  console.log("Distributed signup, sign-in and password reset limits passed");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      extraHTTPHeaders: { "x-fixture-ip": "192.0.2.12" },
      serviceWorkers: "block",
      viewport: { width: 390, height: 800 },
    });
    page.setDefaultTimeout(10000);
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === urls[0]) return route.continue();
      if (url.href === "https://checkout.razorpay.com/v1/checkout.js")
        return route.fulfill({
          contentType: "application/javascript",
          body: "window.Razorpay=class{constructor(options){this.options=options}on(event,handler){this.options[event]=handler}open(){window.session=this.options}}",
        });
      return route.abort();
    });
    const login = await page.request.post(urls[0] + "/api/auth/sign-in/email", {
      headers: { origin: urls[0] }, data: customer,
    });
    assert.equal(login.status(), 200);
    const fields = [
      "name",
      "email",
      "phone",
      "address",
      "city",
      "state",
      "pin",
    ];
    const field = (k) => page.locator("main input[name=" + k + "]");
    await page.goto(urls[0] + "/account/addresses");
    for (const k of fields) await field(k).fill(online[k]);
    await page.getByRole("button", { name: "Save address" }).click();
    await page.getByText("Address saved.").waitFor();
    await page.goto(urls[0] + "/product/kaju-katli");
    await page.locator(".detail").getByText("Add to bag").click();
    await page.goto(urls[0] + "/checkout");
    await page.getByRole("button", { name: /Street/ }).click();
    for (const k of fields) assert.equal(await field(k).inputValue(), online[k]);
    await page.getByLabel("Payment", { exact: true }).selectOption("online");
    await page.getByRole("button", { name: /Place order/ }).click();
    await page.waitForFunction(() => window.session?.order_id);
    const first = await page.evaluate(() => window.session.order_id);
    await page.evaluate(() => window.session.modal.ondismiss());
    await page.waitForURL("**/order/failed");
    assert.equal(await stock(), 1);
    assert.equal((await admin`select status from orders where payment=${first}`)[0].status, "Failed");
    await page.getByText("Start checkout again").click();
    assert.equal(await field("address").inputValue(), "");
    for (const k of fields) await field(k).fill(online[k]);
    await page.getByLabel("Payment", { exact: true }).selectOption("online");
    await page.getByRole("button", { name: /Place order/ }).click();
    await page.waitForFunction((id) => window.session?.order_id && window.session.order_id !== id, first);
    const current = await page.evaluate(() => ({
      id: window.session.order_id,
      amount: window.session.amount,
      key: window.session.key,
    }));
    assert.notEqual(current.id, first);
    assert.equal(current.key, "rzp_test_local");
    const pid = "pay_Z" + current.id.slice(6) + "Z" + current.amount;
    await page.evaluate((r) => window.session.handler(r), {
      razorpay_order_id: current.id,
      razorpay_payment_id: pid,
      razorpay_signature: sign(secret, current.id + "|" + pid),
    });
    await page.waitForURL("**/order/success?id=*");
    const paid =
      await admin`select status,total from orders where payment=${current.id}`;
    assert.equal(paid.length, 1);
    assert.equal(paid[0].status, "Paid");
    assert.equal(paid[0].total, current.amount);
    console.log(
      "Mobile saved address, dismissal, fresh checkout and signed callback passed",
    );
  } finally {
    await browser.close();
  }
} finally {
  for (const child of servers) child.kill();
  await admin.end();
  ctl("-m", "fast", "stop");
}
