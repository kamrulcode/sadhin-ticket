# Shadhin Bus Ticket — Phase 03 Setup Documentation

## Development Environment Setup (Steps 3.1–3.10)

| Field | Value |
|---|---|
| Project | Shadhin Bus Ticket Management System |
| Phase | Phase 03 — Project setup & development environment |
| Status | Setup implemented and verified as far as the local environment allows (see Section 17). No booking, payment, or dashboard features were built. |
| Date | 19 December 2026 |
| Basis | `docs/phase-01-project-requirements.md`, `docs/phase-02-system-architecture-database-design.md`, `docs/phase-03-project-structure.md`, `docs/phase-03-git-workflow.md` |

> This document describes the **actual** implementation produced by Phase 03 setup, including what could not be verified live on this machine (Section 17). It contains no real secrets.

---

## 1. Project Overview

Shadhin Bus Ticket is a bus ticket booking and management platform for one bus company selling through two channels: online passenger booking and physical ticket counters. Phase 01 fixed the business rules (two directional routes — Mirpur-12 ↔ Vagga (Bhanga) — segment-based seat booking, pooled online/counter inventory, hold → pay → confirm, counter-assignment and pickup rules, roles). Phase 02 fixed the workflows and flowcharts. **Phase 03 is only the development-environment setup**: separate `client/` and `server/` applications that start, type-check, lint, and build cleanly, with environment validation, MongoDB connection infrastructure, Better Auth integration points, and a health-check endpoint. No booking, payment, seat-inventory, admin, or counter functionality exists yet.

### Overall architecture

```mermaid
flowchart LR
    Browser["Browser<br/>Passenger / Counter Staff / Admin"]
    Client["client/ — Next.js + TypeScript<br/>Tailwind CSS + shadcn/ui<br/>Presentation only"]
    Server["server/ — Express + TypeScript<br/>REST API under /api<br/>Auth handler + guards + services"]
    Mongo[("MongoDB<br/>Application data + Better Auth collections")]
    Browser --> Client
    Client -->|"HTTP JSON + session cookie<br/>api-client / auth-client"| Server
    Server -->|"Native MongoDB driver<br/>Repositories + transactions"| Mongo
    Server -.->|"Better Auth adapter"| Mongo
```

The backend is authoritative (Phase 01 §10, Phase 02 §1.2): the client never calculates fares, decides seat availability, verifies payments, or assigns roles.

---

## 2. Technology Stack

| Layer | Choice | Installed version (verified) |
|---|---|---|
| Frontend framework | Next.js (App Router), scaffolded with `create-next-app@latest` | `next 16.5.3` |
| Frontend language/UI | TypeScript, React | `react 19.3.1`, `typescript 5.9.3` (client) |
| Styling/UI kit | Tailwind CSS v4 (CSS-first, `@tailwindcss/turbopack`, `tw-animate-css`) + shadcn/ui (`init -d`, style `base-nova`, `cn` util, first component `Button`) | `tailwindcss 4.3.3`, `shadcn 4.24.1`, `@base-ui/react 1.10.0`, `class-variance-authority 0.7.1` |
| Backend runtime | Node.js (ESM, `"type": "module"`) + Express | Node `v24.19.0` on the setup machine, `express 5.3.0` |
| Backend language/tooling | TypeScript + `tsx watch` hot-reload dev runner | `typescript 5.9.3` (server), `tsx 4.23.16` |
| Database | MongoDB via the **native driver** (Section 7 decision) | `mongodb 7.10.1` |
| Authentication | Better Auth — server instance on Express, client SDK in Next.js | `better-auth 1.7.31` (both apps) |
| CORS | `cors` middleware, single configured client origin, credentials enabled | `cors 2.8.6` |
| Linting | ESLint flat config: `eslint-config-next` (client); ESLint + `typescript-eslint` (server) | client `eslint ^10`; server `eslint 10.x` + `typescript-eslint 8.x` |
| Package manager | npm (per application; no root workspace was introduced) | npm `12.2.0` on the setup machine |
| Version control | Git + GitHub (`origin`), Conventional Commits (see `docs/phase-03-git-workflow.md`) | branch `main` |

---

## 3. Project Structure

