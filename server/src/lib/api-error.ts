/**
 * Typed API error. Services throw ApiError for expected failures
 * (validation, conflicts, not found, ...); the central error handler
 * maps it to the standard JSON error envelope. Unexpected errors are
 * logged server-side and returned as a generic 500 without details.
 */
export class ApiError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
  }
}
