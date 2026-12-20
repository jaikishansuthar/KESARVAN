import { spawn } from "node:child_process";
const env = {
  ...process.env,
  SERVER_RUNNING: "1",
  BETTER_AUTH_URL: "http://localhost:3249",
  DEMO_MODE: "true",
  DATABASE_URL: "",
  LOCAL_DB: ".testdb/run-" + Date.now(),
  RAZOR_KEY: "",
  RESEND_KEY: "",
  GA_ID: "",
  CLARITY_ID: "",
};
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