```text
online-bus-ticket/
├── .env.example            Root pointer file (apps use per-app env files; see Section 6)
├── .gitignore              Dependencies, secrets, build output, logs, caches, OS/editor files
├── README.md               Concise project introduction and quick start
├── docs/                   Phase documents (01 PRD, 02 architecture, 03 structure/git/setup)
├── client/                 Next.js application
│   ├── .env.example        Public variables only (NEXT_PUBLIC_API_URL)
│   ├── .env.local          Local dev values (git-ignored, not committed)
│   ├── components.json     shadcn/ui configuration
│   ├── next.config.ts / tsconfig.json / eslint.config.mjs
│   └── src/
│       ├── app/            Root layout (metadata: "Shadhin Bus Ticket"), minimal homepage,
│       │                   globals.css (Tailwind v4 + shadcn theme)
│       ├── components/ui/  shadcn/ui primitives (Button from init)
│       ├── lib/            api-client.ts (typed HTTP wrapper), auth-client.ts (Better Auth client), utils.ts (cn)
│       └── (features/, hooks/, types/, components/layout/, components/shared/)
│                           Created per feature in later phases — intentionally not empty now
└── server/                 Express application (migrated from the former api/ skeleton)
    ├── .env.example        All server variables with placeholders
    ├── .env                Local dev values (git-ignored, not committed)
    ├── tsconfig.json + tsconfig.build.json (build emit fixing the skeleton's missing file)
    └── src/
        ├── server.ts       Bootstrap only: env validation → MongoDB → Better Auth → listen, graceful shutdown
        ├── app.ts          Express factory: CORS → auth handler → JSON → /api/health → API 404 → error handler
        ├── config/env.ts   Validated configuration (single source; no other process.env reads)
        ├── db/             mongo.ts (shared client lifecycle), transaction.ts (withTransaction helper)
        ├── middleware/     require-auth, require-role, not-found, error-handler
        ├── lib/            api-error.ts (typed errors), logger.ts
        └── modules/auth/   Better Auth instance factory, routes, session service, types
                            (users/counters/buses/routes/trips/fares/seat-inventories/
                             bookings/payments/audit modules are added per later-phase steps)
```

Migration note: the pre-existing `api/` Express skeleton was copied to `server/`, restructured, and verified (typecheck/lint/build/dev/prod runs) before the old `api/` folder was removed. No other pre-existing work was overwritten. Full design rationale: `docs/phase-03-project-structure.md`.

### Frontend/backend communication

```mermaid
flowchart TD
    User["User action in Next.js UI"]
    User --> Which{"Auth or API data?"}
    Which -->|"Auth"| AuthClient["auth-client.ts<br/>better-auth/react"]
    Which -->|"Data"| ApiClient["api-client.ts<br/>typed fetch wrapper"]
    AuthClient --> CorsGate{"Server: CORS origin = CLIENT_URL<br/>and Better Auth trustedOrigins?"}
    ApiClient --> CorsGate
    CorsGate -->|"No"| Denied["Request rejected<br/>CORS / 401 / 403 JSON"]
    CorsGate -->|"Yes"| Handler["Express: auth handler or module route<br/>guards → validation → controller → service"]
    Handler --> Repo["Repository → MongoDB"]
    Repo --> Envelope["JSON envelope<br/>success / message / data"]
    Envelope --> User
```

All client HTTP goes through `src/lib/api-client.ts` (base URL from `NEXT_PUBLIC_API_URL`, `credentials: "include"` for the session cookie, server error envelope mapped to a typed `ApiClientError`). Feature code must not call `fetch` ad hoc.

---

## 4. Prerequisites

- **Node.js 20.9+ recommended** (setup verified on Node `v24.19.0`) and npm.
- **Git** with a configured identity (`user.name`/`user.email` — this repo resolves them from global config).
- **MongoDB** for real data/auth operation: a running instance reachable from `MONGODB_URI`. **Transactions additionally require a replica set** (single-node replica set locally, a replica-set deployment, or Atlas) — a standalone `mongod` cannot run multi-document transactions (Section 7). No MongoDB, Docker, or `mongosh` was available on the setup machine, and a downloaded ephemeral `mongod` binary crashed on startup (missing VC++ redistributable class of error), so live database verification was not possible here (Section 17).
- Nothing else: no global packages are required; each app installs its own dependencies.

---

## 5. Installation Instructions

```bash
# from the repository root
git clone <your-fork-or-origin-url> shadhin-bus-ticket
cd shadhin-bus-ticket

# server dependencies
cd server && npm install && cd ..

# client dependencies
cd client && npm install && cd ..
```

Then create local environment files (Section 6) before first run. Dependencies are installed **per application**; there is no root workspace and no root `package.json` by design (Section 16).

---

## 6. Environment Variable Configuration

Per-application files (real files are git-ignored; templates with placeholders are committed):

