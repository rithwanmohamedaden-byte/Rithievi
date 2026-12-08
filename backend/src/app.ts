import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { requireAuth } from "./auth";
import { config } from "./config";
import { errorHandler } from "./errors";
import { logger } from "./logger";
import { authRouter } from "./routes/auth";
import { profilesRouter } from "./routes/profiles";
import { titlesRouter } from "./routes/titles";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: "10kb" }));
  app.use(pinoHttp({ logger }));

  // Liveness probe: no dependencies, so it stays up when the DB doesn't.
  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  const apiLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false });
  // Tighter on auth to slow down password guessing.
  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });

  app.use("/api/auth", authLimiter, authRouter);
  app.use("/api/titles", apiLimiter, requireAuth, titlesRouter);
  app.use("/api/profiles", apiLimiter, requireAuth, profilesRouter);

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  app.use(errorHandler);
  return app;
}
