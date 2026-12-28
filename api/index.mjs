var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  FIELD_LIMITS: () => FIELD_LIMITS,
  checkouts: () => checkouts,
  creditPurchases: () => creditPurchases,
  creditPurchasesRelations: () => creditPurchasesRelations,
  education: () => education,
  educationRelations: () => educationRelations,
  experiences: () => experiences,
  experiencesRelations: () => experiencesRelations,
  files: () => files,
  insertCreditPurchaseSchema: () => insertCreditPurchaseSchema,
  insertEducationSchema: () => insertEducationSchema,
  insertExperienceSchema: () => insertExperienceSchema,
  insertProfileSchema: () => insertProfileSchema,
  insertProjectSchema: () => insertProjectSchema,
  insertSkillSchema: () => insertSkillSchema,
  insertSubscriptionSchema: () => insertSubscriptionSchema,
  insertUserSchema: () => insertUserSchema,
  profiles: () => profiles,
  profilesRelations: () => profilesRelations,
  projects: () => projects,
  projectsRelations: () => projectsRelations,
  saveRequests: () => saveRequests,
  skills: () => skills,
  skillsRelations: () => skillsRelations,
  stripeEvents: () => stripeEvents,
  subscriptions: () => subscriptions,
  subscriptionsRelations: () => subscriptionsRelations,
  users: () => users,
  usersRelations: () => usersRelations
});
import { sql, relations } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  timestamp,
  boolean,
  primaryKey,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users, subscriptions, creditPurchases, profiles, education, projects, skills, experiences, checkouts, stripeEvents, saveRequests, files, usersRelations, subscriptionsRelations, profilesRelations, educationRelations, projectsRelations, skillsRelations, experiencesRelations, creditPurchasesRelations, insertUserSchema, insertSubscriptionSchema, insertProfileSchema, insertEducationSchema, insertProjectSchema, insertSkillSchema, insertExperienceSchema, insertCreditPurchaseSchema, FIELD_LIMITS;
var init_schema = __esm({
  "shared/schema.ts"() {
    "use strict";
    users = pgTable("users", {
      id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
      email: varchar("email", { length: 255 }).notNull().unique(),
      password: text("password").notNull(),
      username: varchar("username", { length: 100 }),
      createdAt: timestamp("created_at").defaultNow()
    });
    subscriptions = pgTable(
      "subscriptions",
      {
        id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
        userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
        planType: varchar("plan_type", { length: 20 }).notNull(),
        // 'Basic' or 'Premium'
        creditsAllocated: integer("credits_allocated").notNull(),
        creditsRemaining: integer("credits_remaining").notNull(),
        cancelAtEnd: boolean("cancel_at_end").notNull().default(false),
        demo: boolean("demo").default(false).notNull(),
        active: boolean("active").default(true),
        startDate: timestamp("start_date").defaultNow(),
        endDate: timestamp("end_date"),
        createdAt: timestamp("created_at").defaultNow()
      },
      (table) => [
        uniqueIndex("one_active").on(table.userId).where(sql`active`)
      ]
    );
    creditPurchases = pgTable("credit_purchases", {
      id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
      credits: integer("credits").notNull(),
      amount: integer("amount").notNull(),
      // Amount in paise
      checkoutId: uuid("checkout_id").references(() => checkouts.id),
      paymentIntent: text("payment_intent"),
      purchaseDate: timestamp("purchase_date").defaultNow()
    }, (t) => [
      uniqueIndex("credit_purchase_checkout").on(t.checkoutId),
      uniqueIndex("credit_purchase_payment").on(t.paymentIntent)
    ]);
    profiles = pgTable("profiles", {
      id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
      userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
      name: varchar("name", { length: 255 }),
      email: varchar("email", { length: 255 }),
      phone: text("phone"),
      location: text("location"),
      title: text("title"),
      linkedin: text("linkedin"),
      website: text("website"),
      github: text("github"),
      bio: text("bio"),
      photoUrl: text("photo_url"),
      cvUrl: text("cv_url"),
      shareSlug: varchar("share_slug", { length: 100 }).unique(),
      updatedAt: timestamp("updated_at").defaultNow(),
      createdAt: timestamp("created_at").defaultNow()
    });
    education = pgTable(
      "education",
      {
        fingerprint: text("fingerprint"),
        id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
        userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
        specialization: text("specialization"),
        startYear: integer("start_year"),
        endYear: integer("end_year"),
        pursuing: boolean("pursuing").default(false),
        degree: varchar("degree", { length: 255 }),
        university: varchar("university", { length: 255 }),
        duration: varchar("duration", { length: 100 }),
        cgpa: varchar("cgpa", { length: 10 }),
        cgpaScale: varchar("cgpa_scale", { length: 10 }),
        percentage: varchar("percentage", { length: 10 }),
        createdAt: timestamp("created_at").defaultNow()
      },
      (table) => [uniqueIndex("unique_education").on(table.userId, table.fingerprint)]
    );
    projects = pgTable(
      "projects",
      {
        fingerprint: text("fingerprint"),
        id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
        userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
        name: varchar("name", { length: 255 }),
        role: varchar("role", { length: 100 }),
        description: text("description"),
        technologies: text("technologies"),
        link: text("link"),
        githubUrl: text("github_url"),
        startDate: varchar("start_date", { length: 20 }),
        endDate: varchar("end_date", { length: 20 }),
        duration: varchar("duration", { length: 100 }),
        createdAt: timestamp("created_at").defaultNow()
      },
      (table) => [uniqueIndex("unique_projects").on(table.userId, table.fingerprint)]
    );
    skills = pgTable(
      "skills",
      {
        fingerprint: text("fingerprint"),
        id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
        userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
        name: varchar("name", { length: 100 }),
        proficiency: varchar("proficiency", { length: 50 }),
        // 'Beginner', 'Intermediate', 'Advanced', 'Expert'
        createdAt: timestamp("created_at").defaultNow()
      },
      (table) => [uniqueIndex("unique_skills").on(table.userId, table.fingerprint)]
    );
    experiences = pgTable(
      "experiences",
      {
        fingerprint: text("fingerprint"),
        id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
        userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
        role: varchar("role", { length: 255 }),
        company: varchar("company", { length: 255 }),
        employmentType: varchar("employment_type", { length: 50 }),
        location: varchar("location", { length: 150 }),
        startDate: varchar("start_date", { length: 20 }),
        endDate: varchar("end_date", { length: 20 }),
        currentlyWorking: boolean("currently_working").default(false),
        duration: varchar("duration", { length: 100 }),
        description: text("description"),
        createdAt: timestamp("created_at").defaultNow()
      },
      (table) => [uniqueIndex("unique_experiences").on(table.userId, table.fingerprint)]
    );
    checkouts = pgTable(
      "checkouts",
      {
        id: uuid("id").defaultRandom().primaryKey(),
        userId: uuid("user_id").notNull().references(() => users.id),
        product: text("product").notNull(),
        amount: integer("amount").notNull(),
        currency: text("currency").notNull().default("INR"),
        credits: integer("credits").notNull(),
        status: text("status").notNull().default("pending"),
        previousId: uuid("previous_id"),
        provider: text("provider"),
        sessionId: text("session_id"),
        paymentIntent: text("payment_intent"),
        subscriptionId: uuid("subscription_id").references(() => subscriptions.id),
        settledAt: timestamp("settled_at", { withTimezone: true }),
        createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
      },
      (t) => [
        uniqueIndex("pending_order").on(t.userId, t.product).where(sql`status='pending'`),
        uniqueIndex("checkout_session").on(t.sessionId),
        uniqueIndex("checkout_payment").on(t.paymentIntent),
        uniqueIndex("checkout_subscription").on(t.subscriptionId),
        uniqueIndex("one_stripe_checkout").on(t.userId).where(sql`provider='stripe_test' AND status IN ('creating','open','processing','review')`)
      ]
    );
    stripeEvents = pgTable("stripe_events", {
      eventId: text("event_id").primaryKey(),
      checkoutId: uuid("checkout_id").notNull().references(() => checkouts.id),
      eventType: text("event_type").notNull(),
      receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull()
    });
    saveRequests = pgTable(
      "save_requests",
      {
        userId: uuid("user_id").notNull().references(() => users.id),
        requestId: uuid("request_id").notNull(),
        digest: text("digest").notNull()
      },
      (t) => [primaryKey({ columns: [t.userId, t.requestId] })]
    );
    files = pgTable("uploaded_files", {
      url: text("url").primaryKey(),
      userId: uuid("user_id").notNull().references(() => users.id),
      kind: text("kind").notNull(),
      data: text("data")
    });
    usersRelations = relations(users, ({ one, many }) => ({
      subscriptions: many(subscriptions),
      profile: one(profiles),
      education: many(education),
      projects: many(projects),
      skills: many(skills),
      experiences: many(experiences),
      creditPurchases: many(creditPurchases)
    }));
    subscriptionsRelations = relations(subscriptions, ({ one }) => ({
      user: one(users, { fields: [subscriptions.userId], references: [users.id] })
    }));
    profilesRelations = relations(profiles, ({ one }) => ({
      user: one(users, { fields: [profiles.userId], references: [users.id] })
    }));
    educationRelations = relations(education, ({ one }) => ({
      user: one(users, { fields: [education.userId], references: [users.id] })
    }));
    projectsRelations = relations(projects, ({ one }) => ({
      user: one(users, { fields: [projects.userId], references: [users.id] })
    }));
    skillsRelations = relations(skills, ({ one }) => ({
      user: one(users, { fields: [skills.userId], references: [users.id] })
    }));
    experiencesRelations = relations(experiences, ({ one }) => ({
      user: one(users, { fields: [experiences.userId], references: [users.id] })
    }));
    creditPurchasesRelations = relations(creditPurchases, ({ one }) => ({
      user: one(users, { fields: [creditPurchases.userId], references: [users.id] })
    }));
    insertUserSchema = createInsertSchema(users).omit({
      id: true,
      createdAt: true
    });
    insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
      id: true,
      createdAt: true
    });
    insertProfileSchema = createInsertSchema(profiles).omit({
      id: true,
      createdAt: true,
      updatedAt: true
    });
    insertEducationSchema = createInsertSchema(education).omit({
      id: true,
      createdAt: true
    });
    insertProjectSchema = createInsertSchema(projects).omit({
      id: true,
      createdAt: true
    });
    insertSkillSchema = createInsertSchema(skills).omit({
      id: true,
      createdAt: true
    });
    insertExperienceSchema = createInsertSchema(experiences).omit({
      id: true,
      createdAt: true
    });
    insertCreditPurchaseSchema = createInsertSchema(creditPurchases).omit({
      id: true,
      purchaseDate: true
    });
    FIELD_LIMITS = {
      profile: {
        name: { min: 2, max: 50 },
        email: { min: 5, max: 254 },
        bio: { min: 10, max: 1e3 }
      },
      education: {
        degree: { min: 2, max: 120 },
        university: { min: 2, max: 150 },
        duration: { min: 4, max: 50 }
      },
      project: {
        name: { min: 2, max: 120 },
        duration: { min: 4, max: 50 },
        description: { min: 10, max: 1e3 },
        link: { min: 10, max: 500 }
      },
      skill: {
        name: { min: 1, max: 60 }
      },
      experience: {
        company: { min: 2, max: 120 },
        role: { min: 2, max: 120 },
        duration: { min: 4, max: 50 },
        description: { min: 10, max: 1500 }
      }
    };
  }
});