| File | Tracked? | Purpose |
|---|---|---|
| `server/.env` | No (git-ignored) | Local server secrets/values |
| `server/.env.example` | Yes | Names + safe placeholders for every server variable |
| `client/.env.local` | No (git-ignored) | Local public client values |
| `client/.env.example` | Yes | `NEXT_PUBLIC_API_URL` template |
| `.env.example` (root) | Yes | Pointer file only — there is intentionally no root `.env`; each app loads its own |

### Server variables (`server/.env`, validated in `src/config/env.ts` at startup)

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No (default `5000`) | API listen port |
| `NODE_ENV` | No (default `development`) | `development` / `test` / `production` |
| `MONGODB_URI` | **Yes** | MongoDB connection string; must start `mongodb://` or `mongodb+srv://`. Server-side secret — never exposed to the client. |
| `DATABASE_NAME` | No | Database name (defaults to the database in `MONGODB_URI`) |
| `BETTER_AUTH_SECRET` | **Yes, ≥32 chars** | Better Auth encryption/hashing secret (generate locally, e.g. `openssl rand -base64 32`). Server-side secret only. |
| `BETTER_AUTH_URL` | **Yes** | Public base URL of the API itself (for example `http://localhost:5000`) |
| `CLIENT_URL` | **Yes** | The single frontend origin allowed by CORS and listed in Better Auth `trustedOrigins` (for example `http://localhost:3000`) |

Validation behavior (verified): missing/invalid values produce one clear startup error listing every problem and exit code 1 before listening — without printing secret values. Local dev values in the git-ignored `server/.env` were generated on this machine (random 44-char secret placeholder); they are development-only and must be replaced for any shared/production deployment.

### Client variables (`client/.env.local`)

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | No (code fallback `http://localhost:5000`) | Base URL of the Express API used by `api-client.ts` and `auth-client.ts`. **Public by design** — never put secrets in `NEXT_PUBLIC_*` variables. |

Security rules: never commit real `.env` files; never expose database credentials or `BETTER_AUTH_SECRET` to the frontend; document only variable names/placeholders (as the `.env.example` files do).

---

## 7. MongoDB Setup

**Decision: native MongoDB driver (`mongodb` package), no ODM.** Reasoning: Phase 02 requires precise transaction/overlap control for seat inventories; the native driver exposes sessions/transactions directly with the least abstraction for beginners to debug; repositories (`*.repository.ts`) hide persistence so adopting Mongoose later — if schema modelling ever justifies it — is a contained change. Mongoose was not rejected forever; it was not needed for connection infrastructure and would add a second idiom to teach alongside repositories.

Infrastructure implemented (`server/src/db/`):

- `mongo.ts` — one shared `MongoClient` per process: `connectDatabase()` (connect + ping verification, credential-safe error messages), `getDatabase()` / `getMongoClient()` accessors, `pingDatabase()` for health, `disconnectDatabase()` for graceful shutdown. Connection options include a 5s server-selection timeout so a missing database fails fast and clearly.
- `transaction.ts` — `withTransaction(fn)`: begins a session/transaction, commits on success, aborts and rethrows on any error. This is the mechanism Phase 02 multi-seat atomicity will use.
- Startup policy: invalid env config is fatal; a failed MongoDB connection is logged loudly and the server starts in **degraded mode** (health reports the database disconnected, auth routes answer 503) so the failure is visible instead of silent. Later booking/payment features must refuse sales while degraded (fail closed, Phase 01/02).

**Transaction support requirement (important):** multi-document transactions require MongoDB running as a **replica set** (including a single-node replica set for local development), a sharded cluster, or Atlas. A standalone `mongod` rejects `startTransaction`. The deployment topology for this project is **Pending Confirmation** (local replica set vs. Atlas), and transaction behavior was **NOT VERIFIED** live in Phase 03 because no working MongoDB was available on the setup machine (Section 17) — the helper code is type-checked and built, and its API follows the official driver transaction pattern. No application collections were created in Phase 03; Better Auth's library collections (`user`, `session`, `account`, `verification`) will be created by its adapter on first use once a real database is connected.

---

## 8. Better Auth Configuration

Implemented per the official Better Auth installation and Express-integration documentation (checked for `better-auth@1.7.31`).

### Authentication architecture

