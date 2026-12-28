import passport from "passport";
import { Strategy } from "passport-local";
import type { Express, RequestHandler } from "express";
import session from "express-session";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { storage } from "./storage";
import { validatePasswordStrength } from "@shared/profile";
import type { User } from "@shared/schema";

type Identity = Pick<User, "id" | "email" | "username">;
declare global {
  namespace Express {
    interface User extends Identity {}
  }
}

const derive = promisify(scrypt);
const identity = ({ id, email, username }: User): Identity => ({ id, email, username });

function getTokenSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "test") return randomBytes(32).toString("hex");
  const secretPath = process.env.VERCEL
    ? path.resolve("/tmp", ".local", "token.secret")
    : path.resolve(process.cwd(), ".local", "token.secret");
  try {
    return fs.readFileSync(secretPath, "utf8").trim();
  } catch {
    const generated = randomBytes(32).toString("hex");
    try {
      fs.mkdirSync(path.dirname(secretPath), { recursive: true });
      fs.writeFileSync(secretPath, generated, "utf8");
    } catch {
      // ignore write errors
    }
    return generated;
  }
}

const tokenSecret = getTokenSecret();

function signAuthToken(user: Identity): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      username: user.username ?? null,
      exp: Date.now() + 86400000,
    }),
  ).toString("base64url");
  const sig = createHmac("sha256", tokenSecret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAuthToken(token: string): Identity | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac("sha256", tokenSecret).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof data?.id === "string" &&
      typeof data?.email === "string" &&
      typeof data?.exp === "number" &&
      data.exp > Date.now()
    ) {
      return { id: data.id, email: data.email, username: data.username ?? null };
    }
  } catch {
    return null;
  }
  return null;
}
const registration = z
  .object({
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(254, "Email must be at most 254 characters")
      .toLowerCase()
      .refine((v) => v.endsWith("@gmail.com"), "Only @gmail.com email addresses are allowed"),
    username: z
      .string()
      .trim()
      .min(1, "Username is required")
      .max(30, "Username must be at most 30 characters")
      .optional(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(256, "Password must be at most 256 characters")
      .superRefine((val, ctx) => {
        const err = validatePasswordStrength(val);
        if (err) ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
      }),
  })
  .strict();

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.isAuthenticated() && !req.user)
    return void res.status(401).json({ message: "Please log in." });
  const userId = req.user?.id;
  const expected = req.get("X-Account");
  if (expected && expected !== userId)
    return void res.status(403).json({ message: "Account changed. Refresh the page." });
  next();
};

export function setupAuth(app: Express) {
  const production = process.env.NODE_ENV === "production";
  if (production && !process.env.SESSION_SECRET) throw Error("Set SESSION_SECRET in production");
  app.use(
    session({
      secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
      resave: false,
      saveUninitialized: false,
      store: storage.sessionStore,
      cookie: { secure: production, httpOnly: true, sameSite: "lax", maxAge: 86400000 },
    }),
  );
  app.use(passport.initialize(), passport.session());
function readCookieToken(cookieHeader?: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0 && part.slice(0, idx).trim() === "canar_token") {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

  app.use(async (req, _res, next) => {
    if (!req.user) {
      const auth = req.get("Authorization");
      const rawToken = auth?.startsWith("Bearer ")
        ? auth.slice(7).trim()
        : readCookieToken(req.get("cookie"));
      if (rawToken) {
        const claims = verifyAuthToken(rawToken);
        if (claims) {
          try {
            let user = await storage.getUser(claims.id);
            if (!user && !process.env.DATABASE_URL) {
              const { db } = await import("./db");
              const { users } = await import("@shared/schema");
              await db
                .insert(users)
                .values({
                  id: claims.id,
                  email: claims.email,
                  username: claims.username,
                  password: "token-restored",
                })
                .onConflictDoNothing();
              user = await storage.getUser(claims.id);
            }
            if (user) req.user = identity(user);
          } catch {
            // ignore token lookup errors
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
          (await derive(password, salt, 64)) as Buffer,
        );
        done(null, match ? identity(user) : false);
      } catch (e) {
        done(e);
      }
    }),
  );
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user ? identity(user) : false);
    } catch (e) {
      done(e);
    }
  });
  app.post("/api/register", async (req, res, next) => {
    const result = registration.safeParse(req.body);
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });
    const { email, username, password } = result.data;
    try {
      if (await storage.getUserByEmail(email))
        return res.status(409).json({ message: "Email already registered" });
      const salt = randomBytes(16).toString("hex");
      const hash = (await derive(password, salt, 64)) as Buffer;
      const user = identity(
        await storage.createUser({ email, username, password: hash.toString("hex") + "." + salt }),
      );
      req.login(user, (err) => {
        if (err) return next(err);
        const token = signAuthToken(user);
        res.cookie("canar_token", token, {
          httpOnly: true,
          sameSite: "lax",
          secure: production,
          maxAge: 86400000,
        });
        res.status(201).json({ ...user, token });
      });
    } catch (e: any) {
      if (e.code === "23505") return res.status(409).json({ message: "Email already registered" });
      next(e);
    }
  });
  app.post("/api/login", (req, res, next) => {
    const parsed = z
      .object({
        username: z
          .string()
          .trim()
          .min(1, "Email is required")
          .max(254)
          .toLowerCase()
          .refine((v) => v.endsWith("@gmail.com"), "Only @gmail.com email addresses are allowed"),
        password: z.string().min(1, "Password is required").max(1024),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: parsed.error.issues[0].message });
    passport.authenticate("local", (err: unknown, user: Identity | false) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ message: "Incorrect email or password" });
      req.login(user, (e) => {
        if (e) return next(e);
        const token = signAuthToken(user);
        res.cookie("canar_token", token, {
          httpOnly: true,
          sameSite: "lax",
          secure: production,
          maxAge: 86400000,
        });
        res.json({ ...user, token });
      });
    })(req, res, next);
  });
  app.post("/api/logout", requireAuth, (req, res, next) => {
    req.logout((err) =>
      err
        ? next(err)
        : req.session.destroy((e) => {
            if (e) return next(e);
            res.clearCookie("connect.sid").clearCookie("canar_token").sendStatus(204);
          }),
    );
  });
  app.get("/api/user", requireAuth, (req, res) => res.json(req.user));
}
