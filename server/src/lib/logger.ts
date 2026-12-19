/**
 * Minimal server-side logging (no external dependency in Phase 03).
 * Logs stay on the server console — never sent to clients, and error
 * logging must never include secrets, credentials, or env values.
 */
function format(level: string, message: string): string {
  return `[${new Date().toISOString()}] ${level}: ${message}`;
}

export const logger = {
  info(message: string): void {
    console.log(format("INFO", message));
  },
  warn(message: string): void {
    console.warn(format("WARN", message));
  },
  error(message: string, error?: unknown): void {
    const detail =
      error instanceof Error ? ` (${error.name}: ${error.message})` : "";
    console.error(format("ERROR", `${message}${detail}`));
  },
};
