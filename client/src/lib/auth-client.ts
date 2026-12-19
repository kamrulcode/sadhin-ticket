import { createAuthClient } from "better-auth/react";

/**
 * Better Auth client for the browser.
 *
 * Talks directly to the Express server's Better Auth handler
 * (`/api/auth/*` on the API origin — the chosen cross-origin
 * credentialed topology; see docs/phase-03-setup-documentation.md).
 * Session cookies are sent with credentialed requests; the server
 * allows only the configured client origin (CORS + trustedOrigins).
 *
 * Authentication screens are intentionally not built in Phase 03 —
 * this client is the integration point later phases will use.
 * Application roles (Passenger / Counter Staff / Admin / Super Admin)
 * are resolved server-side from the application user model, never
 * assigned by the client.
 */
export const authClient = createAuthClient({
  baseURL: (
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
  ).replace(/\/+$/, ""),
});

export const { signIn, signUp, signOut, useSession } = authClient;