// server/db.ts
var db_exports = {};
__export(db_exports, {
  db: () => db,
  ensureLocalSchema: () => ensureLocalSchema,
  pgliteClient: () => pgliteClient,
  pool: () => pool
});
import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import pg from "pg";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import ws from "ws";
import fs from "fs";
import path from "path";
async function ensureLocalSchema() {
  const exec = pgliteClient ? (sqlText) => pgliteClient.exec(sqlText) : pool ? (sqlText) => pool.query(sqlText) : null;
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
var databaseUrl, pool, pgliteClient, db;
var init_db = __esm({
  "server/db.ts"() {
    "use strict";
    init_schema();
    databaseUrl = process.env.DATABASE_URL;
    pool = null;
    pgliteClient = null;
    if (databaseUrl) {
      const isNeon = databaseUrl.includes("neon.tech");
      if (isNeon) {
        neonConfig.webSocketConstructor = ws;
        pool = new NeonPool({ connectionString: databaseUrl });
        db = drizzleNeon({ client: pool, schema: schema_exports });
      } else {
        pool = new pg.Pool({ connectionString: databaseUrl });
        db = drizzlePg(pool, { schema: schema_exports });
      }
    } else {
      const dataDir = process.env.NODE_ENV === "test" ? "memory://" : process.env.VERCEL ? path.resolve("/tmp", ".local", "pgdata") : path.resolve(process.cwd(), ".local", "pgdata");
      if (dataDir !== "memory://") fs.mkdirSync(dataDir, { recursive: true });
      pgliteClient = new PGlite(dataDir);
      db = drizzlePglite(pgliteClient, { schema: schema_exports });
    }
  }
});

// api/handler.ts
import express from "express";

// server/routes.ts
init_schema();
import { raw } from "express";
import { createServer } from "node:http";
import path3 from "node:path";
import fs3 from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { z as z6 } from "zod";
import { eq as eq4, or, and as and4 } from "drizzle-orm";

// shared/profile.ts
import { z } from "zod";
var sections = ["education", "projects", "skills", "experiences"];
var PROFILE_SAVE_COST = 5;
var personalFields = [
  "name",
  "email",
  "title",
  "phone",
  "location",
  "bio",
  "website",
  "linkedin",
  "github",
  "photoUrl",
  "cvUrl"
];
var PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];
var EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Internship",
  "Contract",
  "Freelance"
];
var CGPA_SCALES = ["10", "4"];
var COUNTRY_CODES = [
  { code: "+91", label: "India (+91)", minDigits: 10, maxDigits: 10 },
  { code: "+1", label: "US / Canada (+1)", minDigits: 10, maxDigits: 10 },
  { code: "+44", label: "UK (+44)", minDigits: 10, maxDigits: 11 },
  { code: "+61", label: "Australia (+61)", minDigits: 9, maxDigits: 9 },
  { code: "+49", label: "Germany (+49)", minDigits: 10, maxDigits: 11 },
  { code: "+33", label: "France (+33)", minDigits: 9, maxDigits: 9 },
  { code: "+65", label: "Singapore (+65)", minDigits: 8, maxDigits: 8 },
  { code: "+971", label: "UAE (+971)", minDigits: 9, maxDigits: 9 },
  { code: "+81", label: "Japan (+81)", minDigits: 10, maxDigits: 10 }
];
var normalize = (value = "") => value.trim().replace(/\s+/g, " ").toLowerCase();
function parsePhone(phone) {
  const raw2 = (phone || "").trim();
  if (!raw2) return { countryCode: "+91", localNumber: "" };
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const entry of sorted) {
    if (raw2.startsWith(entry.code + " ")) {
      return { countryCode: entry.code, localNumber: raw2.slice(entry.code.length + 1).trim() };
    }
    if (raw2.startsWith(entry.code)) {
      return { countryCode: entry.code, localNumber: raw2.slice(entry.code.length).trim() };
    }
  }
  return { countryCode: "+91", localNumber: raw2 };
}
function validatePhone(value) {
  const raw2 = (value || "").trim();
  if (!raw2) return true;
  const { countryCode, localNumber } = parsePhone(raw2);
  if (!/^\d+$/.test(localNumber)) return false;
  if (countryCode === "+91") {
    return /^\d{10}$/.test(localNumber);
  }
  const spec = COUNTRY_CODES.find((c) => c.code === countryCode);
  if (spec) {
    return localNumber.length >= spec.minDigits && localNumber.length <= spec.maxDigits;
  }
  return localNumber.length >= 7 && localNumber.length <= 15;
}
function safeLink(input) {
  const text2 = input?.trim();
  if (!text2 || /[\s\\]/.test(text2) || /^[^/]*:/.test(text2) && !/^https?:\/\//i.test(text2) && !/^[\w.-]+\.\w+:\d+(\/|$)/.test(text2))
    return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text2) ? text2 : "https://" + text2);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !url.hostname.includes(".") || url.hostname.split(".").some((x) => !x || /^-|-$/.test(x)))
      return "";
    return url.href;
  } catch {
    return "";
  }
}
function isValidLinkedInUrl(input) {
  const href = safeLink(input);
  if (!input?.trim()) return true;
  if (!href) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return false;
    return /^\/(in|pub)\/[^/]+/i.test(url.pathname);
  } catch {
    return false;
  }
}
function isValidGitHubProfileUrl(input) {
  const href = safeLink(input);
  if (!input?.trim()) return true;
  if (!href) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return false;
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.length === 1 && /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(parts[0]);
  } catch {
    return false;
  }
}
function isValidGitHubRepoUrl(input) {
  const href = safeLink(input);
  if (!input?.trim()) return true;
  if (!href) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return false;
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.length >= 2 && /^[\w.-]+$/.test(parts[0]) && /^[\w.-]+$/.test(parts[1]);
  } catch {
    return false;
  }
}
function isValidDateString(value) {
  if (!value?.trim()) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const [y, m, d] = value.trim().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
function todayIsoDate() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function hasDuplicateTechnologies(value) {
  if (!value?.trim()) return false;
  const items = value.split(",").map((s) => normalize(s)).filter(Boolean);
  return new Set(items).size !== items.length;
}
function validatePasswordStrength(password) {
  if (password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 256) return "Password must be at most 256 characters";
  if (!/[A-Z]/.test(password)) return "Password must include at least one uppercase letter";
  if (!/[a-z]/.test(password)) return "Password must include at least one lowercase letter";
  if (!/[0-9]/.test(password)) return "Password must include at least one number";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must include at least one special character";
  return null;
}
var label = z.string().trim().min(1, "This field is required").max(255).transform((s) => s.replace(/\s+/g, " "));
var personName = z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name must be at most 100 characters").regex(/^[A-Za-z\s]+$/, "Use letters and spaces only").transform((s) => s.replace(/\s+/g, " "));
var link = z.string().trim().max(500, "URL must be at most 500 characters").refine((x) => !x || safeLink(x), "Enter a valid HTTP or HTTPS address").transform(safeLink);
var notes = z.string().trim().max(1e5, "Text is too long");
var MAX_DESCRIPTION_WORDS = 200;
var countWords = (value = "") => value.trim().split(/\s+/).filter(Boolean).length;
var notes1000 = notes.refine(
  (value) => countWords(value) <= MAX_DESCRIPTION_WORDS,
  `Maximum ${MAX_DESCRIPTION_WORDS} words`
);
var upload = z.string().regex(/^$|^\/uploads\/[\w.-]+$/);
var personalSchema = z.object({
  name: personName,
  email: z.string().trim().email("Enter a valid email address").max(254, "Email must be at most 254 characters").refine(
    (v) => v.toLowerCase().endsWith("@gmail.com"),
    "Only @gmail.com email addresses are allowed"
  ),
  title: z.string().trim().max(100, "Professional title must be at most 100 characters"),
  location: z.string().trim().max(150, "Location must be at most 150 characters"),
  phone: z.string().trim().min(1, "Phone number is required").max(40, "Phone number is too long").refine(
    validatePhone,
    "Enter a valid 10-digit phone number for +91"
  ),
  bio: notes1000,
  website: link,
  linkedin: link.refine(
    isValidLinkedInUrl,
    "Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username)"
  ),
  github: link.refine(
    isValidGitHubProfileUrl,
    "Enter a valid GitHub profile URL (e.g. https://github.com/username)"
  ),
  photoUrl: upload,
  cvUrl: upload
}).partial().strict();
var year = z.number().int().min(1900);
var optionalDate = z.string().trim().max(20).refine(isValidDateString, "Enter a valid date (YYYY-MM-DD)");
var records = {
  skills: z.object({
    name: label.pipe(
      z.string().min(1, "Skill name is required").max(50, "Skill name must be at most 50 characters")
    ),
    proficiency: z.string().trim().max(50).refine(
      (v) => !v || PROFICIENCY_LEVELS.includes(v),
      "Select a valid proficiency level"
    ).default("")
  }).strict(),
  projects: z.object({
    name: label.pipe(
      z.string().min(2, "Project name must be at least 2 characters").max(150, "Project name must be at most 150 characters")
    ),
    role: z.string().trim().max(100, "Project role must be at most 100 characters").optional().default(""),
    description: notes1000.default(""),
    technologies: z.string().trim().max(500, "Technologies must be at most 500 characters").refine(
      (v) => !hasDuplicateTechnologies(v),
      "Remove duplicate technologies (case-insensitive)"
    ).optional().default(""),
    link: link.default(""),
    githubUrl: link.refine(
      isValidGitHubRepoUrl,
      "Enter a valid GitHub repository URL (e.g. https://github.com/user/repo)"
    ).optional().default(""),
    startDate: optionalDate.optional().default(""),
    endDate: optionalDate.optional().default(""),
    duration: z.string().trim().max(100, "Duration must be at most 100 characters").default("")
  }).strict().refine(
    (x) => !x.startDate || !x.endDate || x.endDate >= x.startDate,
    "End date cannot be earlier than start date"
  ).transform((x) => ({
    ...x,
    duration: x.duration || (x.startDate ? x.endDate ? `${x.startDate} \u2013 ${x.endDate}` : `${x.startDate} \u2013 Present` : "")
  })),
  experiences: z.object({
    company: label.pipe(
      z.string().min(2, "Company name must be at least 2 characters").max(150, "Company name must be at most 150 characters")
    ),
    role: label.pipe(
      z.string().min(2, "Job title must be at least 2 characters").max(100, "Job title must be at most 100 characters")
    ),
    employmentType: z.string().trim().max(50).refine(
      (v) => !v || EMPLOYMENT_TYPES.includes(v),
      "Select a valid employment type"
    ).optional().default(""),
    location: z.string().trim().max(150, "Location must be at most 150 characters").optional().default(""),
    startDate: optionalDate.refine((v) => !v || v <= todayIsoDate(), "Start date cannot be in the future").optional().default(""),
    endDate: optionalDate.refine((v) => !v || v <= todayIsoDate(), "End date cannot be in the future").optional().default(""),
    currentlyWorking: z.boolean().optional().default(false),
    description: notes1000.default(""),
    duration: z.string().trim().max(100, "Duration must be at most 100 characters").default("")
  }).strict().refine(
    (x) => !!x.duration || !!x.startDate,
    "Provide a start date or employment duration"
  ).refine(
    (x) => x.currentlyWorking || !x.startDate || !x.endDate || x.endDate >= x.startDate,
    "End date cannot be earlier than start date"
  ).transform((x) => ({
    ...x,
    endDate: x.currentlyWorking ? "" : x.endDate,
    duration: x.duration || (x.startDate ? `${x.startDate} \u2013 ${x.currentlyWorking ? "Present" : x.endDate || "Present"}` : "")
  })),
  education: z.object({
    degree: label.pipe(z.string().max(100, "Degree must be at most 100 characters")),
    university: label.pipe(
      z.string().min(2, "Institution name must be at least 2 characters").max(150, "Institution name must be at most 150 characters")
    ),
    specialization: z.string().trim().max(100, "Field of study must be at most 100 characters").default(""),
    startYear: year.max((/* @__PURE__ */ new Date()).getFullYear(), "Start year cannot be in the future"),
    endYear: year.max(9999).nullable().default(null),
    pursuing: z.boolean().default(false),
    cgpa: z.string().trim().max(10).nullable().optional().default(null),
    cgpaScale: z.enum(CGPA_SCALES).nullable().optional().default("10"),
    percentage: z.string().trim().max(10).nullable().optional().default(null)
  }).strict().refine(
    (x) => x.pursuing ? x.endYear === null : x.endYear !== null && x.endYear >= x.startYear,
    "Choose an end year on or after the start year, or select Currently Pursuing"
  ).refine((x) => {
    if (!x.cgpa) return true;
    const num = Number(x.cgpa);
    const scale = Number(x.cgpaScale || "10");
    return !Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= scale;
  }, "CGPA must be a valid number within the selected grading scale").refine((x) => {
    if (!x.percentage) return true;
    const num = Number(x.percentage);
    return !Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= 100;
  }, "Percentage must be between 0 and 100").transform((x) => ({
    ...x,
    duration: x.startYear + " \u2013 " + (x.pursuing ? "Present" : x.endYear)
  }))
};
var fields = {
  skills: ["name", "proficiency"],
  projects: [
    "name",
    "role",
    "link",
    "githubUrl",
    "technologies",
    "startDate",
    "endDate",
    "duration",
    "description"
  ],
  experiences: [
    "company",
    "role",
    "employmentType",
    "location",
    "startDate",
    "endDate",
    "currentlyWorking",
    "duration",
    "description"
  ],
  education: [
    "degree",
    "university",
    "specialization",
    "startYear",
    "endYear",
    "pursuing",
    "cgpa",
    "cgpaScale",
    "percentage"
  ]
};
function educationYears(row) {
  if (row.startYear) return row;
  const match = row.duration?.match(
    /^\s*(\d{4})\s*(?:-|–|—|to)\s*(\d{4}|present|current|pursuing)\s*$/i
  );
  return match ? { ...row, startYear: +match[1], endYear: +match[2] || null, pursuing: !Number(match[2]) } : row;
}
function duplicateKey(section, row) {
  const r = section === "education" ? educationYears(row) : row;
  const clean = (v) => normalize(v || "");
  switch (section) {
    case "skills":
      return clean(r.name);
    case "experiences":
      return JSON.stringify([
        clean(r.company),
        clean(r.role),
        clean(r.duration).replace(/\s*[-–—]\s*/g, "-")
      ]);
    case "education":
      return JSON.stringify([
        clean(r.university),
        clean(r.degree),
        clean(r.specialization),
        r.startYear || clean(r.duration),
        r.endYear || null,
        !!r.pursuing
      ]);
    case "projects":
      return JSON.stringify([
        clean(r.name),
        safeLink(r.link).replace(/^https?:\/\//, "").replace(/\/$/, "")
      ]);
  }
}

// server/routes.ts
init_db();

// server/auth.ts
import passport from "passport";
import { Strategy } from "passport-local";
import session2 from "express-session";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import { promisify } from "node:util";
import { z as z3 } from "zod";

// server/storage.ts
init_schema();
init_db();
import { eq, and, asc, sql as sql2 } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import createMemoryStore from "memorystore";
import { createHash } from "node:crypto";
import { z as z2 } from "zod";
var ApiError = class extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
  status;
  code;
};
var PostgresSessionStore = connectPg(session);
var MemoryStore = createMemoryStore(session);
var storage = {
  sessionStore: pool ? new PostgresSessionStore({ pool, createTableIfMissing: true }) : new MemoryStore({ checkPeriod: 864e5 }),
  async getUser(id) {
    return (await db.select().from(users).where(eq(users.id, id)))[0];
  },
  async getUserByEmail(email) {
    return (await db.select().from(users).where(sql2`lower(${users.email})=lower(${email})`).orderBy(sql2`(${users.email}=${email}) desc`))[0];
  },
  async getUserByUsername(login) {
    return await this.getUserByEmail(login) || (await db.select().from(users).where(eq(users.username, login)))[0];
  },
  async createUser(user) {
    return (await db.insert(users).values(user).returning())[0];
  }
};
function locked(userId, work) {
  return db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    return work(tx);
  });
}
var tables = { education, projects, skills, experiences };
var pick = (keys, row) => Object.fromEntries(keys.map((k) => [k, row[k]]));
async function list(tx, section, userId) {
  const table = tables[section];
  const rows = await tx.select().from(table).where(eq(table.userId, userId)).orderBy(asc(table.createdAt), asc(table.id));
  return rows.map(
    ({ userId: userId2, createdAt, fingerprint, ...row }) => section === "education" ? educationYears(row) : row
  );
}
async function profile(tx, userId, accountEmail) {
  const [info] = await tx.select().from(profiles).where(eq(profiles.userId, userId));
  const result = pick(personalFields, info || {});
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
function checkOriginal(current, expected, keys) {
  if (!expected) return;
  for (const key of keys) {
    if (!Object.hasOwn(expected, key) || (expected[key] ?? null) !== (current[key] ?? null))
      throw new ApiError(
        409,
        "Saved information changed elsewhere. Your draft is still here.",
        "STALE"
      );
  }
}
async function savePersonal(tx, user, input) {
  const { expected, ...values } = z2.record(z2.unknown()).parse(input);
  const patch = personalSchema.parse(values);
  const [old] = await tx.select().from(profiles).where(eq(profiles.userId, user.id));
  const original = { ...old, email: old?.email || user.email };
  checkOriginal(original, z2.record(z2.unknown()).optional().parse(expected), Object.keys(patch));
  for (const key of ["photoUrl", "cvUrl"]) {
    const url = patch[key];
    if (url && url !== old?.[key]) {
      const [upload2] = await tx.select().from(files).where(
        and(
          eq(files.url, url),
          eq(files.userId, user.id),
          eq(files.kind, key === "photoUrl" ? "photo" : "cv")
        )
      );
      if (!upload2) throw new ApiError(403, "Invalid upload owner or type");
    }
  }
  if (!Object.entries(patch).some(([k, v]) => v !== (original[k] ?? ""))) return false;
  if (old)
    await tx.update(profiles).set({ ...patch, updatedAt: /* @__PURE__ */ new Date() }).where(eq(profiles.userId, user.id));
  else await tx.insert(profiles).values({ ...patch, userId: user.id });
  return true;
}
var uuid2 = z2.string().uuid();
var batch = z2.object({
  changes: z2.array(z2.record(z2.unknown())).max(200).default([]),
  deleted: z2.array(uuid2).max(200).default([]),
  confirmedDeletionCount: z2.number().int().min(2).max(200).optional(),
  expected: z2.record(uuid2, z2.record(z2.unknown())).optional()
}).strict();
async function saveSection(tx, userId, key, input) {
  const { changes, deleted, expected, confirmedDeletionCount } = batch.parse(input);
  if ((deleted.length > 1 || confirmedDeletionCount !== void 0) && (confirmedDeletionCount !== deleted.length || !expected))
    throw new ApiError(400, "Review and confirm each selected removal before saving.");
  const table = tables[key];
  const current = await list(tx, key, userId);
  const existing = new Map(current.map((r) => [r.id, r]));
  const affected = /* @__PURE__ */ new Set();
  const supplied = /* @__PURE__ */ new Set();
  function own(id) {
    if (expected && !existing.has(id))
      throw new ApiError(
        409,
        "A saved entry was removed elsewhere. Your draft is still here.",
        "STALE"
      );
    if (!existing.has(id)) throw new ApiError(403, "This record is unavailable for this account.");
    if (supplied.has(id)) throw new ApiError(400, "Record supplied twice");
    supplied.add(id);
    affected.add(id);
    return existing.get(id);
  }
  for (const id of deleted) {
    const row = own(id);
    if (expected) checkOriginal(row, expected[id] || {}, fields[key]);
  }
  const edits = [];
  for (const { id: raw2, ...patch } of changes) {
    const id = uuid2.optional().parse(raw2);
    const old = id ? own(id) : void 0;
    if (id && old && expected) checkOriginal(old, expected[id] || {}, Object.keys(patch));
    const values = {};
    if (old) {
      for (const field of fields[key]) if (old[field] != null) values[field] = old[field];
    }
    const validated = records[key].parse({ ...values, ...patch });
    const data = old ? {} : validated;
    if (old) {
      for (const field of Object.keys(patch)) {
        const value = validated[field];
        const empty = field === "pursuing" || field === "currentlyWorking" ? false : value === "" ? "" : null;
        if (value !== (old[field] ?? empty)) data[field] = value;
      }
      if (!Object.keys(data).length) {
        affected.delete(id);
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
  const scoped = (id) => and(eq(table.userId, userId), eq(table.id, id));
  for (const id of deleted) {
    const removed = await tx.delete(table).where(scoped(id)).returning({ id: table.id });
    if (removed.length !== 1 || removed[0].id !== id)
      throw new ApiError(
        409,
        "Could not verify the selected removal. Reload this section.",
        "STALE"
      );
  }
  for (const { id } of edits)
    if (id) await tx.update(table).set({ fingerprint: null }).where(scoped(id));
  for (const { id, data, fingerprint } of edits) {
    const digest = createHash("sha256").update(fingerprint).digest("hex");
    if (id) {
      const updated = await tx.update(table).set({ ...data, fingerprint: digest }).where(scoped(id)).returning({ id: table.id });
      if (updated.length !== 1 || updated[0].id !== id)
        throw new ApiError(409, "A record changed while saving. Reload this section.", "STALE");
    } else await tx.insert(table).values({ ...data, fingerprint: digest, userId });
  }
  return edits.length > 0;
}
async function repeated(tx, userId, id, payload) {
  if (!id) return false;
  uuid2.parse(id);
  const digest = createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  const result = await tx.execute(
    sql2`select digest from save_requests where user_id=${userId} and request_id=${id}`
  );
  if (result.rows.length) {
    if (result.rows[0].digest !== digest) throw new ApiError(409, "Request identifier reused");
    return true;
  }
  await tx.execute(
    sql2`insert into save_requests(user_id,request_id,digest) values(${userId},${id},${digest})`
  );
  return false;
}

// server/auth.ts
var derive = promisify(scrypt);
var identity = ({ id, email, username }) => ({ id, email, username });
function getTokenSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "test") return randomBytes(32).toString("hex");
  const secretPath = process.env.VERCEL ? path2.resolve("/tmp", ".local", "token.secret") : path2.resolve(process.cwd(), ".local", "token.secret");
  try {
    return fs2.readFileSync(secretPath, "utf8").trim();
  } catch {
    const generated = randomBytes(32).toString("hex");
    try {
      fs2.mkdirSync(path2.dirname(secretPath), { recursive: true });
      fs2.writeFileSync(secretPath, generated, "utf8");
    } catch {
    }
    return generated;
  }
}
var tokenSecret = getTokenSecret();
function signAuthToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      username: user.username ?? null,
      exp: Date.now() + 864e5
    })
  ).toString("base64url");
  const sig = createHmac("sha256", tokenSecret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyAuthToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac("sha256", tokenSecret).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data?.id === "string" && typeof data?.email === "string" && typeof data?.exp === "number" && data.exp > Date.now()) {
      return { id: data.id, email: data.email, username: data.username ?? null };
    }
  } catch {
    return null;
  }
  return null;
}
var registration = z3.object({
  email: z3.string().trim().email("Enter a valid email address").max(254, "Email must be at most 254 characters").toLowerCase().refine((v) => v.endsWith("@gmail.com"), "Only @gmail.com email addresses are allowed"),
  username: z3.string().trim().min(1, "Username is required").max(30, "Username must be at most 30 characters").optional(),
  password: z3.string().min(8, "Password must be at least 8 characters").max(256, "Password must be at most 256 characters").superRefine((val, ctx) => {
    const err = validatePasswordStrength(val);
    if (err) ctx.addIssue({ code: z3.ZodIssueCode.custom, message: err });
  })
}).strict();
var requireAuth = (req, res, next) => {
  if (!req.isAuthenticated() && !req.user)
    return void res.status(401).json({ message: "Please log in." });
  const userId = req.user?.id;
  const expected = req.get("X-Account");
  if (expected && expected !== userId)
    return void res.status(403).json({ message: "Account changed. Refresh the page." });
  next();
};
function setupAuth(app2) {
  const production = process.env.NODE_ENV === "production";
  if (production && !process.env.SESSION_SECRET) throw Error("Set SESSION_SECRET in production");
  app2.use(
    session2({
      secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
      resave: false,
      saveUninitialized: false,
      store: storage.sessionStore,
      cookie: { secure: production, httpOnly: true, sameSite: "lax", maxAge: 864e5 }
    })
  );
  app2.use(passport.initialize(), passport.session());
  function readCookieToken(cookieHeader) {
    if (!cookieHeader) return null;
    for (const part of cookieHeader.split(";")) {
      const idx = part.indexOf("=");
      if (idx > 0 && part.slice(0, idx).trim() === "canar_token") {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
    return null;
  }
  app2.use(async (req, _res, next) => {
    if (!req.user) {
      const auth = req.get("Authorization");
      const rawToken = auth?.startsWith("Bearer ") ? auth.slice(7).trim() : readCookieToken(req.get("cookie"));
      if (rawToken) {
        const claims = verifyAuthToken(rawToken);
        if (claims) {
          try {
            let user = await storage.getUser(claims.id);
            if (!user && !process.env.DATABASE_URL) {
              const { db: db2 } = await Promise.resolve().then(() => (init_db(), db_exports));
              const { users: users2 } = await Promise.resolve().then(() => (init_schema(), schema_exports));
              await db2.insert(users2).values({
                id: claims.id,
                email: claims.email,
                username: claims.username,
                password: "token-restored"
              }).onConflictDoNothing();
              user = await storage.getUser(claims.id);
            }
            if (user) req.user = identity(user);
          } catch {
          }
        }
      }
    }
    next();
  });
  passport.use(
    new Strategy(async (login, password, done) => {
      try {
        const user = await storage.getUserByUsername(login.trim());
        if (!user || !/^[a-f0-9]{128}\.[a-f0-9]{32}$/.test(user.password)) return done(null, false);
        const [hash, salt] = user.password.split(".");
        const match = timingSafeEqual(
          Buffer.from(hash, "hex"),
          await derive(password, salt, 64)
        );
        done(null, match ? identity(user) : false);
      } catch (e) {
        done(e);
      }
    })
  );
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user ? identity(user) : false);
    } catch (e) {
      done(e);
    }
  });
  app2.post("/api/register", async (req, res, next) => {
    const result = registration.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });
    const { email, username, password } = result.data;
    try {
      if (await storage.getUserByEmail(email))
        return res.status(409).json({ message: "Email already registered" });
      const salt = randomBytes(16).toString("hex");
      const hash = await derive(password, salt, 64);
      const user = identity(
        await storage.createUser({ email, username, password: hash.toString("hex") + "." + salt })
      );
      req.login(user, (err) => {
        if (err) return next(err);
        const token = signAuthToken(user);
        res.cookie("canar_token", token, {
          httpOnly: true,
          sameSite: "lax",
          secure: production,
          maxAge: 864e5
        });
        res.status(201).json({ ...user, token });
      });
    } catch (e) {
      if (e.code === "23505") return res.status(409).json({ message: "Email already registered" });
      next(e);
    }
  });
  app2.post("/api/login", (req, res, next) => {
    const parsed = z3.object({
      username: z3.string().trim().min(1, "Email is required").max(254).toLowerCase().refine((v) => v.endsWith("@gmail.com"), "Only @gmail.com email addresses are allowed"),
      password: z3.string().min(1, "Password is required").max(1024)
    }).safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: parsed.error.issues[0].message });
    passport.authenticate("local", (err, user) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: "Incorrect email or password" });
      req.login(user, (e) => {
        if (e) return next(e);
        const token = signAuthToken(user);
        res.cookie("canar_token", token, {
          httpOnly: true,
          sameSite: "lax",
          secure: production,
          maxAge: 864e5
        });
        res.json({ ...user, token });
      });
    })(req, res, next);
  });
  app2.post("/api/logout", requireAuth, (req, res, next) => {
    req.logout(
      (err) => err ? next(err) : req.session.destroy((e) => {
        if (e) return next(e);
        res.clearCookie("connect.sid").clearCookie("canar_token").sendStatus(204);
      })
    );
  });
  app2.get("/api/user", requireAuth, (req, res) => res.json(req.user));
}

