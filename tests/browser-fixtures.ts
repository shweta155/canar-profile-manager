// Provision existing subscribers only in a fresh, temporary browser-test database.
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (process.env.NODE_ENV !== "qa" || process.env.DATABASE_URL || !dir ||
    existsSync(path.join(dir, ".local")))
  throw Error("Expected a new isolated QA directory");
process.chdir(dir);
const { ensureLocalSchema, pgliteClient } = await import("../server/db");
await ensureLocalSchema();
const pg = pgliteClient!;
try {
  for (const [email, plan, credits] of [
    ["ui@example.org", "Basic", 500],
    ["member@example.org", "Premium", 1000],
  ] as const) {
    const salt = randomBytes(16).toString("hex");
    const password = scryptSync("example-test-password", salt, 64).toString("hex") + "." + salt;
    await pg.query(`with account as (
        insert into users(email,password) values ($1,$2) returning id
      ) insert into subscriptions(user_id,plan_type,credits_allocated,credits_remaining,end_date)
        select id,$3,$4,$4,now()+interval '1 month' from account`, [email, password, plan, credits]);
  }
} finally {
  await pg.close();
}