```mermaid
flowchart TD
    UI["Future login/register UI<br/>features/auth — not built in Phase 03"]
    UI --> ClientSdk["auth-client.ts<br/>createAuthClient from better-auth/react<br/>baseURL = NEXT_PUBLIC_API_URL"]
    ClientSdk -->|"POST/GET /api/auth/*<br/>credentials include"| Cors["Express CORS<br/>origin = CLIENT_URL, credentials true"]
    Cors --> Handler["Better Auth handler<br/>app.all('/api/auth/*splat', toNodeHandler(auth))<br/>mounted BEFORE express.json()"]
    Handler --> Adapter["mongodbAdapter(db, { client })<br/>users / accounts / sessions"]
    Adapter --> Mongo[("MongoDB")]
    Handler -->|"Session cookie"| Cookie["Browser session cookie<br/>sent via api-client credentials"]
    Cookie --> Guard["requireAuth: auth.api.getSession<br/>+ fromNodeHeaders (server-side)"]
    Guard --> Role["requireRole + users model<br/>Passenger / Counter Staff / Admin / Super Admin<br/>resolved server-side — later step"]
```

- **Server instance** (`server/src/modules/auth/auth.config.ts`): `betterAuth({ database: mongodbAdapter(db, { client }), secret, baseURL: BETTER_AUTH_URL, trustedOrigins: [CLIENT_URL], emailAndPassword: { enabled: true } })`. Created by factory only after a successful MongoDB connection; when the database is down the routes answer a clear `503` JSON instead of a misleading 404.
- **Client** (`client/src/lib/auth-client.ts`): `createAuthClient({ baseURL: NEXT_PUBLIC_API_URL })` from `better-auth/react`; exports `signIn`, `signUp`, `signOut`, `useSession` for later UI steps. No auth screens were built in Phase 03.
- **Session verification approach:** guards call `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })` (`auth.service.ts`) on every protected request — identity is always re-validated server-side from the Better Auth session cookie; client-side session state is UX only.
- **Role authorisation strategy (separate from authentication):** Better Auth proves *who*; application roles (`passenger`, `counter-staff`, `admin`, `super-admin` — `auth.types.ts`) are resolved from the application user model (`modules/users`, future step) and enforced by `require-role.ts`. Sign-up can never self-assign a privileged role; staff/admin provisioning will happen through Admin management. Supporting Phase 01 back-office roles map into this later (Pending Confirmation).
- **Topology decision — direct cross-origin credentialed CORS (chosen)** vs. same-origin Next.js proxy: direct calls keep the Express server the single auth origin (Better Auth `baseURL`/`trustedOrigins` and the `cors` middleware already implement exactly this, per the official Express guide) with no extra proxy route to maintain or debug; a proxy would hide the API origin and complicate cookie/`baseURL` semantics for the separate-apps design. Costs accepted: production requires the real client origin in `CLIENT_URL`/`trustedOrigins`, credentialed CORS must allow exactly that origin (never `*` with credentials), and cookie `SameSite`/domain behavior must be re-checked for the production domains (Pending Confirmation, Section 16). On localhost, `localhost:3000` → `localhost:5000` is same-site, so dev cookies work with credentials enabled.
- **Security considerations:** secret is server-env only, ≥32 chars, rotatable via `BETTER_AUTH_SECRETS` if ever needed; passwords/hashing/sessions are entirely Better Auth's (no manual password storage, no duplicated internal tables — application code must not write Better Auth's collections directly); sessions are DB-backed through the adapter (revocable server-side); email/password is the only method enabled in Phase 03 (no social providers, no email-verification/MFA policy decided yet).

Required environment variables: server `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_URL` (Section 6); client `NEXT_PUBLIC_API_URL`.

---

## 9. Frontend Startup Instructions

```bash
cd client
npm install        # first time only
npm run dev        # http://localhost:3000
```

The homepage identifies the app as **Shadhin Bus Ticket** (root layout metadata + hero heading). No auth, booking, seat-selection, counter, admin, or payment screens exist yet — by design (later phases).

## 10. Backend Startup Instructions

```bash
cd server
npm install        # first time only
cp .env.example .env   # then set real local values (Section 6); Windows: copy .env.example .env
npm run dev        # tsx watch — http://localhost:5000
```

Production mode: `npm run build && npm start` (serves the compiled `dist/` output). If MongoDB is unreachable the server still starts in degraded mode and logs the connection failure clearly; see Section 12.

### Development startup sequence

