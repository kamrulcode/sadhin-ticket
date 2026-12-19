import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../lib/api-error.js";
import { logger } from "../lib/logger.js";

/**
 * Central error handler (must be registered last).
 *
 * - ApiError: expected failures — status and message are safe to show.
 * - Anything else: logged server-side only; the client receives a
 *   generic 500. Stack traces, env values, and driver details are
 *   never exposed in responses.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      data: null,
    });
    return;
  }

  logger.error("Unhandled error", error);
  res.status(500).json({
    success: false,
    message: "Internal server error.",
    data: null,
  });
}
