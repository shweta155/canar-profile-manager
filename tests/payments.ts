// Offline contract tests. The Stripe SDK verifies signatures, and no payment
// request or credential ever leaves this in-memory test process.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import type Stripe from "stripe";

process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;
process.env.STRIPE_SECRET_KEY = "sk_test_" + randomUUID();
const secret = "whsec_" + randomUUID();
process.env.STRIPE_WEBHOOK_SECRET = secret;
process.env.APP_URL = "http://127.0.0.1:5198";
const { ensureLocalSchema, pgliteClient: pg } = await import("../server/db");
const { registerRoutes, registerStripeWebhook } = await import("../server/routes");
const { stripe } = await import("../server/stripe");
assert(stripe && pg);
await ensureLocalSchema();
await ensureLocalSchema();
const app = express();
registerStripeWebhook(app);
app.use(express.json());
const server = await registerRoutes(app);
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + (server.address() as any).port + "/api/";
const sessions = new Map<string, any>();
const sdk = stripe.checkout.sessions;
let creates = 0;
sdk.create = (async (args: Stripe.Checkout.SessionCreateParams, options: Stripe.RequestOptions) => {
  creates++;
  assert.equal(options.idempotencyKey, "cpm-" + args.metadata!.orderId);
  assert.equal(args.mode, "payment");
  assert.equal(args.line_items!.length, 1);
  assert.equal(args.line_items![0].quantity, 1);
  const price = args.line_items![0].price_data!;
  assert.equal(price.currency, "inr");
  const expectedAmount = args.metadata!.planType === "Basic"
    ? 199900
    : args.metadata!.planType === "Premium"
      ? 299900
      : ({ "pack:small": 50000, "pack:medium": 2500, "pack:large": 5000 } as Record<string, number>)[args.metadata!.planType!];
  assert.equal(price.unit_amount, expectedAmount);
  assert.equal(
    args.success_url,
    process.env.APP_URL + "/subscription?checkout=" + args.metadata!.orderId,
  );
  const id = "cs_test_" + randomUUID();
  const session = {
    id,
    object: "checkout.session",
    mode: args.mode,
    status: "open",
    payment_status: "unpaid",
    metadata: args.metadata,
    client_reference_id: args.client_reference_id,
    amount_total: price.unit_amount,
    currency: price.currency,
    livemode: false,
    url: "https://checkout.stripe.com/c/pay/" + id,
  };
  sessions.set(id, session);
  await new Promise((r) => setTimeout(r, 40));
  return session;
}) as any;
sdk.retrieve = (async (id: string) => sessions.get(id)) as any;
sdk.expire = (async (id: string) => Object.assign(sessions.get(id), { status: "expired" })) as any;

function account() {
  let cookie = "";
  return async (path: string, body?: unknown, status = 200) => {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
    const result = await res.json().catch(() => null);
    assert.equal(res.status, status, path + " " + JSON.stringify(result));
    return result;
  };
}

async function send(
  session: any,
  type = "checkout.session.completed",
  status = 200,
  id = "evt_" + randomUUID(),
  signingKey = secret,
) {
  const payload = JSON.stringify({
    id,
    object: "event",
    type,
    livemode: false,
    data: { object: session },
  });
  const signature = stripe!.webhooks.generateTestHeaderString({ payload, secret: signingKey });
  const res = await fetch(base + "stripe/webhook", {
    method: "POST",
    body: payload,
    headers: { "Content-Type": "application/json", "Stripe-Signature": signature },
  });
  assert.equal(res.status, status, await res.text());
}
const sub = "subscription/subscribe";
const endpoint = "subscription/checkout/";
const basic = { planType: "Basic" },
  premium = { planType: "Premium" };
const a = account(),
  b = account(),
  guest = account();
