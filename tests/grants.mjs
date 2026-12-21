import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
try {
  for (const f of ["001", "002", "runtime-role"])
    await db.exec(readFileSync("db/" + f + ".sql", "utf8"));
  await db.exec("create role visitor; set role visitor");
  await assert.rejects(db.query("select * from orders"), { code: "42501" });
  await db.exec("reset role; set role shop_runtime");
  await db.query("select role from staff");
  for (const stmt of [
    "update staff set role='owner'",
    "delete from records",
    "update orders set total=1",
    "delete from redemptions",
  ])
    await assert.rejects(db.query(stmt), { code: "42501" });
  await db.query("update orders set status='Packed' where false");
  await assert.rejects(
    db.query(
      "insert into variants(sku,stock,price,grams) values('fixture',-1,1,1)",
    ),
    { code: "23514" },
  );
  console.log("Local database privileges passed");
} finally {
  await db.close();
}
