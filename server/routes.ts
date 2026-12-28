import { raw, type Express, type Request, type RequestHandler } from "express";
import { createServer } from "node:http";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { eq, or, and } from "drizzle-orm";
import { profiles, subscriptions, files } from "@shared/schema";
import { sections, type Section } from "@shared/profile";
import { db } from "./db";
import { setupAuth, requireAuth } from "./auth";
import {
  ApiError,
  list,
  profile,
  locked,
  repeated,
  savePersonal,
  saveSection,
  type Tx,
} from "./storage";
import { balance, previewPlan, packs, plans, requireCredits, razorpayDemo } from "./billing";
import { creditPurchases } from "@shared/schema";
import { checkSession, getOrder, pendingCheckout, startTopup, stripe, subscribe, summary, webhook } from "./stripe";

export function registerStripeWebhook(app: Express) {
  app.post("/api/stripe/webhook", raw({ type: "application/json", limit: "1mb" }),
    endpoint((req) => webhook(req.body, req.get("stripe-signature"))));
}

function endpoint(run: (req: Request) => Promise<unknown>): RequestHandler {
  return async (req, res, next) => {
    try {
      res.json(await run(req));
    } catch (e: any) {
      if (e instanceof z.ZodError) {
        const issue = e.issues[0];
        return void res
          .status(400)
          .json({ message: [issue.path.join("."), issue.message].filter(Boolean).join(" · ") });
      }
      if (e instanceof ApiError)
        return void res.status(e.status).json({ message: e.message, code: e.code });
      if (e.code === "23505") return void res.status(409).json({ message: "Duplicate record" });
      next(e);
    }
  };
}

function write(key: "profile" | Section, body: (req: Request) => unknown) {
  return endpoint((req) =>
    locked(req.user!.id, async (tx) => {
      const user = req.user!;
      const replay = await repeated(tx, user.id, req.get("Idempotency-Key"), [
        req.method,
        req.path,
        req.body,
      ]);
      if (!replay) {
        const changed =
          key === "profile"
            ? await savePersonal(tx, user, body(req))
            : await saveSection(tx, user.id, key, body(req));
        if (changed) await requireCredits(tx, user.id);
      }
      return { profile: await profile(tx, user.id, user.email), balance: await balance(tx, user.id) };
    }),
  );
}

const uploads = process.env.VERCEL
  ? path.resolve("/tmp", ".local", "uploads")
  : path.resolve(".local", "uploads");
