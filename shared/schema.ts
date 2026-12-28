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
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).notNull().unique(),
  password: text("password").notNull(),
  username: varchar("username", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    planType: varchar("plan_type", { length: 20 }).notNull(), // 'Basic' or 'Premium'
    creditsAllocated: integer("credits_allocated").notNull(),
    creditsRemaining: integer("credits_remaining").notNull(),
    cancelAtEnd: boolean("cancel_at_end").notNull().default(false),
    demo: boolean("demo").default(false).notNull(),
    active: boolean("active").default(true),
    startDate: timestamp("start_date").defaultNow(),
    endDate: timestamp("end_date"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    uniqueIndex("one_active")
      .on(table.userId)
      .where(sql`active`),
  ],
);

export const creditPurchases = pgTable("credit_purchases", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  credits: integer("credits").notNull(),
  amount: integer("amount").notNull(), // Amount in paise
  checkoutId: uuid("checkout_id").references(() => checkouts.id),
  paymentIntent: text("payment_intent"),
  purchaseDate: timestamp("purchase_date").defaultNow(),
}, (t) => [
  uniqueIndex("credit_purchase_checkout").on(t.checkoutId),
  uniqueIndex("credit_purchase_payment").on(t.paymentIntent),
]);

export const profiles = pgTable("profiles", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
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
  createdAt: timestamp("created_at").defaultNow(),
});

export const education = pgTable(
  "education",
  {
    fingerprint: text("fingerprint"),
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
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
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [uniqueIndex("unique_education").on(table.userId, table.fingerprint)],
);

export const projects = pgTable(
  "projects",
  {
    fingerprint: text("fingerprint"),
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 255 }),
    role: varchar("role", { length: 100 }),
    description: text("description"),
    technologies: text("technologies"),
    link: text("link"),
    githubUrl: text("github_url"),
    startDate: varchar("start_date", { length: 20 }),
    endDate: varchar("end_date", { length: 20 }),
    duration: varchar("duration", { length: 100 }),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [uniqueIndex("unique_projects").on(table.userId, table.fingerprint)],
);

export const skills = pgTable(
  "skills",
  {
    fingerprint: text("fingerprint"),
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 100 }),
    proficiency: varchar("proficiency", { length: 50 }), // 'Beginner', 'Intermediate', 'Advanced', 'Expert'
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [uniqueIndex("unique_skills").on(table.userId, table.fingerprint)],
);

export const experiences = pgTable(
  "experiences",
  {
    fingerprint: text("fingerprint"),
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    role: varchar("role", { length: 255 }),
    company: varchar("company", { length: 255 }),
    employmentType: varchar("employment_type", { length: 50 }),
    location: varchar("location", { length: 150 }),
    startDate: varchar("start_date", { length: 20 }),
    endDate: varchar("end_date", { length: 20 }),
    currentlyWorking: boolean("currently_working").default(false),
    duration: varchar("duration", { length: 100 }),
    description: text("description"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [uniqueIndex("unique_experiences").on(table.userId, table.fingerprint)],
);

export const checkouts = pgTable(
  "checkouts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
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
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("pending_order")
      .on(t.userId, t.product)
      .where(sql`status='pending'`),
    uniqueIndex("checkout_session").on(t.sessionId),
    uniqueIndex("checkout_payment").on(t.paymentIntent),
    uniqueIndex("checkout_subscription").on(t.subscriptionId),
    uniqueIndex("one_stripe_checkout").on(t.userId)
      .where(sql`provider='stripe_test' AND status IN ('creating','open','processing','review')`),
  ],
);

export const stripeEvents = pgTable("stripe_events", {
  eventId: text("event_id").primaryKey(),
  checkoutId: uuid("checkout_id").notNull().references(() => checkouts.id),
  eventType: text("event_type").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
});

export const saveRequests = pgTable(
  "save_requests",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    requestId: uuid("request_id").notNull(),
    digest: text("digest").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.requestId] })],
);

export const files = pgTable("uploaded_files", {
  url: text("url").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  kind: text("kind").notNull(),
  data: text("data"),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  subscriptions: many(subscriptions),
  profile: one(profiles),
  education: many(education),
  projects: many(projects),
  skills: many(skills),
  experiences: many(experiences),
  creditPurchases: many(creditPurchases),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, { fields: [subscriptions.userId], references: [users.id] }),
}));

export const profilesRelations = relations(profiles, ({ one }) => ({
  user: one(users, { fields: [profiles.userId], references: [users.id] }),
}));

export const educationRelations = relations(education, ({ one }) => ({
  user: one(users, { fields: [education.userId], references: [users.id] }),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
}));

export const skillsRelations = relations(skills, ({ one }) => ({
  user: one(users, { fields: [skills.userId], references: [users.id] }),
}));

export const experiencesRelations = relations(experiences, ({ one }) => ({
  user: one(users, { fields: [experiences.userId], references: [users.id] }),
}));

export const creditPurchasesRelations = relations(creditPurchases, ({ one }) => ({
  user: one(users, { fields: [creditPurchases.userId], references: [users.id] }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
});

export const insertProfileSchema = createInsertSchema(profiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEducationSchema = createInsertSchema(education).omit({
  id: true,
  createdAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
});

export const insertSkillSchema = createInsertSchema(skills).omit({
  id: true,
  createdAt: true,
});

export const insertExperienceSchema = createInsertSchema(experiences).omit({
  id: true,
  createdAt: true,
});

export const insertCreditPurchaseSchema = createInsertSchema(creditPurchases).omit({
  id: true,
  purchaseDate: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Profile = typeof profiles.$inferSelect;
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Education = typeof education.$inferSelect;
export type InsertEducation = z.infer<typeof insertEducationSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Skill = typeof skills.$inferSelect;
export type InsertSkill = z.infer<typeof insertSkillSchema>;
export type Experience = typeof experiences.$inferSelect;
export type InsertExperience = z.infer<typeof insertExperienceSchema>;
export type CreditPurchase = typeof creditPurchases.$inferSelect;
export type InsertCreditPurchase = z.infer<typeof insertCreditPurchaseSchema>;

export const FIELD_LIMITS = {
  profile: {
    name: { min: 2, max: 50 },
    email: { min: 5, max: 254 },
    bio: { min: 10, max: 1000 },
  },
  education: {
    degree: { min: 2, max: 120 },
    university: { min: 2, max: 150 },
    duration: { min: 4, max: 50 },
  },
  project: {
    name: { min: 2, max: 120 },
    duration: { min: 4, max: 50 },
    description: { min: 10, max: 1000 },
    link: { min: 10, max: 500 },
  },
  skill: {
    name: { min: 1, max: 60 },
  },
  experience: {
    company: { min: 2, max: 120 },
    role: { min: 2, max: 120 },
    duration: { min: 4, max: 50 },
    description: { min: 10, max: 1500 },
  },
} as const;
