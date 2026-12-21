import { getAuth } from "@/lib/auth";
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
  return (await getAuth()).handler(req);
}
export const POST = GET;
