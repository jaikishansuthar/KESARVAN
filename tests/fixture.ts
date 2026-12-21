import { migrate, db } from "../lib/db";
import { sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
async function seed() {
  if (
    process.env.DATABASE_URL ||
    !/^\.testdb\/run-\d+$/.test(process.env.LOCAL_DB || "") ||
    process.env.DEMO_MODE !== "true"
  )
    throw Error();
  await migrate(true);
  const password = await hashPassword("fixture-only-password");
  for (const role of ["support", "editor", "store"]) {
    const email = role + "@example.com";
    await db().execute(
      sql`insert into "user" values(${role},${role},${email},true,null,now(),now())`,
    );
    await db().execute(
      sql`insert into account(id,"userId","accountId","providerId",password,"createdAt","updatedAt") values(${role},${role},${role},'credential',${password},now(),now())`,
    );
    await db().execute(sql`insert into staff values(${role},${role})`);
  }
  await migrate(true);
  await db().execute(
    sql`insert into orders(id,email,details,total,status,payment) values('00000000-0000-4000-8000-000000000001','test@example.com','{"method":"online"}',10000,'Pending','order_fixture')`,
  );
  for (const qty of [null, 0, -1, 51]) {
    let rejected = false;
    try {
      await db().execute(
        sql`insert into order_items values('00000000-0000-4000-8000-000000000001','BK100-250',${qty},'{}')`,
      );
    } catch (e) {
      rejected = ["23502", "23514"].includes(
        (e as { cause: { code: string } }).cause?.code,
      );
    }
    if (!rejected) throw Error("Quantity constraint failed");
  }
}
seed()
  .then(() => process.exit(0))
  .catch(() => {
    console.error("Local fixture failed");
    process.exit(1);
  });