```mermaid
flowchart TD
    Clone["Clone repo / open project"]
    Clone --> Install["npm install in server/ and in client/"]
    Install --> Env["Create server/.env and client/.env.local<br/>from the .env.example templates"]
    Env --> MongoQ{"MongoDB reachable<br/>at MONGODB_URI?"}
    MongoQ -->|"Yes"| Healthy["Server validates env, connects,<br/>creates Better Auth, listens on :5000<br/>GET /api/health → 200 healthy"]
    MongoQ -->|"No"| Degraded["Server validates env, logs DB failure,<br/>listens degraded on :5000<br/>GET /api/health → 503 disconnected"]
    Healthy --> Client["npm run dev in client/<br/>http://localhost:3000 — Shadhin Bus Ticket homepage"]
    Degraded --> Client
```

---

## 11. Development Scripts

Client (`client/package.json`):

| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `next dev` | Development server |
| `npm run build` | `next build` | Production build (includes type checking) |
| `npm start` | `next start` | Serve the production build |
| `npm run lint` | `eslint` | ESLint (Next core-web-vitals + TypeScript) |
| `npm run typecheck` | `tsc --noEmit` | TypeScript check without emitting |

Server (`server/package.json`):

| Script | Command | Purpose |
|---|---|---|
| `npm run dev` | `tsx watch src/server.ts` | Hot-reload development server |
| `npm run build` | `tsc -p tsconfig.build.json` | Compile to `dist/` |
| `npm start` | `node dist/server.js` | Run the compiled server |
| `npm run lint` | `eslint .` | ESLint flat config (JS recommended + typescript-eslint) |
| `npm run typecheck` | `tsc --noEmit` | TypeScript check without emitting |

Run frontend and backend independently in two terminals (commands above). There is intentionally **no root workspace/scripts** in Phase 03 — adding one is a documented later option only if it earns its complexity (Section 16).

---

## 12. Health Check Endpoint

`GET /api/health` (no authentication; reveals no env values, credentials, or stack traces):

Healthy (database reachable) — HTTP `200`:

```json
{
  "success": true,
  "message": "Shadhin Bus Ticket API is running",
  "data": { "status": "healthy", "database": { "status": "connected" } }
}
```

Degraded (database unreachable) — HTTP `503`, verified live in Phase 03:

```json
{
  "success": false,
  "message": "Shadhin Bus Ticket API is running but the database is disconnected",
  "data": { "status": "degraded", "database": { "status": "disconnected" } }
}
```

The health check pings MongoDB with a short timeout and never reports `healthy`/`connected` when the ping fails. Unknown `/api/*` routes return the JSON 404 envelope `{ success: false, message: "API route not found.", data: null }`, and all thrown errors pass through the central error handler (expected `ApiError`s keep their status/message; malformed JSON bodies return `400 { success: false, message: "Request body contains malformed JSON.", data: null }` — corrected in the final review, Section 18; unexpected errors return only a generic 500 message). No response exposes stack traces, env values, or the offending request body.

---

## 13. Git Workflow

Branch strategy (`main`, `feature/*`, `fix/*`, `docs/*`), Conventional Commits, daily workflow, safe practices, and the improved `.gitignore` are documented in `docs/phase-03-git-workflow.md`. Phase 03 setup changes (step 3.2's `.gitignore`, this phase's `client/`, `server/`, docs, and configs) are **uncommitted** pending owner review — no commit or push was made during setup.

---

## 14. Common Setup Errors and Solutions

| Symptom | Cause / fix |
|---|---|
| `Invalid server environment configuration: …` at startup listing variables | A required variable in `server/.env` is missing/invalid. The message names each problem without printing secret values. Copy from `server/.env.example` and fix the listed variables. |
| Server logs `MongoDB connection failed … starting in degraded mode` and health returns `503` disconnected | MongoDB is not running/reachable at `MONGODB_URI`, or `DATABASE_NAME`/URI default DB is unset. Start MongoDB (replica set for transactions, Section 7) or correct the URI. The API intentionally stays up so `/api/health` can report this. |
| Transactions fail with driver errors about transactions being unsupported | Standalone `mongod` — transactions require a replica set/sharded cluster/Atlas (Section 7). |
| `EADDRINUSE` port errors | Another process uses 5000 (server) or 3000 (client). Stop it or change `PORT` in `server/.env`. |
| `curl http://localhost:5000` fails but the server log says it is listening | Environment-specific name resolution (observed on the setup machine). Probe `http://127.0.0.1:5000` from terminals; browsers resolve `localhost` normally. |
| npm warn: install script for `esbuild` blocked by allowScripts policy | Informational on this npm version; `tsx` was verified working regardless (dev server + health responded). If `tsx` ever fails to launch here, approve the script (`npm install-scripts approve esbuild`) or run `npm rebuild`. |
| Windows: downloaded `mongod` exits immediately with a large exit code | Missing Microsoft VC++ redistributable class of failure (observed with an ephemeral test instance). Install the VC++ redistributable or use Atlas/a Docker MongoDB image instead. |
| Auth requests return `503 Authentication is temporarily unavailable…` | Database disconnected at server startup (degraded mode). Fix MongoDB connectivity; auth routes mount for real once the DB connects at boot. |

