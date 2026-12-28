import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes, registerStripeWebhook } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { ensureLocalSchema } from "./db";

const app = express();
registerStripeWebhook(app);
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: false }));

(async () => {
  await ensureLocalSchema();
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    res.status(status).json({ message: status === 413 ? "Upload too large" : "Request failed" });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: process.env.HOST || "127.0.0.1",
      ...(process.platform !== "win32" ? { reusePort: true } : {}),
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
