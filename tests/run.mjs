import { spawn, spawnSync } from "node:child_process";
const env = {
  ...process.env,
  SERVER_RUNNING: "1",
  BETTER_AUTH_URL: "http://localhost:3249",
  DEMO_MODE: "true",
  TRUSTED_IP_HEADER: "x-fixture-ip",
  TAX_POLICY: "",
  DATABASE_URL: "",
  LOCAL_DB: ".testdb/run-" + Date.now(),
  BETTER_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(),
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
  RAZOR_SECRET: "",
  RAZOR_WEBHOOK_SECRET: crypto.randomUUID(),
  SHIPROCKET_TOKEN: "",
  CRON_SECRET: "",
  RAZOR_KEY: "",
  RESEND_KEY: "",
  GA_ID: "",
  CLARITY_ID: "",
};
if (
  spawnSync(process.execPath, ["--import", "tsx", "tests/fixture.ts"], {
    env,
    stdio: "inherit",
  }).status !== 0
)
  throw Error("Fixture setup failed");
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3249"],
  { env, stdio: "inherit" },
);
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Server stopped");
    try {
      if ((await fetch(env.BETTER_AUTH_URL)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const tests = spawn(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test"],
    { env, stdio: "inherit" },
  );
  process.exitCode = await new Promise((resolve) =>
    tests.once("exit", (code) => resolve(code ?? 1)),
  );
} finally {
  server.kill();
}
