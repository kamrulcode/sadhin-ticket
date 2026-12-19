import type { Server } from "node:http";
import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./db/mongo.js";
import { logger } from "./lib/logger.js";
import { createAuth, type Auth } from "./modules/auth/auth.config.js";

/**
 * Bootstrap only: validate config, connect MongoDB, create Better
 * Auth when the database is available, then listen.
 *
 * Startup policy for Phase 03: invalid environment configuration is
 * fatal (clear error, exit 1). A MongoDB connection failure is logged
 * loudly and the server still starts in degraded mode so that
 * `GET /api/health` can report the database as disconnected instead
 * of the API being silently unreachable. Booking/payment features
 * (later phases) must refuse sales while degraded — fail closed at
 * the feature level, per Phase 01/02.
 */
async function main(): Promise<void> {
  let env: ReturnType<typeof getEnv>;
  try {
    env = getEnv();
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "Invalid server environment.",
    );
    process.exit(1);
  }

  let auth: Auth | null = null;
  try {
    const { client, db } = await connectDatabase({
      uri: env.mongodbUri,
      databaseName: env.databaseName,
    });
    auth = createAuth(db, client, env);
    logger.info(
      `Connected to MongoDB${env.databaseName ? ` (database: ${env.databaseName})` : ""}.`,
    );
  } catch (error) {
    logger.error(
      "MongoDB connection failed; starting in degraded mode. Health endpoint will report the database as disconnected.",
      error,
    );
  }

  const app = createApp({ env, auth });

  const server: Server = app.listen(env.port, () => {
    logger.info(
      `Shadhin Bus Ticket API listening on http://localhost:${env.port} (NODE_ENV=${env.nodeEnv}, database: ${auth ? "connected" : "disconnected"}).`,
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info(`Received ${signal}; shutting down gracefully...`);

    const forceTimeout = setTimeout(() => {
      logger.error("Graceful shutdown timed out; forcing exit.");
      process.exit(1);
    }, 10000);
    forceTimeout.unref();

    server.close(async () => {
      clearTimeout(forceTimeout);
      await disconnectDatabase().catch(() => undefined);
      logger.info("Server shut down cleanly.");
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  logger.error("Failed to start server", error);
  process.exit(1);
});
