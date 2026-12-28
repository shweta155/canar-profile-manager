import Stripe from "stripe";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { checkouts, creditPurchases, stripeEvents, subscriptions } from "@shared/schema";
import { db } from "./db";
import { ApiError, locked, type Tx } from "./storage";
import { demo, latest, packs, paymentUnavailable, plans, previewPlan, topup } from "./billing";

type Order = typeof checkouts.$inferSelect;
type Session = Stripe.Checkout.Session;
const provider = "stripe_test";
const pending = ["creating", "open", "processing", "review"];
const uuid = z.string().uuid();

function configure() {
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret, APP_URL: app } = process.env;
  if (!demo || !key?.startsWith("sk_test_") || !secret?.startsWith("whsec_") || !app) return;
  const url = new URL(app);
  if (
    url.origin !== app.replace(/\/$/, "") ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  )
    throw Error("APP_URL must be a trusted HTTPS origin or local development origin.");
  return {
    client: new Stripe(key, { timeout: 12000, maxNetworkRetries: 1 }),
    secret,
    origin: url.origin,
  };
}

const config = configure();
export const stripe = config?.client;
const owned = (userId: string) =>
  and(eq(checkouts.userId, userId), eq(checkouts.provider, provider));

export async function pendingCheckout(tx: Tx, userId: string) {
  const [order] = await tx
    .select()
    .from(checkouts)
    .where(and(owned(userId), inArray(checkouts.status, pending)));
  return order;
}

export async function getOrder(userId: string, id: string): Promise<Order> {
  const [order] = await db
    .select()
    .from(checkouts)
    .where(and(owned(userId), eq(checkouts.id, uuid.parse(id))));
  if (!order) throw new ApiError(404, "Checkout unavailable.");
  return order;
}

export function summary(order: Order) {
  return { id: order.id, planType: order.product, status: order.status };
}

function catalog(product: string) {
  if (product.startsWith("pack:")) {
    const item = packs.find((pack) => "pack:" + pack.id === product);
    return item && { kind: "pack" as const, name: product, price: item.price, credits: item.credits };
  }
  const item = plans.find((plan) => plan.name === product);
  return item && { kind: "plan" as const, name: item.name, price: item.price, credits: item.credits };
}

// Reserve once before contacting Stripe. Retries after a network interruption
// use the same committed order ID, including across process restarts.
const creating = new Map<string, Promise<Session>>();
async function createSession(order: Order) {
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
            product_data: { name: "CPM " + order.product + " · one month" },
          },
        },
      ],
      success_url: back,
      cancel_url: back + "&returned=cancel",
    },
    { idempotencyKey: "cpm-" + order.id },
  );
  creating.set(order.id, request);
  try {
    return await request;
  } finally {
    creating.delete(order.id);
  }
}

export async function subscribe(userId: string, input: unknown) {
  const { planType } = z.object({ planType: z.string() }).strict().parse(input);
  const order = await locked(userId, async (tx): Promise<Order> => {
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
    const [row] = await tx
      .insert(checkouts)
      .values({
        userId,
        provider,
        product: plan.name,
        amount: plan.price,
        credits: plan.credits,
        previousId: previous?.id,
        status: "creating",
      })
      .returning();
    return row;
  });
  if (!stripe) return paymentUnavailable();
  if (order.status === "processing") return summary(order);
  if (!order.sessionId && Date.now() - order.createdAt.getTime() >= 86400000)
    throw new ApiError(409, "This checkout needs reconciliation before retrying.");
  let session: Session;
  try {
    session = order.sessionId
      ? await stripe.checkout.sessions.retrieve(order.sessionId)
      : await createSession(order);
  } catch {
    throw new ApiError(502, "Stripe could not open checkout. Retry the same selection.");
  }
  verify(order, session);
  const saved = await locked(userId, async (tx): Promise<Order> => {
    const [current] = await tx.select().from(checkouts).where(eq(checkouts.id, order.id));
    if (current.status !== "creating") return current;
    const [row] = await tx
      .update(checkouts)
      .set({ sessionId: session.id, status: "open" })
      .where(eq(checkouts.id, order.id))
      .returning();
    return row;
  });
  if (saved.sessionId !== session.id)
    throw new ApiError(409, "Checkout changed. Refresh and retry.");
  if (session.status !== "open") return reconcile(saved, session);
  if (saved.status !== "open") return summary(saved);
  if (!session.url || new URL(session.url).origin !== "https://checkout.stripe.com")
    throw new ApiError(502, "Invalid Stripe checkout URL.");
  return { ...summary(saved), url: session.url };
}