// server/billing.ts
init_schema();
import { eq as eq2, and as and2, desc, sql as sql3, gte } from "drizzle-orm";
import { z as z4 } from "zod";
var demo = !process.env.DATABASE_URL && process.env.NODE_ENV === "test" || !!process.env.VERCEL && !process.env.STRIPE_SECRET_KEY || process.argv.includes("--demo") && !process.env.DATABASE_URL && (process.env.NODE_ENV || "development") === "development" && (!process.env.HOST || process.env.HOST === "127.0.0.1");
var razorpayDemo = demo && (process.env.NODE_ENV || "development") !== "test" && (process.argv.includes("--demo") || !!process.env.VERCEL && !process.env.STRIPE_SECRET_KEY);
var features = ["Unlimited PDF exports", "Public profile sharing", "Photo and CV uploads"];
var plans = [
  { id: "basic", name: "Basic", price: 199900, credits: 500, features },
  {
    id: "premium",
    name: "Premium",
    price: 299900,
    credits: 1e3,
    features: [...features, "Priority support"]
  }
];
var packs = [
  { id: "small", price: 5e4, credits: 100 },
  { id: "medium", price: 2500, credits: 250 },
  { id: "large", price: 5e3, credits: 500 }
];
async function latest(tx, userId) {
  const [row] = await tx.select().from(subscriptions).where(and2(eq2(subscriptions.userId, userId), ...demo ? [] : [eq2(subscriptions.demo, false)])).orderBy(desc(subscriptions.active), desc(subscriptions.createdAt), desc(subscriptions.id)).limit(1);
  return row;
}
async function balance(tx, userId) {
  const row = await latest(tx, userId);
  const status = !row ? "None" : !row.active ? "Cancelled" : row.endDate && row.endDate <= /* @__PURE__ */ new Date() ? row.cancelAtEnd ? "Cancelled" : "Expired" : "Active";
  return {
    status,
    cancelAtEnd: row?.cancelAtEnd,
    hasSubscription: status === "Active",
    planType: row?.planType,
    startDate: row?.startDate,
    endDate: row?.endDate,
    creditsRemaining: status === "Active" ? row.creditsRemaining : 0,
    heldCredits: status === "Active" ? 0 : row?.creditsRemaining || 0,
    demo: !!row?.demo
  };
}
async function requireCredits(tx, userId) {
  const info = await balance(tx, userId);
  if (!info.hasSubscription) throw new ApiError(403, "Select a subscription to save changes.", "PLAN");
  const updated = await tx.update(subscriptions).set({ creditsRemaining: sql3`${subscriptions.creditsRemaining}-${PROFILE_SAVE_COST}` }).where(
    and2(
      eq2(subscriptions.userId, userId),
      eq2(subscriptions.active, true),
      gte(subscriptions.creditsRemaining, PROFILE_SAVE_COST),
      sql3`(end_date is null or end_date > now())`,
      ...demo ? [] : [eq2(subscriptions.demo, false)]
    )
  ).returning();
  if (updated.length !== 1)
    throw new ApiError(403, "Insufficient credits. Please top up to save.", "CREDITS");
}
async function previewPlan(tx, userId, name) {
  const item = plans.find((plan) => plan.name === name);
  if (!item) throw new ApiError(400, "Invalid subscription plan.");
  const current = await balance(tx, userId);
  if (current.hasSubscription && current.planType === name)
    throw new ApiError(409, "You already have this plan.");
  if (current.creditsRemaining || current.heldCredits)
    throw new ApiError(409, "Plan changes and renewals are on hold while you have unused credits.");
  return item;
}
function paymentUnavailable() {
  throw new ApiError(503, "Stripe test checkout is unavailable.", "PAYMENT_UNAVAILABLE");
}
async function topup(tx, userId, input) {
  const { packId } = z4.object({ packId: z4.string() }).strict().parse(input);
  const pack = packs.find((item) => item.id === packId);
  if (!pack) throw new ApiError(400, "Invalid credit pack selection.");
  if (!(await balance(tx, userId)).hasSubscription)
    throw new ApiError(403, "An active subscription is required for a top-up.");
  return pack;
}

