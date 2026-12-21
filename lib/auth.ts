import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import * as schema from "./schema";
import { db, ready, rows } from "./db";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
export async function mail(to: string, subject: string, text: string) {
  if (!process.env.RESEND_KEY) throw Error("Email unavailable");
  const r = await fetch("https://api.resend.com/emails", {
    signal: AbortSignal.timeout(8000),
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
  });
  if (!r.ok) throw Error("Email unavailable");
}
function configure() {
  return betterAuth({
    logger: { disabled: true },
    advanced: {
      ipAddress: {
        ipAddressHeaders: [process.env.TRUSTED_IP_HEADER || "x-local-client"],
      },
    },
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        mail(
          user.email,
          "Reset your password",
          "Reset your password at " + url,
        ),
    },
    rateLimit: { enabled: true },
  });
}
let auth: ReturnType<typeof configure>;
export async function getAuth() {
  await ready();
  return (auth ??= configure());
}
export async function viewer() {
  const u = (
    await (await getAuth()).api.getSession({ headers: await headers() })
  )?.user;
  if (u)
    return {
      ...u,
      role: (await rows(sql`select role from staff where uid=${u.id}`))[0]
        ?.role,
    };
}