export async function startTopup(userId: string, input: unknown) {
  const { packId } = z.object({ packId: z.string() }).strict().parse(input);
  const order = await locked(userId, async (tx): Promise<Order> => {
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
      previousId: previous!.id,
      status: "creating",
    }).returning();
    return row;
  });
  if (!stripe) return paymentUnavailable();
  if (order.status === "processing") return summary(order);
  let session: Session;
  try {
    session = order.sessionId ? await stripe.checkout.sessions.retrieve(order.sessionId) : await createSession(order);
  } catch {
    throw new ApiError(502, "Stripe could not open checkout. Retry the same selection.");
  }
  verify(order, session);
  const saved = await locked(userId, async (tx) => {
    const [current] = await tx.select().from(checkouts).where(eq(checkouts.id, order.id));
    if (current.status !== "creating") return current;
    const [row] = await tx.update(checkouts).set({ sessionId: session.id, status: "open" }).where(eq(checkouts.id, order.id)).returning();
    return row;
  });
  if (!session.url || new URL(session.url).origin !== "https://checkout.stripe.com")
    throw new ApiError(502, "Invalid Stripe checkout URL.");
  return { ...summary(saved), url: session.url };
}

function verify(order: Order, session: Session) {
  const item = catalog(order.product);
  if (
    !item ||
    session.livemode !== false ||
    !session.id.startsWith("cs_test_") ||
    session.mode !== "payment" ||
    (order.sessionId && session.id !== order.sessionId) ||
    session.client_reference_id !== order.userId ||
    session.metadata?.userId !== order.userId ||
    session.metadata?.orderId !== order.id ||
    session.metadata?.planType !== order.product ||
    order.currency !== "INR" ||
    session.currency !== "inr" ||
    order.credits !== item.credits ||
    session.amount_total !== order.amount ||
    order.amount !== item.price
  )
    throw new ApiError(400, "Stripe checkout details did not match the order.");
}

