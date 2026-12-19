import type { Express, Request, Response } from "express";
import { toNodeHandler } from "better-auth/node";
import type { Auth } from "./auth.config.js";
import { logger } from "../../lib/logger.js";

/**
 * Mounts the Better Auth handler on the Express app.
 *
 * Must be registered BEFORE `express.json()` (body parsers would
 * consume the request stream first — official Better Auth/Express
 * integration requirement).
 *
 * Express 5 note: catch-all paths use the named-wildcard syntax
 * (`/api/auth/*splat`); the Express 4 form `/api/auth/*` no longer
 * matches in path-to-regexp v8.
 *
 * When MongoDB is unavailable the auth instance cannot be created and
 * this registration answers `503 auth-unavailable` JSON instead of a
 * misleading 404, so clients and health checks can tell the difference.
 */
export function registerAuthRoutes(app: Express, auth: Auth | null): void {
  if (auth) {
    app.all("/api/auth/*splat", toNodeHandler(auth));
    return;
  }

  logger.warn(
    "Better Auth routes mounted in unavailable mode (database not connected).",
  );
  app.all("/api/auth/*splat", (_req: Request, res: Response) => {
    res.status(503).json({
      success: false,
      message:
        "Authentication is temporarily unavailable because the database is not connected.",
      data: null,
    });
  });
}
