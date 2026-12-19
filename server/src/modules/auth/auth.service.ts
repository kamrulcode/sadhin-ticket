import type { IncomingHttpHeaders } from "node:http";
import { fromNodeHeaders } from "better-auth/node";
import type { Auth } from "./auth.config.js";
import type { SessionActor } from "./auth.types.js";

/**
 * Resolves the Better Auth session for a request's headers.
 * Returns null when there is no valid session (anonymous request).
 * Authorization (roles) is resolved separately by the users module;
 * this service only answers "who is authenticated".
 */
export async function getSessionActor(
  auth: Auth,
  headers: IncomingHttpHeaders,
): Promise<SessionActor | null> {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(headers),
  });

  if (!session?.user) {
    return null;
  }

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name ?? null,
  };
}