const sessionFor = (order: any) => sessions.get(order.url.split("/").pop());
const paid = (s: any) => ({
  ...s,
  status: "complete",
  payment_status: "paid",
  payment_intent: "pi_" + randomUUID(),
});
try {
  const email = randomUUID() + "@gmail.com",
    password = "Aa1!" + randomUUID();
  const user = await a("register", { email, password }, 201);
  const other = await b("register", { email: randomUUID() + "@gmail.com", password }, 201);
  await guest(sub, basic, 401);
  await a(sub, { ...basic, amount: 1 }, 400);
  await a(sub, { ...basic, credits: 1000 }, 400);
  await a(sub, { ...basic, userId: other.id }, 400);
  assert.equal(creates, 0);
  const [order, retry] = await Promise.all([a(sub, basic), a(sub, basic)]);
  assert.deepEqual(order, retry);
  assert.equal(creates, 1);
  await b(endpoint + order.id, undefined, 404);
  await b(endpoint + order.id, { action: "cancel" }, 404);
  await a(endpoint + order.id, { action: "confirm" }, 400);
  await a(sub, premium, 409);
  const session = sessionFor(order);
  const receipt = paid(session);
  await send(receipt, undefined, 400, undefined, "invalid");
  for (const invalid of [
    { amount_total: 1 },
    { currency: "usd" },
    { livemode: true },
    { id: "cs_test_wrong" },
    { client_reference_id: other.id },
    { payment_intent: null },
    { metadata: { ...session.metadata, planType: "Premium" } },
  ])
    await send({ ...receipt, ...invalid }, undefined, 400);
  await send({ ...session, status: "complete" });
  assert.equal((await a(endpoint + order.id)).status, "processing");
  assert.equal((await a("credits")).hasSubscription, false);
  console.log(
    "PASS authoritative pricing, concurrent initiation, signature, ownership, pending and tampering",
  );
  const eventId = "evt_" + randomUUID();
  await Promise.all([
    send(receipt, "checkout.session.async_payment_succeeded", 200, eventId),
    send(receipt, "checkout.session.async_payment_succeeded", 200, eventId),
    send(receipt),
  ]);
  assert.equal((await a("credits")).creditsRemaining, 500);
  assert.equal((await a(endpoint + order.id)).status, "paid");
  await a("logout", {}, 204);
  await a("login", { username: email, password });
  assert.equal((await a("credits")).planType, "Basic");
  await a(sub, basic, 409);
  await a(sub, premium, 409);
  const history = async () =>
    (
      await pg.query<any>("select * from subscriptions where user_id=$1 order by created_at", [
        user.id,
      ])
    ).rows;
  assert.equal((await history()).length, 1);
  assert.equal(
    (await pg.query("select * from stripe_events where event_id=$1", [eventId])).rows.length,
    1,
  );
  await pg.query("update subscriptions set credits_remaining=0 where user_id=$1", [user.id]);
  const original = await history();
  const cancelled = await a(sub, premium);
  assert.equal((await a(endpoint + cancelled.id, { action: "cancel" })).status, "cancelled");
  const failed = await a(sub, premium);
  await send(
    { ...sessionFor(failed), status: "complete" },
    "checkout.session.async_payment_failed",
  );
  assert.equal((await a(endpoint + failed.id)).status, "failed");
  const expired = await a(sub, premium);
  await send({ ...sessionFor(expired), status: "expired" }, "checkout.session.expired");
  assert.equal((await a(endpoint + expired.id)).status, "expired");
  const replacement = await a(sub, premium);
  assert.deepEqual(await history(), original);
  const verified = paid(sessionFor(replacement));
  // A reused provider reference must roll back even after the old plan was
  // marked inactive and the replacement inserted inside the transaction.
  await send({ ...verified, payment_intent: receipt.payment_intent }, undefined, 409);
  assert.deepEqual(await history(), original);
  assert.equal((await a(endpoint + replacement.id)).status, "open");
  sessions.set(verified.id, verified);
  await Promise.all([a(endpoint + replacement.id, { action: "refresh" }), send(verified)]);
  await send(receipt);
  const rows = await history();
  assert.equal(rows.length, 2);
  assert.equal(rows.filter((r) => r.active).length, 1);
  assert.equal(rows[0].active, false);
  assert.equal(rows[1].credits_allocated, 1000);
  assert.equal((await a("credits")).creditsRemaining, 1000);
  assert.equal((await a("credits")).planType, "Premium");
  assert.equal((await b("credits")).hasSubscription, false);
  const stored = (await pg.query<any>("select * from checkouts where id=$1", [replacement.id]))
    .rows[0];
  assert.equal(stored.subscription_id, rows[1].id);
  assert.equal(stored.payment_intent, verified.payment_intent);
  assert(stored.settled_at);
  await pg.query("update subscriptions set credits_remaining=0 where id=$1", [rows[1].id]);
  const down = await a(sub, basic);
  assert.equal((await a("credits")).planType, "Premium");
  await send(paid(sessionFor(down)));
  const downgraded = await a("credits");
  assert.equal(downgraded.planType, "Basic");
  assert.equal(downgraded.creditsRemaining, 500);
  assert.equal((await history()).filter((r) => r.active).length, 1);
  await a("subscription/cancel", {});
  assert.equal((await a("credits")).hasSubscription, true);
  assert.equal((await a("credits")).cancelAtEnd, true);
  await pg.query("update subscriptions set cancel_at_end=false, credits_remaining=0 where user_id=$1", [user.id]);
  for (const [packId, credits, amount] of [["small", 100, 50000], ["medium", 250, 2500], ["large", 500, 5000]] as const) {
    const before = (await a("credits")).creditsRemaining;
    const checkout = await a("subscription/credits/topup", { packId });
    const session = sessionFor(checkout);
    assert.equal(session.metadata.planType, "pack:" + packId);
    const paidSession = paid(session);
    await send(paidSession);
    await send(paidSession, "checkout.session.completed", 200, "evt_duplicate_" + packId);
    assert.equal((await a("credits")).creditsRemaining, before + credits);
    const purchase = (await pg.query<any>("select * from credit_purchases where checkout_id=$1", [checkout.id])).rows;
    assert.equal(purchase.length, 1);
    assert.equal(purchase[0].amount, amount);
  }
  console.log("PASS authenticated 100/250/500 credit top-ups, verification, idempotency and history");
  console.log(
    "PASS signed test Basic/Premium, duplicate delivery, cancellation, failure, expiry, relogin and atomic replacement",
  );
} finally {
  server.close();
  await pg.close();
}
