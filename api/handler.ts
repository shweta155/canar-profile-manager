import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes, registerStripeWebhook } from "../server/routes";
import { ensureLocalSchema } from "../server/db";

const app = express();
app.set("trust proxy", 1);
registerStripeWebhook(app);
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: false }));

let ready: Promise<void> | null = null;
function init() {
  if (!ready) {
    ready = (async () => {
      await ensureLocalSchema();
      await registerRoutes(app);
      app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
        const status = err.status || err.statusCode || 500;
        res.status(status).json({ message: status === 413 ? "Upload too large" : "Request failed" });
      });
    })();
  }
  return ready;
}

export default async function handler(req: Request, res: Response) {
  await init();
  return app(req, res);
}
