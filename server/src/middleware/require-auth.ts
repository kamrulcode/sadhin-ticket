import type { NextFunction, Request, Response } from "express";
import type { Auth } from "../modules/auth/auth.config.js";
import { getSessionActor } from "../modules/auth/auth.service.js";
import type { AppRole } from "../modules/auth/auth.types.js";

/**
 * Request augmentation populated by `requireAuth` (and, in a later
 * users/RBAC step, role resolution). Controllers read identity from
 * here — never from client-supplied headers or bodies.
 */
export interface AuthenticatedRequest extends Request {
  userId?: string;
  userEmail?: string;
  userRole?: AppRole;
}

/**
 * Guard: rejects unauthenticated requests (401) or, when Better Auth
 * itself is unavailable because the database is disconnected, 503.
 * Role enforcement is layered on top by `require-role.ts`.
 */
export function requireAuth(auth: Auth | null) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!auth) {
      res.status(503).json({
        success: false,
        message:
          "Authentication is temporarily unavailable because the database is not connected.",
        data: null,
      });
      return;
    }

    try {
      const actor = await getSessionActor(auth, req.headers);
      if (!actor) {
        res.status(401).json({
          success: false,
          message: "Authentication required. Please sign in.",
          data: null,
        });
        return;
      }

      const authenticatedReq = req as AuthenticatedRequest;
      authenticatedReq.userId = actor.userId;
      authenticatedReq.userEmail = actor.email;
      next();
    } catch (error) {
      next(error);
    }
  };
}
