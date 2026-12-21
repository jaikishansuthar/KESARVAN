import { getAuth } from "@/lib/auth";
import { throttle } from "@/lib/limits";
export async function GET(req: Request) {
  if (
    req.method === "POST" &&
    /\/(?:sign-up\/email|update-user)\/?$/.test(new URL(req.url).pathname)
  ) {
    const data = await req
      .clone()
      .json()
      .catch(() => null);
    if (
      !data ||
      [
        "id",
        "role",
        "roles",
        "permissions",
        "staff",
        "isAdmin",
        "emailVerified",
        "userId",
        "metadata",
      ].some((k) => Object.hasOwn(data, k))
    )
      return Response.json(
        { message: "Invalid account fields" },
        { status: 400 },
      );
  }
  const action = new URL(req.url).pathname
    .replace(/\/$/, "")
    .split("/api/auth/")[1];
  if (
    req.method === "POST" &&
    [
      "sign-in/email",
      "sign-up/email",
      "request-password-reset",
      "reset-password",
    ].includes(action)
  ) {
    const limited = await throttle(
      req,
      action,
      3,
      action.includes("reset") ? 60 : 10,
    );
    if (limited) return limited;
  }
  return (await getAuth()).handler(req);
}
export const POST = GET;
