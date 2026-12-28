import { subscriptions } from "@shared/schema";
import { eq, and, desc, sql, gte } from "drizzle-orm";
import { z } from "zod";
import { ApiError, type Tx } from "./storage";
import { PROFILE_SAVE_COST } from "@shared/profile";

export const demo =
  (!process.env.DATABASE_URL && process.env.NODE_ENV === "test") ||
  (!!process.env.VERCEL && !process.env.STRIPE_SECRET_KEY) ||
  (process.argv.includes("--demo") &&
    !process.env.DATABASE_URL &&
    (process.env.NODE_ENV || "development") === "development" &&
    (!process.env.HOST || process.env.HOST === "127.0.0.1"));
export const razorpayDemo =
  demo &&
  (process.env.NODE_ENV || "development") !== "test" &&
  (process.argv.includes("--demo") || (!!process.env.VERCEL && !process.env.STRIPE_SECRET_KEY));
const features = ["Unlimited PDF exports", "Public profile sharing", "Photo and CV uploads"];
export const plans = [
  { id: "basic", name: "Basic", price: 199900, credits: 500, features },
  {
    id: "premium",
    name: "Premium",
    price: 299900,
    credits: 1000,
    features: [...features, "Priority support"],
  },
];
export const packs = [
  { id: "small", price: 50000, credits: 100 },
  { id: "medium", price: 2500, credits: 250 },
  { id: "large", price: 5000, credits: 500 },
];

export async function latest(tx: Tx, userId: string) {
  const [row] = await tx
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), ...(demo ? [] : [eq(subscriptions.demo, false)])))
    .orderBy(desc(subscriptions.active), desc(subscriptions.createdAt), desc(subscriptions.id))
    .limit(1);
  return row;
}
export async function balance(tx: Tx, userId: string) {
  const row = await latest(tx, userId);
  const status = !row
    ? "None"
    : !row.active
      ? "Cancelled"
      : row.endDate && row.endDate <= new Date()
        ? row.cancelAtEnd
          ? "Cancelled"
          : "Expired"
        : "Active";
  return {
    status,
    cancelAtEnd: row?.cancelAtEnd,
    hasSubscription: status === "Active",
    planType: row?.planType,
    startDate: row?.startDate,
    endDate: row?.endDate,
    creditsRemaining: status === "Active" ? row.creditsRemaining : 0,
    heldCredits: status === "Active" ? 0 : row?.creditsRemaining || 0,
    demo: !!row?.demo,
  };
}

export async function requireCredits(tx: Tx, userId: string) {
  const info = await balance(tx, userId);
  if (!info.hasSubscription) throw new ApiError(403, "Select a subscription to save changes.", "PLAN");
  const updated = await tx
    .update(subscriptions)
    .set({ creditsRemaining: sql`${subscriptions.creditsRemaining}-${PROFILE_SAVE_COST}` })
    .where(
      and(
        eq(subscriptions.userId, userId),
        eq(subscriptions.active, true),
        gte(subscriptions.creditsRemaining, PROFILE_SAVE_COST),
        sql`(end_date is null or end_date > now())`,
        ...(demo ? [] : [eq(subscriptions.demo, false)]),
      ),
    )
    .returning();
  if (updated.length !== 1)
    throw new ApiError(403, "Insufficient credits. Please top up to save.", "CREDITS");
}

export async function previewPlan(tx: Tx, userId: string, name: string) {
  const item = plans.find((plan) => plan.name === name);
  if (!item) throw new ApiError(400, "Invalid subscription plan.");
  const current = await balance(tx, userId);
  if (current.hasSubscription && current.planType === name)
    throw new ApiError(409, "You already have this plan.");
  if (current.creditsRemaining || current.heldCredits)
    throw new ApiError(409, "Plan changes and renewals are on hold while you have unused credits.");
  return item;
}

export function paymentUnavailable(): never {
  throw new ApiError(503, "Stripe test checkout is unavailable.", "PAYMENT_UNAVAILABLE");
}

export async function topup(tx: Tx, userId: string, input: unknown) {
  const { packId } = z.object({ packId: z.string() }).strict().parse(input);
  const pack = packs.find((item) => item.id === packId);
  if (!pack) throw new ApiError(400, "Invalid credit pack selection.");
  if (!(await balance(tx, userId)).hasSubscription)
    throw new ApiError(403, "An active subscription is required for a top-up.");
  return pack;
}
