import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/pglite";
import { drizzle as remote } from "drizzle-orm/postgres-js";
import { sql, SQL } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { seeds, content, Product, localImage } from "./data";
export const demo =
  process.env.DEMO_MODE === "true" ||
  (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production");
function connect() {
  if (process.env.DATABASE_URL)
    return remote(
      postgres(process.env.DATABASE_URL, { max: 5, prepare: false }),
    ) as unknown as ReturnType<typeof drizzle>;
  if (!demo) throw Error("Configure DATABASE_URL or DEMO_MODE=true locally");
  return drizzle(new PGlite(process.env.LOCAL_DB || ".localdb"));
}
type Db = ReturnType<typeof connect>;
const state = globalThis as typeof globalThis & {
  shopDatabase?: Db;
  shopReady?: Promise<void>;
};
export function db() {
  return (state.shopDatabase ??= connect());
}
export async function rows<T = Record<string, string>>(
  statement: SQL,
  client: Pick<Db, "execute"> = db(),
): Promise<T[]> {
  const r = await client.execute(statement);
  return (Array.isArray(r) ? r : r.rows) as T[];
}
export async function migrate(seed = false) {
  await db().transaction(async (tx) => {
    const migrations = [
      readFileSync("db/001.sql", "utf8"),
      readFileSync("db/002.sql", "utf8"),
    ];
    for (const migration of migrations)
      for (const s of migration.split(";"))
        if (s.trim()) await tx.execute(sql.raw(s));
    if (
      !(
        await rows(
          sql`select 1 from pg_constraint where conrelid='order_items'::regclass and conname='line_limit'`,
          tx,
        )
      ).length
    )
      await tx.execute(
        sql`alter table order_items add constraint line_limit check(qty between 1 and 50)`,
      );
    if (
      !seed ||
      (await rows(sql`select slug from products limit 1`, tx)).length
    )
      return;
    for (const { variants, slug, ...data } of seeds) {
      await tx.execute(
        sql`insert into products(slug,data,published) values(${slug},${JSON.stringify(data)},true)`,
      );
      for (const v of variants)
        await tx.execute(
          sql`insert into variants values(${v.sku},${slug},${v.grams},${v.price},${v.stock})`,
        );
    }
    for (const [k, v] of Object.entries(content))
      await tx.execute(
        sql`insert into content values(${k},${v}) on conflict do nothing`,
      );
    await tx.execute(
      sql`insert into coupons values('SWEET10',10,50000,null) on conflict do nothing`,
    );
  });
}
export function ready() {
  return (state.shopReady ??= process.env.DATABASE_URL
    ? Promise.resolve()
    : migrate(true));
}
export async function catalog(admin = false) {
  await ready();
  return (
    await rows<{ p: Product }>(
      sql`select data||jsonb_build_object('slug',slug,'published',published,'verified',verified,'variants',(select jsonb_agg(to_jsonb(v) order by grams) from variants v where product=slug),'rating',(select round(avg(rating),1) from reviews where product=slug and approved),'reviews',(select count(*) from reviews where product=slug and approved)) p from products where ${admin} or (published and (verified or ${demo})) order by (select min(sku) from variants where product=slug)`,
    )
  ).map((x) => x.p);
}
export async function cms(): Promise<Record<string, string>> {
  await ready();
  const data = Object.fromEntries(
    (await rows(sql`select * from content`))
      .filter((r) => !r.key.includes(" ") || r.key.endsWith("?"))
      .map((r) => [r.key, r.value]),
  );
  if (data.hero && !localImage.test(data.hero)) data.hero = "/hero.webp";
  return data;
}
