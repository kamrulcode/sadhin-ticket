import type { NextFunction, Request, Response } from "express";

/**
 * Answers unknown API routes with the standard JSON error envelope.
 * Unmatched non-API paths fall through to the error handler, which
 * also produces a JSON 404 for this API-only server.
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({
      success: false,
      message: "API route not found.",
      data: null,
    });
    return;
  }
  next();
}
