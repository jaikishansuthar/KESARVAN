import { db, ready } from "../lib/db";
import { sql } from "drizzle-orm";
async function main() {
  await ready();
  const [uid, role] = process.argv.slice(2);
  if (!uid || !role) throw Error("Provide exact trusted account ID and role");
  await db().execute(
    sql`insert into staff values(${uid},${role}) on conflict(uid) do update set role=excluded.role`,
  );
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
