import { isIP } from "node:net";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { demo, ready, rows } from "./db";

export async function throttle(
  req: Request,
  scope: string,
  max: number,
  seconds: number,
) {
  // The ingress must overwrite this single-address header and block direct access.
  const header = process.env.TRUSTED_IP_HEADER;
  const address = header ? req.headers.get(header) : demo ? "127.0.0.1" : null;
  if (!address || !isIP(address))
    return Response.json(
      { error: "Client address unavailable" },
      { status: 503 },
    );
  const bucket = createHash("sha256")
    .update(scope + "|" + address)
    .digest("hex");
  await ready();
  const [row] = await rows<{ hits: number }>(sql`
    insert into request_limits as r(bucket,hits,expires)
    values(${bucket},1,now()+${seconds}*interval '1 second')
    on conflict(bucket) do update set
      hits=case when r.expires<=now() then 1 else r.hits+1 end,
      expires=case when r.expires<=now() then excluded.expires else r.expires end
    returning hits`);
  if (row.hits > max)
    return Response.json(
      { error: "Try again later" },
      { status: 429, headers: { "Retry-After": String(seconds) } },
    );
}