const signatures: Record<string, string> = {
  ".jpg": "ffd8ff",
  ".jpeg": "ffd8ff",
  ".png": "89504e470d0a1a0a",
  ".pdf": "25504446",
  ".doc": "d0cf11e0",
  ".docx": "504b0304",
};
export async function registerRoutes(app: Express) {
  app.use(["/api", "/uploads"], (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (req.get("Sec-Fetch-Site") === "cross-site" ||
        (req.get("Origin") && req.get("Origin")?.split("://")[1] !== req.get("host")))
    )
      return res.status(403).json({ message: "Invalid request origin" });
    next();
  });
  setupAuth(app);
  app.get("/api/subscription/plans", (_req, res) => res.json(plans));
  app.get(
    "/api/profile/share/:shareSlug",
    endpoint(async (req) => {
      const [p] = await db.select().from(profiles).where(eq(profiles.shareSlug, req.params.shareSlug));
      if (!p) throw new ApiError(404, "Profile unavailable");
      return profile(db, p.userId);
    }),
  );
  app.get("/uploads/:filename", async (req, res, next) => {
    try {
      const name = req.params.filename;
      if (!/^[\w-]+\.(png|jpe?g|docx?|pdf)$/i.test(name)) return res.sendStatus(404);
      const url = "/uploads/" + name;
      const [owner] = await db
        .select()
        .from(profiles)
        .where(or(eq(profiles.cvUrl, url), eq(profiles.photoUrl, url)));
      const mine =
        req.user &&
        (owner?.userId === req.user.id ||
          (
            await db
              .select()
              .from(files)
              .where(and(eq(files.url, url), eq(files.userId, req.user.id)))
          ).length > 0);
      if (!mine && !owner?.shareSlug) return res.sendStatus(403);
      res.set("X-Content-Type-Options", "nosniff");
      if (!/\.(png|jpe?g)$/i.test(name) && !(req.query.inline === "1" && /\.pdf$/i.test(name)))
        res.attachment(name);
      const filePath = path.join(uploads, name);
      try {
        await fs.access(filePath);
        return res.sendFile(name, { root: uploads, cacheControl: false });
      } catch {
        const [stored] = await db
          .select({ data: files.data })
          .from(files)
          .where(eq(files.url, url));
        if (!stored?.data) return res.sendStatus(404);
        const ext = path.extname(name).toLowerCase();
        const mime =
          ext === ".png"
            ? "image/png"
            : ext === ".jpg" || ext === ".jpeg"
              ? "image/jpeg"
              : ext === ".pdf"
                ? "application/pdf"
                : ext === ".doc"
                  ? "application/msword"
                  : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        res.type(mime);
        return res.send(Buffer.from(stored.data, "base64"));
      }
    } catch (e) {
      next(e);
    }
  });

  app.use("/api", requireAuth);
  app.get(
    "/api/subscription/preview/:planType",
    endpoint((req) => previewPlan(db, req.user!.id, req.params.planType)),
  );
  app.get("/api/subscription/packs", (_req, res) => res.json(packs));
  app.get(
    "/api/credits",
    endpoint((req) => balance(db, req.user!.id)),
  );
  app.get("/api/subscription/checkout", endpoint(async (req) => {
    const order = stripe && await pendingCheckout(db, req.user!.id);
    return {
      available: !!stripe || razorpayDemo,
      provider: stripe ? "stripe_test" : razorpayDemo ? "razorpay_demo" : null,
      pending: order ? summary(order) : null,
    };
  }));
  app.get("/api/subscription/checkout/:id",
    endpoint(async (req) => summary(await getOrder(req.user!.id, req.params.id))));
  app.post("/api/subscription/subscribe", endpoint((req) => subscribe(req.user!.id, req.body)));
  app.post("/api/subscription/credits/topup", endpoint((req) => startTopup(req.user!.id, req.body)));
  app.post(
    "/api/subscription/checkout/:id",
    endpoint((req) => checkSession(req.user!.id, req.params.id, req.body)),
  );
  app.post(
    "/api/subscription/cancel",
    endpoint((req) =>
      locked(req.user!.id, async (tx) => {
        const userId = req.user!.id;
        const current = await balance(tx, userId);
        if (!current.hasSubscription || !current.demo)
          throw new ApiError(409, "Cancellation requires an active demo plan");
        const { immediate } = z.object({ immediate: z.boolean().optional() }).parse(req.body || {});
        if (immediate && razorpayDemo) {
          await tx
            .update(subscriptions)
            .set({ active: false, cancelAtEnd: true, endDate: new Date() })
            .where(and(eq(subscriptions.userId, userId), eq(subscriptions.active, true)));
        } else {
          if (!current.endDate)
            throw new ApiError(409, "Cancellation requires a dated demo plan");
          await tx
            .update(subscriptions)
            .set({ cancelAtEnd: true })
            .where(and(eq(subscriptions.userId, userId), eq(subscriptions.active, true)));
        }
        return balance(tx, userId);
      }),
    ),
  );
  app.post(
    "/api/subscription/demo-pay",
    endpoint((req) =>
      locked(req.user!.id, async (tx) => {
        if (!razorpayDemo) throw new ApiError(503, "Demo Razorpay checkout is unavailable.");
        const userId = req.user!.id;
        const body = z
          .object({
            planType: z.string().optional(),
            packId: z.string().optional(),
            replaceExisting: z.boolean().optional(),
          })
          .strict()
          .parse(req.body);
        if (body.packId) {
          const pack = packs.find((p) => p.id === body.packId);
          if (!pack) throw new ApiError(400, "Invalid credit pack selection.");
          const current = await balance(tx, userId);
          if (!current.hasSubscription)
            throw new ApiError(403, "An active subscription is required for a top-up.");
          await tx
            .update(subscriptions)
            .set({ creditsRemaining: current.creditsRemaining + pack.credits })
            .where(and(eq(subscriptions.userId, userId), eq(subscriptions.active, true)));
          await tx.insert(creditPurchases).values({
            userId,
            credits: pack.credits,
            amount: pack.price,
            paymentIntent: "rzp_demo_" + randomUUID(),
          });
          return {
            status: "paid",
            creditsAdded: pack.credits,
            balance: await balance(tx, userId),
          };
        }
        const plan = plans.find((p) => p.name === body.planType);
        if (!plan) throw new ApiError(400, "Invalid subscription plan.");
        const current = await balance(tx, userId);
        if (current.hasSubscription) {
          if (!body.replaceExisting) {
            throw new ApiError(409, "You already have an active subscription.");
          }
          await tx
            .update(subscriptions)
            .set({ active: false, cancelAtEnd: true })
            .where(and(eq(subscriptions.userId, userId), eq(subscriptions.active, true)));
        }
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 1);
        await tx.insert(subscriptions).values({
          userId,
          planType: plan.name,
          creditsAllocated: plan.credits,
          creditsRemaining: plan.credits,
          demo: true,
          active: true,
          endDate,
        });
        return {
          status: "paid",
          planType: plan.name,
          creditsAdded: plan.credits,
          balance: await balance(tx, userId),
        };
      }),
    ),
  );

  app.get(
    "/api/profile",
    endpoint((req) => db.transaction((tx: Tx) => profile(tx, req.user!.id, req.user!.email))),
  );
  app.put(
    "/api/profile",
    write("profile", (req) => req.body),
  );
  app.post(
    "/api/profile/share",
    endpoint((req) =>
      locked(req.user!.id, async (tx) => {
        const userId = req.user!.id;
        const [old] = await tx.select().from(profiles).where(eq(profiles.userId, userId));
        const shareSlug = old?.shareSlug || randomUUID();
        if (!old) await tx.insert(profiles).values({ userId, shareSlug });
        else if (!old.shareSlug)
          await tx.update(profiles).set({ shareSlug }).where(eq(profiles.userId, userId));
        return { shareSlug };
      }),
    ),
  );
  for (const key of sections) {
    const url = "/api/" + key;
    app.get(
      url,
      endpoint((req) => list(db, key, req.user!.id)),
    );
    app.put(
      url,
      write(key, (req) => req.body),
    );
    app.post(
      url,
      write(key, (req) => ({
        changes: [
          z
            .record(z.unknown())
            .transform(({ expected: _expected, ...record }) => record)
            .refine((x) => !("id" in x))
            .parse(req.body),
        ],
      })),
    );
    app.put(
      url + "/:id",
      write(key, (req) => {
        const { expected: _expected, ...record } = z.record(z.unknown()).parse(req.body);
        return { changes: [{ ...record, id: req.params.id }] };
      }),
    );
    app.delete(
      url + "/:id",
      write(key, (req) => ({ deleted: [req.params.id] })),
    );
  }

  app.post(
    "/api/upload",
    endpoint(async (req) => {
      const { filename, dataBase64, kind } = z
        .object({ filename: z.string().max(255), dataBase64: z.string(), kind: z.enum(["photo", "cv"]) })
        .strict()
        .parse(req.body);
      const ext = path.extname(filename).toLowerCase();
      const file = Buffer.from(dataBase64.split(",").pop()!, "base64");
      if (
        !signatures[ext] ||
        (kind === "photo") !== /\.(jpe?g|png)$/.test(ext) ||
        !file.subarray(0, 8).toString("hex").startsWith(signatures[ext]) ||
        file.length > (kind === "photo" ? 5 : 10) * 1048576
      )
        throw new ApiError(400, "Invalid file format or size");
      const name = randomUUID() + ext;
      await fs.mkdir(uploads, { recursive: true });
      await fs.writeFile(path.join(uploads, name), file, { flag: "wx" });
      const url = "/uploads/" + name;
      await db.insert(files).values({
        url,
        kind,
        userId: req.user!.id,
        data: file.toString("base64"),
      });
      return { url };
    }),
  );
  app.use("/api", (_req, res) => res.status(404).json({ message: "Unknown endpoint" }));
  return createServer(app);
}
