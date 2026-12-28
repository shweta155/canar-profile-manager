import {
  files,
  users,
  profiles,
  education,
  projects,
  skills,
  experiences,
  type InsertUser,
} from "@shared/schema";
import {
  duplicateKey,
  educationYears,
  fields,
  personalFields,
  personalSchema,
  records,
  sections,
  type Section,
} from "@shared/profile";
import { db, pool } from "./db";
import { eq, and, asc, sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import session from "express-session";
import connectPg from "connect-pg-simple";
import createMemoryStore from "memorystore";
import { createHash } from "node:crypto";
import { z } from "zod";

export type Tx = PgDatabase<any>;
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

const PostgresSessionStore = connectPg(session);
const MemoryStore = createMemoryStore(session);
export const storage = {
  sessionStore: pool
    ? new PostgresSessionStore({ pool, createTableIfMissing: true })
    : new MemoryStore({ checkPeriod: 86400000 }),
  async getUser(id: string) {
    return (await db.select().from(users).where(eq(users.id, id)))[0];
  },
  async getUserByEmail(email: string) {
    return (
      await db
        .select()
        .from(users)
        .where(sql`lower(${users.email})=lower(${email})`)
        .orderBy(sql`(${users.email}=${email}) desc`)
    )[0];
  },
  async getUserByUsername(login: string) {
    return (
      (await this.getUserByEmail(login)) ||
      (await db.select().from(users).where(eq(users.username, login)))[0]
    );
  },
  async createUser(user: InsertUser) {
    return (await db.insert(users).values(user).returning())[0];
  },
};

// Serialize profile and billing changes on the same account, including first purchases.
export function locked<T>(userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx: Tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    return work(tx);
  });
}

const tables = { education, projects, skills, experiences };
type Row = Record<string, any>;
const pick = (keys: readonly string[], row: Row) =>
  Object.fromEntries(keys.map((k) => [k, row[k]]));
export async function list(tx: Tx, section: Section, userId: string) {
  const table = tables[section];
  const rows = await tx
    .select()
    .from(table)
    .where(eq(table.userId, userId))
    .orderBy(asc(table.createdAt), asc(table.id));
  return rows.map(({ userId, createdAt, fingerprint, ...row }) =>
    section === "education" ? educationYears(row) : row,
  );
}

export async function profile(tx: Tx, userId: string, accountEmail?: string) {
  const [info] = await tx.select().from(profiles).where(eq(profiles.userId, userId));
  const result: Row = pick(personalFields, info || {});
  if (accountEmail) {
    result.email ||= accountEmail;
    result.shareSlug = info?.shareSlug;
  } else {
    delete result.phone;
    delete result.location;
  }
  for (const key of sections) result[key] = await list(tx, key, userId);
  return result;
}

// Compare the editor's original values under the same account lock as the write.
// Older API clients can still send a plain patch.
function checkOriginal(current: Row, expected: Row | undefined, keys: string[]) {
  if (!expected) return;
  for (const key of keys) {
    if (!Object.hasOwn(expected, key) || (expected[key] ?? null) !== (current[key] ?? null))
      throw new ApiError(
        409,
        "Saved information changed elsewhere. Your draft is still here.",
        "STALE",
      );
  }
}

export async function savePersonal(tx: Tx, user: Express.User, input: unknown) {
  const { expected, ...values } = z.record(z.unknown()).parse(input);
  const patch = personalSchema.parse(values);
  const [old] = await tx.select().from(profiles).where(eq(profiles.userId, user.id));
  const original: Row = { ...old, email: old?.email || user.email };
  checkOriginal(original, z.record(z.unknown()).optional().parse(expected), Object.keys(patch));
  for (const key of ["photoUrl", "cvUrl"] as const) {
    const url = patch[key];
    if (url && url !== old?.[key]) {
      const [upload] = await tx
        .select()
        .from(files)
        .where(
          and(
            eq(files.url, url),
            eq(files.userId, user.id),
            eq(files.kind, key === "photoUrl" ? "photo" : "cv"),
          ),
        );
      if (!upload) throw new ApiError(403, "Invalid upload owner or type");
    }
  }
  if (!Object.entries(patch).some(([k, v]) => v !== (original[k] ?? ""))) return false;
  if (old)
    await tx
      .update(profiles)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(profiles.userId, user.id));
  else await tx.insert(profiles).values({ ...patch, userId: user.id });
  return true;
}

const uuid = z.string().uuid();
const batch = z
  .object({
    changes: z.array(z.record(z.unknown())).max(200).default([]),
    deleted: z.array(uuid).max(200).default([]),
    confirmedDeletionCount: z.number().int().min(2).max(200).optional(),
    expected: z.record(uuid, z.record(z.unknown())).optional(),
  })
  .strict();

