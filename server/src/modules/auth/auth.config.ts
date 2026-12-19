import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import type { Db, MongoClient } from "mongodb";
import type { EnvConfig } from "../../config/env.js";

/**
 * Better Auth server instance factory.
 *
 * Better Auth owns authentication: users, credentials, accounts, and
 * sessions (stored through the MongoDB adapter). This application does
 * NOT duplicate password or session storage.
 *
 * Application authorisation (Passenger / Counter Staff / Admin /
 * Super Admin roles, counter assignments) is deliberately NOT part of
 * this instance: roles live in the application user model
 * (`modules/users`) and are enforced by server middleware — a user can
 * never gain a privileged role through Better Auth sign-up.
 *
 * A factory (rather than a module-level singleton) lets `server.ts`
 * create the instance only after a successful MongoDB connection, so
 * the API can still start and report degraded health without it.
 */
export function createAuth(db: Db, client: MongoClient, env: EnvConfig) {
  return betterAuth({
    database: mongodbAdapter(db, { client }),
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    trustedOrigins: [env.clientUrl],
    emailAndPassword: {
      enabled: true,
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