// Only authenticated Stripe responses and SDK-verified webhook payloads enter here.
async function reconcile(order: Order, session: Session, event?: Stripe.Event, cancelled = false) {
  return locked(order.userId, async (tx) => {
    const [row] = await tx
      .select()
      .from(checkouts)
      .where(and(owned(order.userId), eq(checkouts.id, order.id)))
      .for("update");
    verify(row, session);
    if (event) {
      if (!row.sessionId) throw new ApiError(409, "Checkout session has not been linked yet.");
      const inserted = await tx
        .insert(stripeEvents)
        .values({
          eventId: event.id,
          checkoutId: row.id,
          eventType: event.type,
        })
        .onConflictDoNothing()
        .returning();
      if (!inserted.length) return summary(row);
    }
    if (!pending.includes(row.status) || row.status === "review") return summary(row);
    const update: Partial<typeof checkouts.$inferInsert> = { sessionId: session.id };
    if (session.status === "expired") {
      update.status = cancelled ? "cancelled" : "expired";
    } else if (event?.type === "checkout.session.async_payment_failed") {
      update.status = "failed";
    } else if (session.status === "complete" && session.payment_status === "paid") {
      const intent =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;
      if (!intent?.startsWith("pi_")) throw new ApiError(400, "Missing payment reference.");
      update.paymentIntent = intent;
      update.settledAt = new Date();
      const previous = await latest(tx, row.userId);
      const item = catalog(row.product);
      const invalidEntitlement =
        !item ||
        (previous?.id ?? null) !== row.previousId ||
        (item.kind === "plan"
          ? previous && (!previous.demo || previous.creditsRemaining > 0)
          : !previous || !previous.active || !previous.demo || previous.endDate && previous.endDate <= new Date());
      if (invalidEntitlement) {
        // Payment has arrived but entitlement state changed. Never discard credits.
        update.status = "review";
      } else {
        if (item.kind === "pack") {
          const [updated] = await tx
            .update(subscriptions)
            .set({
              creditsAllocated: sql`${subscriptions.creditsAllocated}+${row.credits}`,
              creditsRemaining: sql`${subscriptions.creditsRemaining}+${row.credits}`,
            })
            .where(and(eq(subscriptions.userId, row.userId), eq(subscriptions.id, previous!.id), eq(subscriptions.active, true)))
            .returning({ id: subscriptions.id });
          if (!updated) throw new ApiError(409, "Subscription changed before top-up verification.");
          await tx.insert(creditPurchases).values({
            userId: row.userId,
            credits: row.credits,
            amount: row.amount,
            checkoutId: row.id,
            paymentIntent: intent,
          });
        } else {
          if (previous?.active)
            await tx
              .update(subscriptions)
              .set({ active: false })
              .where(and(eq(subscriptions.userId, row.userId), eq(subscriptions.id, previous.id)));
          const [grant] = await tx
            .insert(subscriptions)
            .values({
              userId: row.userId,
              planType: row.product,
              creditsAllocated: row.credits,
              creditsRemaining: row.credits,
              demo: true,
              endDate: sql`now() + interval '1 month'`,
            })
            .returning({ id: subscriptions.id });
          update.subscriptionId = grant.id;
        }
        update.status = "paid";
      }
    } else if (session.status === "complete") {
      update.status = "processing";
    } else return summary(row);
    const [result] = await tx
      .update(checkouts)
      .set(update)
      .where(eq(checkouts.id, row.id))
      .returning();
    return summary(result);
  });
}

export async function checkSession(userId: string, id: string, input: unknown) {
  if (!stripe) return paymentUnavailable();
  const { action } = z
    .object({ action: z.enum(["refresh", "cancel"]) })
    .strict()
    .parse(input);
  const order = await getOrder(userId, id);
  if (action === "cancel" && order.status === "creating") {
    // Session URLs are released only after the reservation becomes open.
    // If creation wins the race, require cancellation at Stripe instead.
    return locked(userId, async (tx) => {
      const [abandoned] = await tx
        .update(checkouts)
        .set({ status: "cancelled" })
        .where(and(owned(userId), eq(checkouts.id, id), eq(checkouts.status, "creating")))
        .returning();
      if (!abandoned) throw new ApiError(409, "Checkout changed. Refresh and retry.");
      return summary(abandoned);
    });
  }
  if (!order.sessionId || !["open", "processing"].includes(order.status)) return summary(order);
  let session: Session;
  try {
    session = await stripe.checkout.sessions.retrieve(order.sessionId);
    if (action === "cancel" && session.status === "open")
      session = await stripe.checkout.sessions.expire(order.sessionId);
  } catch {
    throw new ApiError(502, "Could not verify checkout with Stripe. Please retry.");
  }
  return reconcile(order, session, undefined, action === "cancel");
}

export async function webhook(raw: Buffer, signature?: string) {
  if (!config) return paymentUnavailable();
  let event: Stripe.Event;
  try {
    event = config.client.webhooks.constructEvent(raw, signature || "", config.secret);
  } catch {
    throw new ApiError(400, "Invalid Stripe signature.");
  }
  if (event.livemode !== false) throw new ApiError(400, "Test events only.");
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.expired" ||
    event.type === "checkout.session.async_payment_succeeded" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    const session = event.data.object;
    const userId = uuid.parse(session.metadata?.userId);
    const order = await getOrder(userId, uuid.parse(session.metadata?.orderId));
    await reconcile(order, session, event);
  }
  return { received: true };
}