// server/routes.ts
init_schema();

// server/stripe.ts
init_schema();
init_db();
import Stripe from "stripe";
import { and as and3, eq as eq3, inArray, sql as sql4 } from "drizzle-orm";
import { z as z5 } from "zod";
var provider = "stripe_test";
var pending = ["creating", "open", "processing", "review"];
var uuid3 = z5.string().uuid();
function configure() {
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret, APP_URL: app2 } = process.env;
  if (!demo || !key?.startsWith("sk_test_") || !secret?.startsWith("whsec_") || !app2) return;
  const url = new URL(app2);
  if (url.origin !== app2.replace(/\/$/, "") || !(url.protocol === "https:" || url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
    throw Error("APP_URL must be a trusted HTTPS origin or local development origin.");
  return {
    client: new Stripe(key, { timeout: 12e3, maxNetworkRetries: 1 }),
    secret,
    origin: url.origin
  };
}
var config = configure();
var stripe = config?.client;
var owned = (userId) => and3(eq3(checkouts.userId, userId), eq3(checkouts.provider, provider));
async function pendingCheckout(tx, userId) {
  const [order] = await tx.select().from(checkouts).where(and3(owned(userId), inArray(checkouts.status, pending)));
  return order;
}
async function getOrder(userId, id) {
  const [order] = await db.select().from(checkouts).where(and3(owned(userId), eq3(checkouts.id, uuid3.parse(id))));
  if (!order) throw new ApiError(404, "Checkout unavailable.");
  return order;
}
function summary(order) {
  return { id: order.id, planType: order.product, status: order.status };
}
function catalog(product) {
  if (product.startsWith("pack:")) {
    const item2 = packs.find((pack) => "pack:" + pack.id === product);
    return item2 && { kind: "pack", name: product, price: item2.price, credits: item2.credits };
  }
  const item = plans.find((plan) => plan.name === product);
  return item && { kind: "plan", name: item.name, price: item.price, credits: item.credits };
}
var creating = /* @__PURE__ */ new Map();
async function createSession(order) {
  if (!config) return paymentUnavailable();
  const existing = creating.get(order.id);
  if (existing) return existing;
  const back = config.origin + "/subscription?checkout=" + order.id;
  const request = config.client.checkout.sessions.create(
    {
      mode: "payment",
      adaptive_pricing: { enabled: false },
      client_reference_id: order.userId,
      metadata: { orderId: order.id, userId: order.userId, planType: order.product },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "inr",
            unit_amount: order.amount,
            product_data: { name: "CPM " + order.product + " \xB7 one month" }
          }
        }
      ],
      success_url: back,
      cancel_url: back + "&returned=cancel"
    },
    { idempotencyKey: "cpm-" + order.id }
  );
  creating.set(order.id, request);
  try {
    return await request;
  } finally {
    creating.delete(order.id);
  }
}
async function subscribe(userId, input) {
  const { planType } = z5.object({ planType: z5.string() }).strict().parse(input);
  const order = await locked(userId, async (tx) => {
    const plan = await previewPlan(tx, userId, planType);
    if (!stripe) return paymentUnavailable();
    const previous = await latest(tx, userId);
    if (previous && !previous.demo)
      throw new ApiError(409, "Test checkout cannot replace an existing non-test plan.");
    const prior = await pendingCheckout(tx, userId);
    if (prior) {
      if (prior.product !== planType || prior.status === "review")
        throw new ApiError(409, "Resolve your existing checkout first.");
      return prior;
    }
    const [row] = await tx.insert(checkouts).values({
      userId,
      provider,
      product: plan.name,
      amount: plan.price,
      credits: plan.credits,
      previousId: previous?.id,
      status: "creating"
    }).returning();
    return row;
  });
  if (!stripe) return paymentUnavailable();
  if (order.status === "processing") return summary(order);
  if (!order.sessionId && Date.now() - order.createdAt.getTime() >= 864e5)
    throw new ApiError(409, "This checkout needs reconciliation before retrying.");
  let session3;
  try {
    session3 = order.sessionId ? await stripe.checkout.sessions.retrieve(order.sessionId) : await createSession(order);
  } catch {
    throw new ApiError(502, "Stripe could not open checkout. Retry the same selection.");
  }
  verify(order, session3);
  const saved = await locked(userId, async (tx) => {
    const [current] = await tx.select().from(checkouts).where(eq3(checkouts.id, order.id));
    if (current.status !== "creating") return current;
    const [row] = await tx.update(checkouts).set({ sessionId: session3.id, status: "open" }).where(eq3(checkouts.id, order.id)).returning();
    return row;
  });
  if (saved.sessionId !== session3.id)
    throw new ApiError(409, "Checkout changed. Refresh and retry.");
  if (session3.status !== "open") return reconcile(saved, session3);
  if (saved.status !== "open") return summary(saved);
  if (!session3.url || new URL(session3.url).origin !== "https://checkout.stripe.com")
    throw new ApiError(502, "Invalid Stripe checkout URL.");
  return { ...summary(saved), url: session3.url };
}
async function startTopup(userId, input) {
  const { packId } = z5.object({ packId: z5.string() }).strict().parse(input);
  const order = await locked(userId, async (tx) => {
    const pack = await topup(tx, userId, { packId });
    if (!stripe) return paymentUnavailable();
    const previous = await latest(tx, userId);
    const prior = await pendingCheckout(tx, userId);
    if (prior) {
      if (prior.product !== "pack:" + pack.id || prior.status === "review")
        throw new ApiError(409, "Resolve your existing checkout first.");
      return prior;
    }
    const [row] = await tx.insert(checkouts).values({
      userId,
      provider,
      product: "pack:" + pack.id,
      amount: pack.price,
      credits: pack.credits,
      previousId: previous.id,
      status: "creating"
    }).returning();
    return row;
  });
  if (!stripe) return paymentUnavailable();
  if (order.status === "processing") return summary(order);
  let session3;
  try {
    session3 = order.sessionId ? await stripe.checkout.sessions.retrieve(order.sessionId) : await createSession(order);
  } catch {
    throw new ApiError(502, "Stripe could not open checkout. Retry the same selection.");
  }
  verify(order, session3);
  const saved = await locked(userId, async (tx) => {
    const [current] = await tx.select().from(checkouts).where(eq3(checkouts.id, order.id));
    if (current.status !== "creating") return current;
    const [row] = await tx.update(checkouts).set({ sessionId: session3.id, status: "open" }).where(eq3(checkouts.id, order.id)).returning();
    return row;
  });
  if (!session3.url || new URL(session3.url).origin !== "https://checkout.stripe.com")
    throw new ApiError(502, "Invalid Stripe checkout URL.");
  return { ...summary(saved), url: session3.url };
}
function verify(order, session3) {
  const item = catalog(order.product);
  if (!item || session3.livemode !== false || !session3.id.startsWith("cs_test_") || session3.mode !== "payment" || order.sessionId && session3.id !== order.sessionId || session3.client_reference_id !== order.userId || session3.metadata?.userId !== order.userId || session3.metadata?.orderId !== order.id || session3.metadata?.planType !== order.product || order.currency !== "INR" || session3.currency !== "inr" || order.credits !== item.credits || session3.amount_total !== order.amount || order.amount !== item.price)
    throw new ApiError(400, "Stripe checkout details did not match the order.");
}
async function reconcile(order, session3, event, cancelled = false) {
  return locked(order.userId, async (tx) => {
    const [row] = await tx.select().from(checkouts).where(and3(owned(order.userId), eq3(checkouts.id, order.id))).for("update");
    verify(row, session3);
    if (event) {
      if (!row.sessionId) throw new ApiError(409, "Checkout session has not been linked yet.");
      const inserted = await tx.insert(stripeEvents).values({
        eventId: event.id,
        checkoutId: row.id,
        eventType: event.type
      }).onConflictDoNothing().returning();
      if (!inserted.length) return summary(row);
    }
    if (!pending.includes(row.status) || row.status === "review") return summary(row);
    const update = { sessionId: session3.id };
    if (session3.status === "expired") {
      update.status = cancelled ? "cancelled" : "expired";
    } else if (event?.type === "checkout.session.async_payment_failed") {
      update.status = "failed";
    } else if (session3.status === "complete" && session3.payment_status === "paid") {
      const intent = typeof session3.payment_intent === "string" ? session3.payment_intent : session3.payment_intent?.id;
      if (!intent?.startsWith("pi_")) throw new ApiError(400, "Missing payment reference.");
      update.paymentIntent = intent;
      update.settledAt = /* @__PURE__ */ new Date();
      const previous = await latest(tx, row.userId);
      const item = catalog(row.product);
      const invalidEntitlement = !item || (previous?.id ?? null) !== row.previousId || (item.kind === "plan" ? previous && (!previous.demo || previous.creditsRemaining > 0) : !previous || !previous.active || !previous.demo || previous.endDate && previous.endDate <= /* @__PURE__ */ new Date());
      if (invalidEntitlement) {
        update.status = "review";
      } else {
        if (item.kind === "pack") {
          const [updated] = await tx.update(subscriptions).set({
            creditsAllocated: sql4`${subscriptions.creditsAllocated}+${row.credits}`,
            creditsRemaining: sql4`${subscriptions.creditsRemaining}+${row.credits}`
          }).where(and3(eq3(subscriptions.userId, row.userId), eq3(subscriptions.id, previous.id), eq3(subscriptions.active, true))).returning({ id: subscriptions.id });
          if (!updated) throw new ApiError(409, "Subscription changed before top-up verification.");
          await tx.insert(creditPurchases).values({
            userId: row.userId,
            credits: row.credits,
            amount: row.amount,
            checkoutId: row.id,
            paymentIntent: intent
          });
        } else {
          if (previous?.active)
            await tx.update(subscriptions).set({ active: false }).where(and3(eq3(subscriptions.userId, row.userId), eq3(subscriptions.id, previous.id)));
          const [grant] = await tx.insert(subscriptions).values({
            userId: row.userId,
            planType: row.product,
            creditsAllocated: row.credits,
            creditsRemaining: row.credits,
            demo: true,
            endDate: sql4`now() + interval '1 month'`
          }).returning({ id: subscriptions.id });
          update.subscriptionId = grant.id;
        }
        update.status = "paid";
      }
    } else if (session3.status === "complete") {
      update.status = "processing";
    } else return summary(row);
    const [result] = await tx.update(checkouts).set(update).where(eq3(checkouts.id, row.id)).returning();
    return summary(result);
  });
}
async function checkSession(userId, id, input) {
  if (!stripe) return paymentUnavailable();
  const { action } = z5.object({ action: z5.enum(["refresh", "cancel"]) }).strict().parse(input);
  const order = await getOrder(userId, id);
  if (action === "cancel" && order.status === "creating") {
    return locked(userId, async (tx) => {
      const [abandoned] = await tx.update(checkouts).set({ status: "cancelled" }).where(and3(owned(userId), eq3(checkouts.id, id), eq3(checkouts.status, "creating"))).returning();
      if (!abandoned) throw new ApiError(409, "Checkout changed. Refresh and retry.");
      return summary(abandoned);
    });
  }
  if (!order.sessionId || !["open", "processing"].includes(order.status)) return summary(order);
  let session3;
  try {
    session3 = await stripe.checkout.sessions.retrieve(order.sessionId);
    if (action === "cancel" && session3.status === "open")
      session3 = await stripe.checkout.sessions.expire(order.sessionId);
  } catch {
    throw new ApiError(502, "Could not verify checkout with Stripe. Please retry.");
  }
  return reconcile(order, session3, void 0, action === "cancel");
}
async function webhook(raw2, signature) {
  if (!config) return paymentUnavailable();
  let event;
  try {
    event = config.client.webhooks.constructEvent(raw2, signature || "", config.secret);
  } catch {
    throw new ApiError(400, "Invalid Stripe signature.");
  }
  if (event.livemode !== false) throw new ApiError(400, "Test events only.");
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_succeeded" || event.type === "checkout.session.async_payment_failed") {
    const session3 = event.data.object;
    const userId = uuid3.parse(session3.metadata?.userId);
    const order = await getOrder(userId, uuid3.parse(session3.metadata?.orderId));
    await reconcile(order, session3, event);
  }
  return { received: true };
}

