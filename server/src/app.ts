import cors from "cors";
import express, { type Express } from "express";
import type { EnvConfig } from "./config/env.js";
import { pingDatabase } from "./db/mongo.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { registerAuthRoutes } from "./modules/auth/auth.routes.js";
import type { Auth } from "./modules/auth/auth.config.js";

export interface CreateAppOptions {
  env: EnvConfig;
  auth: Auth | null;
}

/**
 * Builds the Express application without starting it.
 *
 * Ordering matters:
 * 1. CORS (single trusted client origin, credentials allowed for the
 *    Better Auth session cookie) — chosen topology: direct
 *    cross-origin credentialed requests from the Next.js client to
 *    this API. See docs/phase-03-setup-documentation.md.
 * 2. Better Auth handler — BEFORE `express.json()` (see auth.routes).
 * 3. JSON body parsing, then application routes (health today;
 *    module routers under /api/v1 are added per feature step).
 * 4. API 404 handler, then the central error handler (last).
 */
export function createApp({ env, auth }: CreateAppOptions): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  registerAuthRoutes(app, auth);

  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    const databaseConnected = await pingDatabase().catch(() => false);
    const healthy = databaseConnected;

    res.status(healthy ? 200 : 503).json({
      success: healthy,
      message: healthy
        ? "Shadhin Bus Ticket API is running"
        : "Shadhin Bus Ticket API is running but the database is disconnected",
      data: {
        status: healthy ? "healthy" : "degraded",
        database: {
          status: databaseConnected ? "connected" : "disconnected",
        },
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
