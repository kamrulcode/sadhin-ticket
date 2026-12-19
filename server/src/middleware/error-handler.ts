import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../lib/api-error.js";
import { logger } from "../lib/logger.js";

/**
 * Central error handler (must be registered last).
 *
 * - Malformed JSON body (body-parser SyntaxError): 400 with a fixed
 *   message. The offending body is never echoed or logged.
 * - ApiError: expected failures — status and message are safe to show.
 * - Anything else: logged server-side only; the client receives a
 *   generic 500. Unrelated internal errors are never converted to 400.
 *   Stack traces, env values, and driver details are never exposed.
 */
function isMalformedJsonError(error: unknown): boolean {
  if (!(error instanceof SyntaxError)) {
    return false;
  }
  const candidate = error as SyntaxError & { type?: unknown; body?: unknown };
  return candidate.type === "entity.parse.failed" || "body" in candidate;
}
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (isMalformedJsonError(error)) {
    res.status(400).json({
      success: false,
      message: "Request body contains malformed JSON.",
      data: null,
    });
    return;
  }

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