---

## 15. Security Notes

- Real secrets live only in git-ignored `server/.env` (Better Auth secret, MongoDB URI). `.env.example` files contain placeholders only; `NEXT_PUBLIC_*` client variables are public by definition and must never hold secrets.
- Passwords, credential hashing, and sessions are managed solely by Better Auth with its MongoDB adapter — the application stores no passwords and never writes Better Auth's internal collections directly.
- Authorisation is server-side on every protected request (session guard + role guard + application user model). Client-side hiding/redirects are UX only.
- Online payment success will never be accepted from frontend input in later phases — backend/provider verification is already the architectural rule (Phase 02), and the `payments` module slot is where it will live.
- Health/error responses expose no env values, credentials, or stack traces (verified). Logs must likewise never include secret values — connection errors are deliberately sanitized.
- Production hardening still ahead (later phases, Pending Confirmation): real domain origins/cookie settings, secret rotation procedure, TLS termination, rate limiting, and GitHub branch protection.

---

## 16. Pending Decisions

| # | Decision | Implications if deferred |
|---|---|---|
| PD-01 | MongoDB deployment topology (local single-node replica set vs. Atlas) and where the dev/prod databases live | Live connection/transaction/auth verification stays `NOT VERIFIED` until a reachable replica-set deployment exists; standalone MongoDB is insufficient for booking transactions. |
| PD-02 | Production domains and cookie/configuration details for the cross-origin Better Auth setup (`CLIENT_URL`, `BETTER_AUTH_URL`, SameSite/domain) | Dev (localhost) works by design; production auth must be re-validated when domains exist. |
| PD-03 | First privileged accounts: how the first Super Admin is provisioned (seed script vs. one-off CLI), plus email-verification and MFA policies | Auth UI/accounts steps cannot be completed safely until decided. |
| PD-04 | `DATABASE_NAME` strategy (single database vs. per-environment databases) and backup/retention | Naming only once PD-01 lands. |
| PD-05 | Request-validation library for module `*.validation.ts` files (Phase 03 structure Q-03) | Validation files keep their slots; schemas land with the first module that needs them. |
| PD-06 | Root workspace tooling (npm/pnpm workspaces) and root convenience scripts | Deferred by design — per-app commands work without it. |
| PD-07 | Phase 01/02 open business values: departure times, fare amounts/method, payment provider, lock duration, cancellation/refund policies, final 45-seat arrangement, return-route restrictions | Unchanged from Phase 02 PC-01…PC-12; folder/module slots exist, values do not. |
| PD-08 | Server TypeScript version note: the inherited skeleton pinned TS 7.x, which conflicts with `typescript-eslint` peer ranges; Phase 03 standardized on stable TS 5.9 for the server (and scaffold-default TS 5.9 for the client) | Revisit only when typescript-eslint supports newer TS. |

---

## 17. Phase 03 Completion Checklist

Verification was performed on this machine (Node `v24.19.0`, npm `12.2.0`, Windows) with the actual commands shown in the Phase 03 final report. Statuses use `PASS` / `FAIL` / `NOT VERIFIED` / `PENDING CONFIRMATION` honestly — nothing unverified is claimed as working.