// server/routes.ts
function registerStripeWebhook(app2) {
  app2.post(
    "/api/stripe/webhook",
    raw({ type: "application/json", limit: "1mb" }),
    endpoint((req) => webhook(req.body, req.get("stripe-signature")))
  );
}
function endpoint(run) {
  return async (req, res, next) => {
    try {
      res.json(await run(req));
    } catch (e) {
      if (e instanceof z6.ZodError) {
        const issue = e.issues[0];
        return void res.status(400).json({ message: [issue.path.join("."), issue.message].filter(Boolean).join(" \xB7 ") });
      }
      if (e instanceof ApiError)
        return void res.status(e.status).json({ message: e.message, code: e.code });
      if (e.code === "23505") return void res.status(409).json({ message: "Duplicate record" });
      next(e);
    }
  };
}
function write(key, body) {
  return endpoint(
    (req) => locked(req.user.id, async (tx) => {
      const user = req.user;
      const replay = await repeated(tx, user.id, req.get("Idempotency-Key"), [
        req.method,
        req.path,
        req.body
      ]);
      if (!replay) {
        const changed = key === "profile" ? await savePersonal(tx, user, body(req)) : await saveSection(tx, user.id, key, body(req));
        if (changed) await requireCredits(tx, user.id);
      }
      return { profile: await profile(tx, user.id, user.email), balance: await balance(tx, user.id) };
    })
  );
}
var uploads = process.env.VERCEL ? path3.resolve("/tmp", ".local", "uploads") : path3.resolve(".local", "uploads");
var signatures = {
  ".jpg": "ffd8ff",
  ".jpeg": "ffd8ff",
  ".png": "89504e470d0a1a0a",
  ".pdf": "25504446",
  ".doc": "d0cf11e0",
  ".docx": "504b0304"
};
async function registerRoutes(app2) {
  app2.use(["/api", "/uploads"], (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && (req.get("Sec-Fetch-Site") === "cross-site" || req.get("Origin") && req.get("Origin")?.split("://")[1] !== req.get("host")))
      return res.status(403).json({ message: "Invalid request origin" });
    next();
  });
  setupAuth(app2);
  app2.get("/api/subscription/plans", (_req, res) => res.json(plans));
  app2.get(
    "/api/profile/share/:shareSlug",
    endpoint(async (req) => {
      const [p] = await db.select().from(profiles).where(eq4(profiles.shareSlug, req.params.shareSlug));
      if (!p) throw new ApiError(404, "Profile unavailable");
      return profile(db, p.userId);
    })
  );
  app2.get("/uploads/:filename", async (req, res, next) => {
    try {
      const name = req.params.filename;
      if (!/^[\w-]+\.(png|jpe?g|docx?|pdf)$/i.test(name)) return res.sendStatus(404);
      const url = "/uploads/" + name;
      const [owner] = await db.select().from(profiles).where(or(eq4(profiles.cvUrl, url), eq4(profiles.photoUrl, url)));
      const mine = req.user && (owner?.userId === req.user.id || (await db.select().from(files).where(and4(eq4(files.url, url), eq4(files.userId, req.user.id)))).length > 0);
      if (!mine && !owner?.shareSlug) return res.sendStatus(403);
      res.set("X-Content-Type-Options", "nosniff");
      if (!/\.(png|jpe?g)$/i.test(name) && !(req.query.inline === "1" && /\.pdf$/i.test(name)))
        res.attachment(name);
      const filePath = path3.join(uploads, name);
      try {
        await fs3.access(filePath);
        return res.sendFile(name, { root: uploads, cacheControl: false });
      } catch {
        const [stored] = await db.select({ data: files.data }).from(files).where(eq4(files.url, url));
        if (!stored?.data) return res.sendStatus(404);
        const ext = path3.extname(name).toLowerCase();
        const mime = ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : ext === ".pdf" ? "application/pdf" : ext === ".doc" ? "application/msword" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        res.type(mime);
        return res.send(Buffer.from(stored.data, "base64"));
      }
    } catch (e) {
      next(e);
    }
  });
  app2.use("/api", requireAuth);
  app2.get(
    "/api/subscription/preview/:planType",
    endpoint((req) => previewPlan(db, req.user.id, req.params.planType))
  );
  app2.get("/api/subscription/packs", (_req, res) => res.json(packs));
  app2.get(
    "/api/credits",
    endpoint((req) => balance(db, req.user.id))
  );
  app2.get("/api/subscription/checkout", endpoint(async (req) => {
    const order = stripe && await pendingCheckout(db, req.user.id);
    return {
      available: !!stripe || razorpayDemo,
      provider: stripe ? "stripe_test" : razorpayDemo ? "razorpay_demo" : null,
      pending: order ? summary(order) : null
    };
  }));
  app2.get(
    "/api/subscription/checkout/:id",
    endpoint(async (req) => summary(await getOrder(req.user.id, req.params.id)))
  );
  app2.post("/api/subscription/subscribe", endpoint((req) => subscribe(req.user.id, req.body)));
  app2.post("/api/subscription/credits/topup", endpoint((req) => startTopup(req.user.id, req.body)));
  app2.post(
    "/api/subscription/checkout/:id",
    endpoint((req) => checkSession(req.user.id, req.params.id, req.body))
  );
  app2.post(
    "/api/subscription/cancel",
    endpoint(
      (req) => locked(req.user.id, async (tx) => {
        const userId = req.user.id;
        const current = await balance(tx, userId);
        if (!current.hasSubscription || !current.demo)
          throw new ApiError(409, "Cancellation requires an active demo plan");
        const { immediate } = z6.object({ immediate: z6.boolean().optional() }).parse(req.body || {});
        if (immediate && razorpayDemo) {
          await tx.update(subscriptions).set({ active: false, cancelAtEnd: true, endDate: /* @__PURE__ */ new Date() }).where(and4(eq4(subscriptions.userId, userId), eq4(subscriptions.active, true)));
        } else {
          if (!current.endDate)
            throw new ApiError(409, "Cancellation requires a dated demo plan");
          await tx.update(subscriptions).set({ cancelAtEnd: true }).where(and4(eq4(subscriptions.userId, userId), eq4(subscriptions.active, true)));
        }
        return balance(tx, userId);
      })
    )
  );
  app2.post(
    "/api/subscription/demo-pay",
    endpoint(
      (req) => locked(req.user.id, async (tx) => {
        if (!razorpayDemo) throw new ApiError(503, "Demo Razorpay checkout is unavailable.");
        const userId = req.user.id;
        const body = z6.object({
          planType: z6.string().optional(),
          packId: z6.string().optional(),
          replaceExisting: z6.boolean().optional()
        }).strict().parse(req.body);
        if (body.packId) {
          const pack = packs.find((p) => p.id === body.packId);
          if (!pack) throw new ApiError(400, "Invalid credit pack selection.");
          const current2 = await balance(tx, userId);
          if (!current2.hasSubscription)
            throw new ApiError(403, "An active subscription is required for a top-up.");
          await tx.update(subscriptions).set({ creditsRemaining: current2.creditsRemaining + pack.credits }).where(and4(eq4(subscriptions.userId, userId), eq4(subscriptions.active, true)));
          await tx.insert(creditPurchases).values({
            userId,
            credits: pack.credits,
            amount: pack.price,
            paymentIntent: "rzp_demo_" + randomUUID()
          });
          return {
            status: "paid",
            creditsAdded: pack.credits,
            balance: await balance(tx, userId)
          };
        }
        const plan = plans.find((p) => p.name === body.planType);
        if (!plan) throw new ApiError(400, "Invalid subscription plan.");
        const current = await balance(tx, userId);
        if (current.hasSubscription) {
          if (!body.replaceExisting) {
            throw new ApiError(409, "You already have an active subscription.");
          }
          await tx.update(subscriptions).set({ active: false, cancelAtEnd: true }).where(and4(eq4(subscriptions.userId, userId), eq4(subscriptions.active, true)));
        }
        const endDate = /* @__PURE__ */ new Date();
        endDate.setMonth(endDate.getMonth() + 1);
        await tx.insert(subscriptions).values({
          userId,
          planType: plan.name,
          creditsAllocated: plan.credits,
          creditsRemaining: plan.credits,
          demo: true,
          active: true,
          endDate
        });
        return {
          status: "paid",
          planType: plan.name,
          creditsAdded: plan.credits,
          balance: await balance(tx, userId)
        };
      })
    )
  );
  app2.get(
    "/api/profile",
    endpoint((req) => db.transaction((tx) => profile(tx, req.user.id, req.user.email)))
  );
  app2.put(
    "/api/profile",
    write("profile", (req) => req.body)
  );
  app2.post(
    "/api/profile/share",
    endpoint(
      (req) => locked(req.user.id, async (tx) => {
        const userId = req.user.id;
        const [old] = await tx.select().from(profiles).where(eq4(profiles.userId, userId));
        const shareSlug = old?.shareSlug || randomUUID();
        if (!old) await tx.insert(profiles).values({ userId, shareSlug });
        else if (!old.shareSlug)
          await tx.update(profiles).set({ shareSlug }).where(eq4(profiles.userId, userId));
        return { shareSlug };
      })
    )
  );
  for (const key of sections) {
    const url = "/api/" + key;
    app2.get(
      url,
      endpoint((req) => list(db, key, req.user.id))
    );
    app2.put(
      url,
      write(key, (req) => req.body)
    );
    app2.post(
      url,
      write(key, (req) => ({
        changes: [
          z6.record(z6.unknown()).transform(({ expected: _expected, ...record }) => record).refine((x) => !("id" in x)).parse(req.body)
        ]
      }))
    );
    app2.put(
      url + "/:id",
      write(key, (req) => {
        const { expected: _expected, ...record } = z6.record(z6.unknown()).parse(req.body);
        return { changes: [{ ...record, id: req.params.id }] };
      })
    );
    app2.delete(
      url + "/:id",
      write(key, (req) => ({ deleted: [req.params.id] }))
    );
  }
  app2.post(
    "/api/upload",
    endpoint(async (req) => {
      const { filename, dataBase64, kind } = z6.object({ filename: z6.string().max(255), dataBase64: z6.string(), kind: z6.enum(["photo", "cv"]) }).strict().parse(req.body);
      const ext = path3.extname(filename).toLowerCase();
      const file = Buffer.from(dataBase64.split(",").pop(), "base64");
      if (!signatures[ext] || kind === "photo" !== /\.(jpe?g|png)$/.test(ext) || !file.subarray(0, 8).toString("hex").startsWith(signatures[ext]) || file.length > (kind === "photo" ? 5 : 10) * 1048576)
        throw new ApiError(400, "Invalid file format or size");
      const name = randomUUID() + ext;
      await fs3.mkdir(uploads, { recursive: true });
      await fs3.writeFile(path3.join(uploads, name), file, { flag: "wx" });
      const url = "/uploads/" + name;
      await db.insert(files).values({
        url,
        kind,
        userId: req.user.id,
        data: file.toString("base64")
      });
      return { url };
    })
  );
  app2.use("/api", (_req, res) => res.status(404).json({ message: "Unknown endpoint" }));
  return createServer(app2);
}

// api/handler.ts
init_db();
var app = express();
app.set("trust proxy", 1);
registerStripeWebhook(app);
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: false }));
var ready = null;
function init() {
  if (!ready) {
    ready = (async () => {
      await ensureLocalSchema();
      await registerRoutes(app);
      app.use((err, _req, res, _next) => {
        const status = err.status || err.statusCode || 500;
        res.status(status).json({ message: status === 413 ? "Upload too large" : "Request failed" });
      });
    })();
  }
  return ready;
}
async function handler(req, res) {
  await init();
  return app(req, res);
}
export {
  handler as default
};
