import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import pg from "pg";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import ws from "ws";
import fs from "fs";
import path from "path";
import * as schema from "@shared/schema";

const databaseUrl = process.env.DATABASE_URL;

let pool: NeonPool | pg.Pool | null = null;
let pgliteClient: PGlite | null = null;
let db: any;

if (databaseUrl) {
  const isNeon = databaseUrl.includes("neon.tech");
  if (isNeon) {
    neonConfig.webSocketConstructor = ws;
    pool = new NeonPool({ connectionString: databaseUrl });
    db = drizzleNeon({ client: pool as NeonPool, schema });
  } else {
    pool = new pg.Pool({ connectionString: databaseUrl });
    db = drizzlePg(pool as pg.Pool, { schema });
  }
} else {
  const dataDir =
    process.env.NODE_ENV === "test"
      ? "memory://"
      : process.env.VERCEL
        ? path.resolve("/tmp", ".local", "pgdata")
        : path.resolve(process.cwd(), ".local", "pgdata");
  if (dataDir !== "memory://") fs.mkdirSync(dataDir, { recursive: true });
  pgliteClient = new PGlite(dataDir);
  db = drizzlePglite(pgliteClient, { schema });
}

export async function ensureLocalSchema() {
  const exec = pgliteClient
    ? (sqlText: string) => pgliteClient!.exec(sqlText)
    : pool
      ? (sqlText: string) => pool!.query(sqlText)
      : null;
  if (!exec) return;

  await exec(`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email varchar(255) NOT NULL UNIQUE,
      password text NOT NULL,
      username varchar(100),
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan_type varchar(20) NOT NULL,
      credits_allocated integer NOT NULL,
      credits_remaining integer NOT NULL,
      active boolean DEFAULT true,
      start_date timestamp DEFAULT now(),
      end_date timestamp,
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS credit_purchases (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      credits integer NOT NULL,
      amount integer NOT NULL,
      purchase_date timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name varchar(255),
      email varchar(255),
      bio text,
      photo_url text,
      cv_url text,
      share_slug varchar(100) UNIQUE,
      updated_at timestamp DEFAULT now(),
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS education (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      degree varchar(255),
      university varchar(255),
      duration varchar(100),
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS projects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name varchar(255),
      description text,
      link text,
      duration varchar(100),
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS skills (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name varchar(100),
      proficiency varchar(50),
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS experiences (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role varchar(255),
      company varchar(255),
      duration varchar(100),
      description text,
      created_at timestamp DEFAULT now()
    );

  `);
  await exec(fs.readFileSync(path.resolve("migrations/001_canar.sql"), "utf8"));
  await exec(fs.readFileSync(path.resolve("migrations/002_stripe_test.sql"), "utf8"));
  await exec(fs.readFileSync(path.resolve("migrations/003_validation_fields.sql"), "utf8"));
  await exec(fs.readFileSync(path.resolve("migrations/004_upload_data.sql"), "utf8"));
}

export { pool, db, pgliteClient };