| Step | Item | Status |
|---|---|---|
| 3.1 | Project structure designed & finalized (`docs/phase-03-project-structure.md`) | **PASS** (design; physically created incrementally per steps below, no empty feature files) |
| 3.2 | Git inspection, `.gitignore` improvement, workflow documentation | **PASS** (no commit/push/branch/history changes made) |
| 3.3 | Next.js client: App Router + TS + Tailwind v4 + ESLint + `@/*` alias + shadcn/ui prepared; starts; homepage renders "Shadhin Bus Ticket" | **PASS** — `npm run build`, `lint`, `typecheck` exit 0; dev server `GET / 200` verified |
| 3.4 | Express server in `server/` (migrated from `api/`): `app.ts`/`server.ts` split, config/db/middleware/modules slots, hot-reload dev runner | **PASS** — `lint`, `typecheck`, `build` exit 0; `npm run dev` and `node dist/server.js` both served requests |
| 3.5 | Environment configuration: per-app `.env.example` + local git-ignored env files, server-side validation | **PASS** for validation behavior (invalid values → clear startup error, exit 1, no secret values printed); example/local files in place and git-ignored |
| 3.6 | MongoDB connection infrastructure: centralized native-driver client, env-based config, graceful shutdown, transaction helper; replica-set requirement documented | **PASS** for code/config/degraded behavior; **NOT VERIFIED** for live connection and live transactions (no MongoDB available/runnable on this machine — Section 7) |
| 3.7 | Better Auth: server instance (MongoDB adapter, secret/baseURL/trustedOrigins from env), Express 5 handler mount before JSON parser, CORS credentials, client SDK, session-resolution service, role types/guards | **PASS** for configuration, typecheck, build, and unavailable-mode runtime response; **NOT VERIFIED** for DB-backed sign-in/session flows (requires reachable MongoDB — PD-01) |
| 3.8 | Development scripts for both apps (dev/build/start/lint/typecheck), run independently | **PASS** — every listed script executed successfully during verification |
| 3.9 | `GET /api/health` (healthy/degraded semantics, no secrets), JSON 404 for unknown API routes, central error handling | **PASS** for degraded health (503, exact verified body), 404, and malformed-JSON handling (**400** since the final review, Section 18 — covered by automated tests, 7/7 pass); healthy-200 body is implemented and shape-identical but **NOT VERIFIED live** (needs the missing MongoDB) |
| 3.10 | This setup documentation + root `README.md`; docs describe the actual implementation | **PASS** |

**Not started (by instruction):** booking/seat-inventory/payment business logic, auth/counter/admin UIs, database collections beyond Better Auth's library-owned ones, Phase 04. All Phase 03 changes are uncommitted pending owner review.

---

## 18. Phase 03 Final Review & Correction (19 December 2026)

A dedicated review pass over the implemented Phase 03 code. Corrections below are implemented and re-verified; infrastructure items that still cannot be exercised on this machine are listed honestly as unverified.

### 18.1 Corrections made

| # | Correction | Detail |
|---|---|---|
| C-01 | **Malformed JSON now returns HTTP 400** | `error-handler.ts` detects body-parser parse failures specifically (`SyntaxError` with `entity.parse.failed` type and/or parser `body` property) and returns `400 { success: false, message: "Request body contains malformed JSON.", data: null }`. The offending body is never echoed or logged. Unrelated internal errors still return generic 500 (unit-tested, including a plain `SyntaxError` without parser markers, which stays 500 — errors are not blanket-converted to 400). |
| C-02 | **Automated tests added (zero new dependencies)** | `server/tests/error-handling.test.mjs` on Node's built-in test runner; `npm test` builds then runs it. 7 tests: malformed-JSON 400 (unit + HTTP), generic-error 500 without detail leakage, plain-SyntaxError stays 500, `ApiError` pass-through, JSON 404, degraded health 503. **7/7 pass.** |
| C-03 | **`client/.env.example` was untrackable — fixed** | The create-next-app nested `client/.gitignore` (`.env*`) sits deeper than the root `.gitignore`, so its pattern won over the root `!.env.example` exception and the file could not be committed normally. Added `!.env.example` to `client/.gitignore`; verified `client/.env.example` is now trackable (shows as a new untracked file) while `client/.env.local` remains ignored. Include it in the next commit. |
| C-04 | **Example secret blanked** | `server/.env.example` previously contained a ready-to-use 32+ character placeholder string — a known value anyone could deploy with. `BETTER_AUTH_SECRET=` is now intentionally empty with generate-it-locally instructions; startup validation rejects empty/short values with a clear error. |
| C-05 | **Base-URL trailing-slash normalization** | `env.ts` strips trailing slashes from `CLIENT_URL`/`BETTER_AUTH_URL` (exact-origin matching for CORS and `trustedOrigins` would otherwise silently fail on `http://localhost:3000/`); `api-client.ts` and `auth-client.ts` do the same for `NEXT_PUBLIC_API_URL`. |

### 18.2 Environment security verification (Task 2)

Verified by exit-code checks (no secret values printed anywhere in this review):

- `server/.env` and `client/.env.local` are git-ignored and absent from the tracked file list; `git status` shows them only under `--ignored`.
- `server/.env.example`, `client/.env.example` (after C-03), and root `.env.example` are trackable and contain placeholders only (the server secret example is now empty, C-04; the MongoDB example is a credential-free localhost string plus a commented `<username>:<password>` shape).
- Scans of `server/src`, `client/src`, and `docs/` found no hard-coded secret assignments or credential-bearing connection strings.
- The local `server/.env` contains a development-only generated secret (present, ≥32 chars) and a localhost credential-free MongoDB URI. **That local secret is not for production** — any shared/deployment environment must generate its own (PD-02/Section 15).

