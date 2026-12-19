import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Centralized, validated server configuration.
 *
 * Loads `server/.env` (one level above `src/` or `dist/`) using Node's
 * built-in env-file support, then validates every required variable.
 * All other server code reads configuration from here — never from
 * `process.env` directly — and no secret value is ever printed in an
 * error message.
 */

export interface EnvConfig {
  nodeEnv: string;
  port: number;
  mongodbUri: string;
  databaseName?: string;
  betterAuthSecret: string;
  betterAuthUrl: string;
  clientUrl: string;
}

let cachedEnv: EnvConfig | null = null;

function loadDotEnv(): void {
  const envPath = fileURLToPath(new URL("../../.env", import.meta.url));
  if (existsSync(envPath)) {
    try {
      process.loadEnvFile(envPath);
    } catch {
      // A malformed .env file is reported by the validation below as
      // missing variables; never fail with a raw parser stack here.
    }
  }
}

function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export function getEnv(): EnvConfig {
  if (cachedEnv) {
    return cachedEnv;
  }

  loadDotEnv();

  const errors: string[] = [];

  const nodeEnv = process.env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(nodeEnv)) {
    errors.push(
      `NODE_ENV must be one of development, test, production (got "${nodeEnv}").`,
    );
  }

  const rawPort = process.env.PORT ?? "5000";
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push(`PORT must be an integer between 1 and 65535 (got "${rawPort}").`);
  }

  const mongodbUri = process.env.MONGODB_URI;
  if (!mongodbUri) {
    errors.push(
      "MONGODB_URI is required. Copy server/.env.example to server/.env and set a MongoDB connection string.",
    );
  } else if (
    !mongodbUri.startsWith("mongodb://") &&
    !mongodbUri.startsWith("mongodb+srv://")
  ) {
    errors.push(
      "MONGODB_URI must start with mongodb:// or mongodb+srv:// (check for typos; do not paste credentials into source code).",
    );
  }

  const databaseName = process.env.DATABASE_NAME || undefined;

  const betterAuthSecret = process.env.BETTER_AUTH_SECRET;
  if (!betterAuthSecret) {
    errors.push(
      "BETTER_AUTH_SECRET is required. Generate one locally (for example: openssl rand -base64 32) and put it in server/.env — never commit it.",
    );
  } else if (betterAuthSecret.length < 32) {
    errors.push(
      "BETTER_AUTH_SECRET is too short. Better Auth requires a high-entropy secret of at least 32 characters.",
    );
  }

  const betterAuthUrl = process.env.BETTER_AUTH_URL;
  if (!betterAuthUrl) {
    errors.push(
      "BETTER_AUTH_URL is required (the public base URL of this API, for example http://localhost:5000).",
    );
  } else if (!isValidUrl(betterAuthUrl)) {
    errors.push(`BETTER_AUTH_URL must be a valid URL (got "${betterAuthUrl}").`);
  }

  const clientUrl = process.env.CLIENT_URL;
  if (!clientUrl) {
    errors.push(
      "CLIENT_URL is required (the frontend origin allowed by CORS/trusted origins, for example http://localhost:3000).",
    );
  } else if (!isValidUrl(clientUrl)) {
    errors.push(`CLIENT_URL must be a valid URL (got "${clientUrl}").`);
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid server environment configuration:\n${errors.map((e) => `- ${e}`).join("\n")}`,
    );
  }

  // Origins/base URLs must match exactly in CORS and Better Auth
  // trustedOrigins — a trailing slash would silently break both.
  const normalizeBaseUrl = (value: string): string =>
    value.replace(/\/+$/, "");

  cachedEnv = {
    nodeEnv,
    port,
    mongodbUri: mongodbUri as string,
    databaseName,
    betterAuthSecret: betterAuthSecret as string,
    betterAuthUrl: normalizeBaseUrl(betterAuthUrl as string),
    clientUrl: normalizeBaseUrl(clientUrl as string),
  };

  return cachedEnv;
}
