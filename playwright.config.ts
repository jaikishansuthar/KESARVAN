import { defineConfig } from "@playwright/test";
const baseURL = "http://localhost:3249";
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL,
    channel: "chrome",
    extraHTTPHeaders: { "x-fixture-ip": "192.0.2.1" },
  },
  webServer: process.env.SERVER_RUNNING
    ? undefined
    : {
        command: "node node_modules/next/dist/bin/next start -p 3249",
        url: baseURL,
        timeout: 90000,
        env: {
          BETTER_AUTH_URL: baseURL,
          DEMO_MODE: "true",
          LOCAL_DB: ".testdb",
          DATABASE_URL: "",
        },
      },
});