export async function saveSection(tx: Tx, userId: string, key: Section, input: unknown) {
  const { changes, deleted, expected, confirmedDeletionCount } = batch.parse(input);
  if (
    (deleted.length > 1 || confirmedDeletionCount !== undefined) &&
    (confirmedDeletionCount !== deleted.length || !expected)
  )
    throw new ApiError(400, "Review and confirm each selected removal before saving.");
  const table = tables[key];
  const current = await list(tx, key, userId);
  const existing = new Map<string, Row>(current.map((r) => [r.id, r]));
  const affected = new Set<string>();
  const supplied = new Set<string>();
  function own(id: string) {
    if (expected && !existing.has(id))
      throw new ApiError(
        409,
        "A saved entry was removed elsewhere. Your draft is still here.",
        "STALE",
      );
    if (!existing.has(id)) throw new ApiError(403, "This record is unavailable for this account.");
    if (supplied.has(id)) throw new ApiError(400, "Record supplied twice");
    supplied.add(id);
    affected.add(id);
    return existing.get(id)!;
  }
  for (const id of deleted) {
    const row = own(id);
    if (expected) checkOriginal(row, expected[id] || {}, fields[key]);
  }
  const edits: { id?: string; data: Row; fingerprint: string }[] = [];
  for (const { id: raw, ...patch } of changes) {
    const id = uuid.optional().parse(raw);
    const old = id ? own(id) : undefined;
    if (id && old && expected) checkOriginal(old, expected[id] || {}, Object.keys(patch));
    const values: Row = {};
    if (old) for (const field of fields[key]) if (old[field] != null) values[field] = old[field];
    const validated: Row = records[key].parse({ ...values, ...patch });
    // Validate the whole resulting record but write only the submitted changes.
    // In particular, defaults from parsing must not rewrite a legacy row on a no-op.
    const data: Row = old ? {} : validated;
    if (old) {
      for (const field of Object.keys(patch)) {
        const value = validated[field];
        const empty =
          field === "pursuing" || field === "currentlyWorking" ? false : value === "" ? "" : null;
        if (value !== (old[field] ?? empty)) data[field] = value;
      }
      if (!Object.keys(data).length) {
        affected.delete(id!);
        continue;
      }
      if (key === "education" && ["startYear", "endYear", "pursuing"].some((k) => k in data))
        Object.assign(data, pick(["startYear", "endYear", "pursuing", "duration"], validated));
      if (key === "experiences" && ["startDate", "endDate", "currentlyWorking"].some((k) => k in data))
        Object.assign(data, pick(["startDate", "endDate", "currentlyWorking", "duration"], validated));
      if (key === "projects" && ["startDate", "endDate"].some((k) => k in data))
        Object.assign(data, pick(["startDate", "endDate", "duration"], validated));
    }
    edits.push({ id, data, fingerprint: duplicateKey(key, { ...old, ...data }) });
  }
  const seen = new Set(current.filter((r) => !affected.has(r.id)).map((r) => duplicateKey(key, r)));
  for (const edit of edits) {
    if (seen.has(edit.fingerprint))
      throw new ApiError(409, "Duplicate entry in " + key + ". Review your entries.");
    seen.add(edit.fingerprint);
  }
  const scoped = (id: string) => and(eq(table.userId, userId), eq(table.id, id));
  for (const id of deleted) {
    const removed = await tx.delete(table).where(scoped(id)).returning({ id: table.id });
    if (removed.length !== 1 || removed[0].id !== id)
      throw new ApiError(
        409,
        "Could not verify the selected removal. Reload this section.",
        "STALE",
      );
  }
  // Release old keys before swaps. The transaction keeps intermediate states private.
  for (const { id } of edits)
    if (id) await tx.update(table).set({ fingerprint: null }).where(scoped(id));
  for (const { id, data, fingerprint } of edits) {
    const digest = createHash("sha256").update(fingerprint).digest("hex");
    if (id) {
      const updated = await tx
        .update(table)
        .set({ ...data, fingerprint: digest })
        .where(scoped(id))
        .returning({ id: table.id });
      if (updated.length !== 1 || updated[0].id !== id)
        throw new ApiError(409, "A record changed while saving. Reload this section.", "STALE");
    } else await tx.insert(table).values({ ...data, fingerprint: digest, userId });
  }
  return edits.length > 0;
}

export async function repeated(tx: Tx, userId: string, id: string | undefined, payload: unknown) {
  if (!id) return false;
  uuid.parse(id);
  const digest = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const result = await tx.execute(
    sql`select digest from save_requests where user_id=${userId} and request_id=${id}`,
  );
  if (result.rows.length) {
    if (result.rows[0].digest !== digest) throw new ApiError(409, "Request identifier reused");
    return true;
  }
  await tx.execute(
    sql`insert into save_requests(user_id,request_id,digest) values(${userId},${id},${digest})`,
  );
  return false;
}
