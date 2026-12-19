import type { NextFunction, Request, Response } from "express";
import type { AppRole } from "../modules/auth/auth.types.js";
import type { AuthenticatedRequest } from "./require-auth.js";

/**
 * Guard: rejects authenticated requests whose application role is not
 * allowed for the route (403).
 *
 * `req.userRole` is populated from the application user model
 * (`modules/users`) by upstream middleware in the users/RBAC step;
 * Better Auth itself never assigns these roles, so users cannot grant
 * themselves privileged access at sign-up (Phase 02 §2.5). Until that
 * step lands, role-guarded routes must also sit behind `requireAuth`.
 */
export function requireRole(...allowedRoles: AppRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const role = (req as AuthenticatedRequest).userRole;

    if (!role || !allowedRoles.includes(role)) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
        data: null,
      });
      return;
    }

    next();
  };
}