### 18.3 MongoDB readiness (Task 3)

- **Required topology:** multi-document transactions require a **replica set** (single-node replica set for local dev is sufficient), a sharded cluster, or Atlas with transactions enabled. A standalone `mongod` rejects `startTransaction` — deployment choice remains PD-01.
- **How transactions run** (`src/db/transaction.ts`): `withTransaction(fn)` obtains a session from the shared client, calls `startTransaction()`, awaits `fn(session)`, then `commitTransaction()`; any error (including from `fn`) triggers `abortTransaction()` (best-effort) and rethrows; the session is always ended in `finally`. Phase 02 multi-seat operations must run all of their writes inside this helper.
- **Rollback behavior:** abort discards every write made with that session in the transaction, giving the all-or-nothing guarantee; callers receive the original error to map into their envelope. Transient commit errors are currently surfaced, not retried — retry policy belongs to the booking-implementation step.
- **Connection failure reporting:** `connectDatabase()` uses a 5s server-selection timeout, verifies with a ping, and on failure closes the candidate client and throws a sanitized `Failed to connect to MongoDB (<error name>)…` message (the URI — which may embed a password — is never included; the original error is attached as `cause` for server-side logs only). At bootstrap the server logs this and continues degraded; `/api/health` then reports `503` disconnected rather than claiming health.
- **Still requires a live replica-set test (NOT VERIFIED):** successful connect + ping; `200` healthy health body; transaction commit persistence and abort rollback against a real replica set; write-conflict/transient-error behavior under concurrency; Better Auth collection creation and session persistence; behavior when the database drops mid-operation. No live claim is made for any of these.

### 18.4 Authentication verification checklist (Task 4)

Review of `auth.config.ts`, `auth.routes.ts`, CORS in `app.ts`, `auth.service.ts`, `require-auth.ts`, `require-role.ts`, and `client/src/lib/auth-client.ts` against the official Better Auth Express/MongoDB guidance. No configuration defects remain open beyond the items marked pending:

| Item | Status | Evidence / next step |
|---|---|---|
| Server instance (MongoDB adapter, secret, baseURL, trustedOrigins) | **PASS (config)** | Type-checks/builds; values come only from validated server env (Section 6) |
| Express 5 handler mount | **PASS** | `/api/auth/*splat` via `toNodeHandler`, registered **before** `express.json()`; DB-down mode verified live (`503` JSON, route matched) |
| CORS + trusted origins | **PASS (config)** | Single `CLIENT_URL` origin with credentials; trailing-slash normalization added (C-05) |
| Client SDK configuration | **PASS (config)** | `createAuthClient` with normalized `NEXT_PUBLIC_API_URL`; type-checks. Sign-in UI/flow **NOT VERIFIED** (no DB, no UI by design) |
| Session verification approach | **PASS (code)** | `auth.api.getSession` + `fromNodeHeaders` service behind `requireAuth`; live session **NOT VERIFIED** (needs MongoDB) |
| Role guards | **PENDING (by design)** | `requireRole` is implemented but `req.userRole` is populated by the future users-module resolution — no protected routes exist yet to enforce against |
| Secret handling | **PASS** | Server-env only, ≥32 chars enforced, example blanked (C-04), real env files ignored (Section 18.2) |
| Production cookie/domain behavior | **PENDING CONFIRMATION (PD-02)** | Localhost dev (same-site ports) is sound; production SameSite/domain must be validated when domains exist |

### 18.5 Known limitations carried forward

- Healthy-path (`200`) health, real MongoDB connection, transactions, and DB-backed Better Auth flows remain **NOT VERIFIED** until a replica-set MongoDB is provisioned (PD-01) — degraded-mode behavior is the verified path on this machine.
- No protected routes exist yet, so `requireAuth`/`requireRole` enforcement is code-complete but not exercised end-to-end.
- Retry handling for transient transaction commit errors, production cookie/CORS domain validation, first-admin provisioning, and email-verification/MFA policy are all future-step decisions (Section 16), unchanged by this review.

**Final-review statement:** corrections C-01…C-05 are implemented, tested (7/7), type-checked, linted, rebuilt, and re-verified live (malformed JSON `400`, health `503` degraded, client type-check pass). No Phase 04 work was started, no booking/payment features were implemented, no dependencies were added, no files were deleted, and nothing was committed or pushed by this review.
