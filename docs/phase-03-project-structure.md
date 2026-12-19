# Shadhin Bus Ticket — Phase 03 Project Structure Design

## Step 3.1: Project Structure Design

| Field | Value |
|---|---|
| Project | Shadhin Bus Ticket |
| Phase | Phase 03 — Implementation foundation |
| Step | 3.1 — Project structure design (documentation only) |
| Date | 19 December 2026 |
| Business/architecture basis | `docs/phase-01-project-requirements.md` (PRD v1.0), `docs/phase-02-system-architecture-database-design.md` |
| Confirmed stack for this design | Frontend: Next.js + TypeScript. Backend: Express.js + TypeScript. Database: MongoDB. Authentication: Better Auth. UI: Tailwind CSS + shadcn/ui. Separate `client` and `server` applications in one repository. |

> **Scope of Step 3.1:** this document designs the structure only. No packages were installed, no application code was generated, no folders or files were created, moved, deleted, or overwritten in the repository during this step, and no booking, payment, authentication, or database functionality was started. The only file created by Step 3.1 is this document. Step 3.2 has not been started.

### Status legend used in this document

| Tag | Meaning |
|---|---|
| `[existing]` | Verified present in the repository at inspection time. |
| `[proposed]` | Designed here for a later implementation step. Does **not** exist yet. |
| `[existing → proposed]` | An existing file that a later step will move, rename, or extend. It is **not** moved by Step 3.1. |
| **Pending Confirmation** | A decision this document deliberately does not make (package manager, MongoDB driver, validation library, auth deployment topology, etc.). |

---

## 1. Project Structure Overview

The repository is organised as **one repository containing two independently runnable applications** plus documentation:

| Top-level folder | Application | Responsibility |
|---|---|---|
| `client/` `[proposed]` | Next.js + TypeScript frontend | Presentation only: passenger, counter, and admin interfaces. It renders UI, collects input, and calls the server API. It contains **no business rules** — no fare calculation, seat-availability decisions, payment verification, permission decisions, or database access. |
| `server/` `[proposed]` | Express.js + TypeScript backend | The single authoritative backend: REST API, authentication (Better Auth server side), RBAC, business services, MongoDB persistence, and all booking/payment/seat-inventory logic defined in Phase 01 and Phase 02. |
| `docs/` `[existing]` | Documentation | Phase 01 requirements, Phase 02 architecture, and Phase 03 step documents. |

Design principles:

1. **Two applications, one repository.** `client` and `server` each have their own `package.json`, dependencies, environment variables, and build/run commands, and can be run and deployed independently. No monorepo build tool is required for the initial structure (see Section 12).
2. **Backend is authoritative** (Phase 01 §10, Phase 02 §1.2). Every rule — segment validation, fare calculation, seat availability and overlap, locks/allocations, payment verification, counter assignment and pickup equality, RBAC — is enforced on the server. The client only displays server answers.
3. **Feature/modular organisation.** Frontend code is organised by feature (auth, trips, booking, counter, admin). Backend code is organised by module (auth, users, counters, buses, routes, trips, fares, bookings, payments, seat-inventories, audit), each with the same small internal pattern (routes → controller → service → repository).
4. **Beginner-simple.** Standard suffixes, one obvious place for each concern, no premature abstractions, no global state library, no shared package, and no microservices. The server is a **modular monolith**: one Express process whose modules are cleanly separated so a module can be extracted later only if a real need appears.
5. **Secrets stay on the server.** Database credentials, the Better Auth secret, and payment secrets exist only in `server` environment variables — never in `client` code or `NEXT_PUBLIC_*` variables.

---

## 2. Existing Project Structure (Discovered)

Verified by inspecting the working tree and `git ls-files` on 19 December 2026. Tracked/existing content, excluding the git-ignored `api/node_modules/` directory:

| Path | Status | Content found |
|---|---|---|
| `.gitignore` | `[existing]` | Single line: `node_modules` |
| `docs/phase-01-project-requirements.md` | `[existing]` (tracked) | Phase 01 PRD v1.0 |
| `docs/phase-02-system-architecture-database-design.md` | `[existing]` (present in working tree, untracked in git at inspection) | Phase 02 architecture + flowcharts |
| `api/package.json` | `[existing]` | Name `api`, `"type": "module"`. Dependencies: `express ^5.3.0`. Dev: `tsx`, `typescript ^7.0.2`, `@types/express`, `@types/node`. Scripts: `dev` (`tsx watch src/api/server.ts`), `build` (`tsc -p tsconfig.build.json`), `start` (`node dist/api/server.js`), `typecheck` (`tsc --noEmit`), `test` (placeholder error) |
| `api/package-lock.json` | `[existing]` | Lockfile for the above |
| `api/tsconfig.json` | `[existing]` | Strict TS, `target: esnext`, `module: nodenext`, `noEmit: true`, `verbatimModuleSyntax`, `erasableSyntaxOnly` |
| `api/src/api/server.ts` | `[existing]` | 9-line placeholder: creates an Express app, `GET /` returns `"Hello World!"`, listens directly on hard-coded port `5000`. No routes, config, database, or auth code. |
| `api/node_modules/` | `[existing]` (local only, git-ignored) | Installed dependencies for the skeleton above |

**Not present:** any `client/` or `server/` folder, any root `package.json`, any workspace/monorepo tooling, any `README.md`, any Next.js/Tailwind/shadcn/Better Auth/MongoDB code or configuration, any `.env` files, and — notably — the `tsconfig.build.json` file that the existing `build` script references. That is a pre-existing inconsistency in the skeleton (the `build` script would fail today); Step 3.1 records it and proposes the fix for a later step without changing anything now.

## 3. Differences Between Existing and Proposed Structure

These differences must be understood **before** any structural change. Step 3.1 makes no structural change; the "later step" column is the migration path for Step 3.2 onward, subject to approval of this design.

| # | Existing | Proposed | Difference / note |
|---|---|---|---|
| D-1 | Backend lives in `api/` with entry `api/src/api/server.ts` | Backend lives in `server/` with entry `server/src/server.ts` + app factory `server/src/app.ts` | Folder rename (`api` → `server`) and de-nesting of `src/api/`. Later step: move `api/package.json`, `api/tsconfig.json`, lockfile into `server/`, and split `server.ts` into bootstrap + app factory. Nothing in business/architecture terms changes. |
| D-2 | No frontend at all | New `client/` Next.js application | Entirely new application area `[proposed]`; created in a later step, not now. |
| D-3 | `src/api/server.ts` mixes app creation and `listen(5000)` with a hard-coded port | `app.ts` builds the Express app (middleware + routes); `server.ts` only loads config, connects the database, and listens on the configured port | Beginner-friendly separation that also makes the app testable later. Port/host come from env config, not literals. |
| D-4 | `build` script references missing `tsconfig.build.json` | `server/tsconfig.build.json` `[proposed]` alongside the existing `tsconfig.json` | Fixes the pre-existing broken `build` script in a later step. |
| D-5 | No database code, no MongoDB dependency | `server/src/db/` (client/connection + transaction helper) and per-module repositories | Proposed only. Driver choice (native MongoDB driver vs. Mongoose) is **Pending Confirmation** (Section 10). |
| D-6 | No authentication code | Better Auth instance and handler in `server/src/modules/auth/`; Better Auth client SDK in `client/src/lib/auth-client.ts` + `client/src/features/auth/` | Proposed only. No duplicate password/session system (Phase 02 §2.5). |
| D-7 | No Tailwind/shadcn configuration | `client/` styling via Tailwind CSS and shadcn/ui (`components/ui/`, shadcn config) | Proposed only; generated by the shadcn setup in a later step. |
| D-8 | `.gitignore` contains only `node_modules` | Later step will extend it for build/env outputs (`dist/`, `.next/`, `.env*` except examples, logs, coverage) | Recorded here; not edited by Step 3.1. |
| D-9 | No root `package.json`, workspace file, or `README.md` | Root stays tooling-light: `docs/`, optional root `README.md` `[proposed]` later. Each app keeps its own `package.json` | Deliberate: beginner-simple independent apps first. Whether to adopt npm/pnpm workspaces later is **Pending Confirmation** (Section 12). |
| D-10 | Phase 01 catalogue names the inventory collection `seat_inventory`; Phase 02 flowcharts say `seatInventories` | Backend folder is `modules/seat-inventories/`; collection name/shape remains **proposed, Pending Confirmation / technical review** | Naming only. The folder name does not decide the collection design (Phase 02 §2.4, PC-08). |
| D-11 | Phase 01 §10.4 left the frontend framework as a later-phase decision | This Phase 03 instruction confirms Next.js (client) + Express (server) as separate applications | Resolves the Phase 01 open point with **no business-rule conflict**. Older single-app Next.js drafts in repository history are superseded by this separate-applications decision. |

---

## 4. Complete Proposed Folder Tree

Legend: `[existing]` present now · `[proposed]` design only, created in a later step · `[existing → proposed]` existing file that moves/renames later. Files shown are the intended initial file set per app/module; implementation steps may add files following the same naming pattern (Section 11) without changing this structure.

```text
online-bus-ticket/                              (repository root)
├── .gitignore                                  [existing] (only "node_modules"; extend in a later step, D-8)
├── README.md                                   [proposed - later step]
├── docs/                                       [existing]
│   ├── phase-01-project-requirements.md        [existing]
│   ├── phase-02-system-architecture-database-design.md  [existing - untracked in git at inspection]
│   └── phase-03-project-structure.md           [existing - this document]
│
├── client/                                     [proposed - Next.js + TypeScript application]
│   ├── package.json                            [proposed]
│   ├── package-lock.json                       [proposed]
│   ├── tsconfig.json                           [proposed]
│   ├── next.config.ts                          [proposed]
│   ├── postcss.config.mjs                      [proposed - Tailwind CSS setup]
│   ├── components.json                         [proposed - shadcn/ui configuration]
│   ├── .env.example                            [proposed - NEXT_PUBLIC_API_URL only; no secrets]
│   ├── public/                                 [proposed - static assets]
│   └── src/
│       ├── app/                                [proposed - Next.js App Router; thin pages/layouts only]
│       │   ├── globals.css                     [proposed - Tailwind entry]
│       │   ├── layout.tsx                      [proposed - root layout]
│       │   ├── (public)/
│       │   │   ├── page.tsx                    [proposed - home / trip search, route "/" ]
│       │   │   └── trips/[tripId]/page.tsx     [proposed - trip details and seat selection entry]
│       │   ├── (auth)/
│       │   │   ├── login/page.tsx              [proposed]
│       │   │   └── register/page.tsx           [proposed - passenger registration]
│       │   ├── (passenger)/
│       │   │   └── my-bookings/
│       │   │       ├── page.tsx                [proposed - booking history]
│       │   │       └── [bookingId]/page.tsx    [proposed - booking / ticket view]
│       │   ├── counter/
│       │   │   ├── layout.tsx                  [proposed - UX guard only; server RBAC is authoritative]
│       │   │   ├── page.tsx                    [proposed - counter sale]
│       │   │   └── shift/page.tsx              [proposed - shift summary]
│       │   └── admin/
│       │       ├── layout.tsx                  [proposed - UX guard only; server RBAC is authoritative]
│       │       ├── page.tsx                    [proposed - admin dashboard]
│       │       ├── buses/page.tsx              [proposed]
│       │       ├── routes/page.tsx             [proposed]
│       │       ├── trips/page.tsx              [proposed]
│       │       ├── counters/page.tsx           [proposed]
│       │       ├── staff/page.tsx              [proposed]
│       │       ├── bookings/page.tsx           [proposed]
│       │       └── payments/page.tsx           [proposed]
│       ├── components/
│       │   ├── ui/                             [proposed - shadcn/ui primitives, generated in a later step]
│       │   └── layout/                         [proposed - header, footer, nav, area shells]
│       ├── features/                           [proposed - feature-based frontend architecture]
│       │   ├── auth/                           [proposed - login/register forms using Better Auth client]
│       │   ├── trips/                          [proposed - search form, trip list/card, segment picker]
│       │   ├── booking/                        [proposed - seat map, per-seat pickup/drop-off, passenger form, payment step, ticket view]
│       │   ├── counter/                        [proposed - counter sale flow, shift summary]
│       │   └── admin/                          [proposed - buses/layout, routes/stops, trips, counters, staff, records]
│       ├── lib/
│       │   ├── api-client.ts                   [proposed - single fetch wrapper for the server API]
│       │   ├── auth-client.ts                  [proposed - Better Auth client SDK instance]
│       │   └── utils.ts                        [proposed - small shared helpers, e.g. class-name join]
│       ├── hooks/                              [proposed - only hooks shared across features; feature hooks stay in their feature]
│       └── types/
│           └── api.types.ts                    [proposed - API request/response types mirrored from server contracts]
│
└── server/                                     [proposed - Express.js + TypeScript application; evolves from existing api/]
    ├── package.json                            [existing → proposed] (from api/package.json)
    ├── package-lock.json                       [existing → proposed] (from api/package-lock.json)
    ├── tsconfig.json                           [existing → proposed] (from api/tsconfig.json)
    ├── tsconfig.build.json                     [proposed - fixes missing file referenced by existing build script, D-4]
    ├── .env.example                            [proposed - variable names only; no secret values]
    └── src/
        ├── server.ts                           [existing → proposed] (bootstrap only: config + db connect + listen; evolves from api/src/api/server.ts)
        ├── app.ts                              [proposed - Express app factory: middleware and module routers, no listen()]
        ├── config/
        │   └── env.ts                          [proposed - validated environment configuration, single source for secrets/ports]
        ├── db/
        │   ├── mongo.ts                        [proposed - MongoDB client/connection lifecycle]
        │   └── transaction.ts                  [proposed - transaction helper used by multi-seat booking flows]
        ├── middleware/
        │   ├── require-auth.ts                 [proposed - Better Auth session guard]
        │   ├── require-role.ts                 [proposed - RBAC guard, e.g. Counter Staff / Admin / Super Admin]
        │   ├── error-handler.ts                [proposed - central error response mapping]
        │   └── not-found.ts                    [proposed - unmatched API route response]
        ├── lib/
        │   ├── api-error.ts                    [proposed - typed API error used by services/controllers]
        │   └── logger.ts                       [proposed - structured server logging]
        └── modules/                            [proposed - modular backend; one folder per module]
            ├── auth/
            │   ├── auth.config.ts              [proposed - Better Auth server instance]
            │   ├── auth.routes.ts              [proposed - mounts Better Auth handler, e.g. /api/auth/*]
            │   ├── auth.service.ts             [proposed - session/current-actor resolution for guards and controllers]
            │   └── auth.types.ts               [proposed]
            ├── users/
            │   ├── users.routes.ts             [proposed]
            │   ├── users.controller.ts         [proposed]
            │   ├── users.service.ts            [proposed - passenger/staff profiles and roles]
            │   ├── users.validation.ts         [proposed]
            │   ├── users.repository.ts         [proposed]
            │   └── users.types.ts              [proposed]
            ├── counters/
            │   ├── counters.routes.ts          [proposed]
            │   ├── counters.controller.ts      [proposed]
            │   ├── counters.service.ts         [proposed - counters, staff assignments, shift context]
            │   ├── shifts.service.ts           [proposed - shift open/close and summary within counters module]
            │   ├── counters.validation.ts      [proposed]
            │   ├── counters.repository.ts      [proposed]
            │   └── counters.types.ts           [proposed]
            ├── buses/
            │   ├── buses.routes.ts             [proposed]
            │   ├── buses.controller.ts         [proposed]
            │   ├── buses.service.ts            [proposed - buses and 45-seat layouts]
            │   ├── seat-layouts.service.ts     [proposed - versioned standard layouts]
            │   ├── buses.validation.ts         [proposed]
            │   ├── buses.repository.ts         [proposed]
            │   └── buses.types.ts              [proposed]
            ├── routes/
            │   ├── routes.routes.ts            [proposed]
            │   ├── routes.controller.ts        [proposed]
            │   ├── routes.service.ts           [proposed - direction routes and ordered stops]
            │   ├── stops.service.ts            [proposed - stop master data]
            │   ├── routes.validation.ts        [proposed]
            │   ├── routes.repository.ts        [proposed]
            │   └── routes.types.ts             [proposed]
            ├── trips/
            │   ├── trips.routes.ts             [proposed]
            │   ├── trips.controller.ts         [proposed]
            │   ├── trips.service.ts            [proposed - dated dynamic trip records, statuses]
            │   ├── trips.validation.ts         [proposed]
            │   ├── trips.repository.ts         [proposed]
            │   └── trips.types.ts              [proposed]
            ├── fares/
            │   ├── fares.routes.ts             [proposed]
            │   ├── fares.controller.ts         [proposed]
            │   ├── fares.service.ts            [proposed - fare versions/entries/quotes and backend fare calculation]
            │   ├── fares.validation.ts         [proposed]
            │   ├── fares.repository.ts         [proposed]
            │   └── fares.types.ts              [proposed]
            ├── seat-inventories/
            │   ├── seat-inventories.routes.ts  [proposed - availability query endpoints]
            │   ├── seat-inventories.controller.ts  [proposed]
            │   ├── seat-inventories.service.ts [proposed - segment availability, overlap check, locks, allocations]
            │   ├── seat-inventories.validation.ts  [proposed]
            │   ├── seat-inventories.repository.ts  [proposed - seatInventories persistence; design Pending Confirmation]
            │   └── seat-inventories.types.ts   [proposed]
            ├── bookings/
            │   ├── bookings.routes.ts          [proposed]
            │   ├── bookings.controller.ts      [proposed]
            │   ├── bookings.service.ts         [proposed - pending/confirmed booking lifecycle, passenger and counter orchestration]
            │   ├── tickets.service.ts          [proposed - ticket generation and retrieval after confirmation]
            │   ├── bookings.validation.ts      [proposed]
            │   ├── bookings.repository.ts      [proposed]
            │   └── bookings.types.ts           [proposed]
            ├── payments/
            │   ├── payments.routes.ts          [proposed]
            │   ├── payments.controller.ts      [proposed]
            │   ├── payments.service.ts         [proposed - online payment initiation/verification, counter cash recording, refunds, idempotency]
            │   ├── payment-events.service.ts   [proposed - verified, de-duplicated provider events]
            │   ├── payments.validation.ts      [proposed]
            │   ├── payments.repository.ts      [proposed]
            │   ├── payments.types.ts           [proposed]
            │   └── providers/                  [proposed - payment provider adapter interface + implementation; provider Pending Confirmation]
            └── audit/
                ├── audit.routes.ts             [proposed - admin-only audit listing]
                ├── audit.controller.ts         [proposed]
                ├── audit.service.ts            [proposed - append-only audit writer used by other modules]
                ├── audit.repository.ts         [proposed]
                └── audit.types.ts              [proposed]
```

Notes on the tree:

- `api/` does not appear in the proposed tree because it is renamed to `server/` (D-1). Until the later migration step runs, `api/` remains exactly as found; Step 3.1 changes nothing.
- No `shared/` or `packages/` folder is proposed initially (Sections 7 and 12). Cross-app types are mirrored deliberately to avoid coupling and build tooling.
- No global client state-store folder, no notification/reporting/charting modules, and no test folders are shown initially; where they will belong when needed is explained in Sections 6 and 12.
- Every `[proposed]` entry is a design slot for a later step. Creating them (even empty) is not part of Step 3.1.

---

## 5. Explanation of Important Folders

### 5.1 Repository root

- `docs/` — all phase documents. New phase/step documents are added here; existing ones are never overwritten silently.
- `.gitignore` — currently only `node_modules`. A later step extends it (D-8) so secrets (`.env`), build output (`dist/`, `.next/`), logs, and coverage are never committed, while `.env.example` templates stay tracked.
- `README.md` `[proposed]` — later step: how to run `client` and `server`, required env vars, and links to `docs/`.

### 5.2 Client important folders

- `client/src/app/` — **routing only.** Next.js App Router pages/layouts that compose feature components. Route groups `(public)`, `(auth)`, `(passenger)` organise pages without changing URLs; `counter/` and `admin/` are role areas. Layout guards in `counter/` and `admin/` are user-experience conveniences only — the server re-checks the role on every API request (Phase 02 §2.5), so a hidden page never grants access.
- `client/src/features/` — the feature-based architecture (Section 6). Each feature owns its components, forms, and feature-local hooks/types for one user capability.
- `client/src/components/ui/` — shadcn/ui primitives (button, input, dialog, table, etc.), generated by the shadcn CLI in the implementation step. Feature code composes these; primitives contain no booking/business logic.
- `client/src/components/layout/` — app shells: headers, navigation, sidebars, footers, per-area layouts' shared chrome.
- `client/src/lib/` — cross-cutting client utilities with exactly one job each: `api-client.ts` (all HTTP calls to the server), `auth-client.ts` (Better Auth client), `utils.ts` (tiny shared helpers).
- `client/src/hooks/` — only hooks genuinely shared across features. A hook used by one feature lives inside that feature.
- `client/src/types/` — API contract types mirrored from the server (Section 8). Feature-local view types stay in their feature.

### 5.3 Server important folders

- `server/src/server.ts` vs `server/src/app.ts` — `app.ts` builds and exports the Express application (CORS, JSON parsing, auth handler mount, module routers under the API prefix, 404 and error handlers) **without** listening, so it can be imported in tests later. `server.ts` is the only bootstrap: load/validate config, connect MongoDB, then `listen` on the configured port. This replaces the current single file that does both with a hard-coded port (D-3).
- `server/src/config/` — `env.ts` reads and validates all environment variables once at startup (port, MongoDB connection string, Better Auth secret/base URL, CORS origin, public API URLs). Nothing else in the server reads `process.env` directly, and no secret defaults are hard-coded.
- `server/src/db/` — MongoDB connection lifecycle (`mongo.ts`) and the transaction helper (`transaction.ts`) used by multi-seat locking/confirmation. Only repositories and the transaction helper touch the database handle; services never open connections.
- `server/src/middleware/` — request pipeline pieces shared by modules: session guard, role guard (RBAC), 404 handler, and central error handler that maps typed `ApiError`s to the standard JSON error shape the client expects.
- `server/src/lib/` — tiny shared server utilities (`api-error.ts` typed error, `logger.ts`). Business logic never lives here.
- `server/src/modules/` — the modular backend (Section 7). One folder per module, standard internal files, module-to-module calls only through exported services (never by importing another module's repository).

---

## 6. Frontend Architecture Explanation

**Style: feature-based organisation inside a Next.js App Router application.**

- **Pages are thin.** A file under `src/app/` decides the URL, reads route/search params, applies the area layout, and renders feature components. It contains no fetch logic beyond calling the feature/API-client layer and no business rules.
- **Features own the work.** `features/trips/` owns search form, filters, trip cards, and the segment picker. `features/booking/` owns the seat map, per-seat pickup/drop-off selection, passenger details form, payment step UI, and ticket view. `features/counter/` owns the staff sale flow and shift summary. `features/admin/` owns the management screens (buses/layouts, routes/stops, trips, counters, staff, booking/payment record tables). `features/auth/` owns login/register forms built on the Better Auth client.
- **Server state comes from the API.** Components fetch through `lib/api-client.ts` (Section 8). Displayed fares, seat availability, and booking states are always server answers — the client never computes a fare, never decides a seat is free, and never treats a payment redirect as proof of payment.
- **Shared UI stays dumb.** `components/ui/` (shadcn/ui primitives) and `components/layout/` contain presentational/accessible building blocks only. Accessibility requirement from Phase 01 (keyboard-operable seat selection, status not by colour alone) is met in feature components using these primitives.
- **No global store initially.** No Redux/Zustand-style store folder is proposed. Local component state, URL/search params, and server-fetched data cover the initial features. If a later feature proves it needs shared client state well beyond prop/local state, that decision — library, folder, and scope — will be made and documented in that step, not assumed now.
- **Role areas.** `(public)` pages are viewable per the guest policy (**Pending Confirmation**, Phase 01/02 PC-09). `(passenger)` booking history, `counter/`, and `admin/` assume a valid server session and role; their layouts may redirect unauthenticated visitors for UX, but every API call behind them is still authorised on the server (Section 9).
- **Tests (future placement).** When tests are introduced in a later step, component/feature tests will sit beside their feature code using the framework's conventional suffix (for example `*.test.tsx`), not in a parallel tree.

---

## 7. Backend Architecture Explanation

**Style: modular monolith — one Express process, modules organised by capability, layered inside each module.**

Every module in `server/src/modules/` follows the same beginner-visible pattern:

| File suffix | Responsibility |
|---|---|
| `*.routes.ts` | Declares endpoints: HTTP method, path, guard middleware (auth/role), controller binding. No business logic. |
| `*.controller.ts` | Translates HTTP ↔ service calls: reads validated input and the authenticated actor, calls one service method, sends the standard JSON response. No business rules, no database access. |
| `*.service.ts` | Owns the business rules for the module (for example segment validation lives with bookings/seat-inventories, fare calculation with fares, payment verification with payments). Calls only its own repository plus other modules' exported services. |
| `*.validation.ts` | Request-body/query/param schemas and parsing. The schema library choice is **Pending Confirmation**; the folder/file slot is fixed by this design. |
| `*.repository.ts` | The only file in the module that reads/writes MongoDB collections. Hides the driver choice (Section 10) behind plain functions. |
| `*.types.ts` | Module DTOs and domain types shared within the module and exported for other modules' services. |

Standard request path: **route (guards) → validation → controller → service → repository → MongoDB**, with the central error handler mapping failures to the shared error shape. Cross-module calls go service-to-service (for example, `bookings.service` asks `seat-inventories.service` to lock, `fares.service` to quote, and `payments.service` to verify — it never imports their repositories). This keeps the Phase 02 invariants enforceable in one place each: overlap/atomicity in seat-inventories, fare snapshots in fares, payment verification and idempotency in payments.

Module responsibilities (future modules from Phase 01/02, plus two supporting modules explained below):

| Module | Owns |
|---|---|
| `auth` | Better Auth server instance and handler mount, session/current-actor resolution used by guards. No password/session logic of its own (Phase 02 §2.5). |
| `users` | Passenger/staff profiles and application roles (the RBAC data behind the guards). Better Auth identities link by user id; this module is authoritative for "what may this user do". |
| `counters` | Counters, staff-to-counter assignments, and counter shifts (including the shift summary the counter flows record against). |
| `buses` | Bus records and versioned standard seat layouts (45-seat concept; final arrangement Pending Confirmation). |
| `routes` | Direction-specific routes, ordered stops, stop master data/aliases. |
| `trips` | Dated, dynamic trip records (route direction, bus/layout, departure, status). The four initial daily trips are initial records; nothing counts trips per direction in code. |
| `fares` | Supporting module (Phase 01 fare collections): fare versions/entries per valid pair and backend-quoted fare snapshots. Included as its own small module so booking/payment code never computes fares ad hoc. |
| `seat-inventories` | Segment availability, half-open interval overlap checks, temporary seat locks, confirmed allocations, and the transaction boundaries around them. `seatInventories` design remains **proposed, Pending Confirmation / technical review** (Phase 02 PC-08) — this folder fixes ownership, not the schema. |
| `bookings` | Booking lifecycle orchestration for both channels (validate → quote via fares → lock via seat-inventories → payment via payments → confirm), per-seat pickup/drop-off records, booking history, and ticket generation/retrieval (`tickets.service`). |
| `payments` | Online payment initiation and **backend verification with the provider**, provider-event de-duplication/idempotency, counter cash-payment recording, refund records, and the provider adapter slot (`providers/`, provider Pending Confirmation). |
| `audit` | Supporting cross-cutting module: the append-only audit writer other services call, plus the admin-only audit listing endpoint. |

Deliberately **not** separate modules initially: notifications, reports/dashboards, and a standalone `admin` module. Admin record/status endpoints live in the owning modules (bookings, payments, trips, …) behind admin guards; reports/notifications get their own modules only when a later step approves that functionality (Section 12).

---

## 8. How Client and Server Communicate

- **Protocol:** HTTP JSON REST from the Next.js client to the Express server. Module routers are mounted under one API prefix (`/api/v1/...` is the proposed convention for application endpoints); the Better Auth handler is mounted at its required auth path (Section 9). Exact endpoint paths are decided module-by-module in later implementation steps, following the naming conventions in Section 11.
- **Single client entry point:** all application calls go through `client/src/lib/api-client.ts`, which owns the base URL (from `NEXT_PUBLIC_API_URL`), credential/cookie sending for authenticated requests, timeout handling if adopted later, and conversion of the server's standard success/error JSON shapes into typed results/errors. Feature code never calls `fetch` ad hoc.
- **Server is authoritative for every answer that matters:** trip/segment fare quotes, per-segment seat availability, lock creation, booking state, payment state, ticket issuance, counter assignment/pickup validity, and permissions. The client may optimistically render a seat map, but the server re-validates at lock and at confirmation; a stale map is rejected, never honoured (Phase 01 §8).
- **Payments:** the browser interacts with the payment provider only as far as the chosen provider's flow requires; the authoritative outcome is always the server's direct verification and/or the provider's server-to-server event handled in `modules/payments` (with idempotency/de-duplication). A frontend success message alone never confirms anything (Phase 02 §2.2).
- **Shared types without coupling:** server modules export their DTO types; the client mirrors the consumed subset in `client/src/types/api.types.ts` (and feature-local types beside features). There is initially **no shared package** linking the apps — duplication of a few plain TypeScript types is the deliberate beginner-friendly trade-off, and the JSON contract is the real shared boundary (Section 12 describes when extraction would be reconsidered).
- **Configuration:** the client sees only public configuration (`NEXT_PUBLIC_API_URL`); the server sees all secrets (Section 10). `.env.example` files in each app document variable *names* only.
- **Topology question (Pending Confirmation):** whether the browser calls the Express server cross-origin directly (CORS + credentialed cookies configured server-side) or through a same-origin Next.js proxy/rewrite. The folder design supports either (`api-client.ts` base URL + server `config/env.ts` CORS setting); the choice, and cookie settings that go with it, must be confirmed in the auth implementation step before login is built.

---

## 9. Where Authentication Integration Will Belong

Better Auth is used as designed in Phase 02 §2.5 — it owns authentication; the application owns authorisation. No duplicate password or session system is created anywhere.

| Piece | Location | Responsibility |
|---|---|---|
| Better Auth **server instance** | `server/src/modules/auth/auth.config.ts` | Creates the Better Auth instance (MongoDB adapter/connection supplied from `server/src/db/`, secret and base URL from `server/src/config/env.ts`), mounted by `auth.routes.ts` at the auth handler path. Auth-owned collections (`user`, `session`, `account`, `verification`) are library-managed in the same MongoDB deployment; application code never writes them directly (Phase 01 §11.1). |
| Session/current-actor resolution | `server/src/modules/auth/auth.service.ts` | Validates the session via Better Auth and resolves the application actor (profile + role from `modules/users`, counter assignment from `modules/counters` where relevant) for guards and controllers. |
| Guards (authorisation enforcement) | `server/src/middleware/require-auth.ts`, `require-role.ts` | `require-auth` rejects unauthenticated requests; `require-role` enforces per-route RBAC (Passenger / Counter Staff / Admin / Super Admin, preserving other Phase 01 back-office roles). Route files declare guards; services never trust client-supplied role/counter/shift values. |
| Better Auth **client** | `client/src/lib/auth-client.ts` | The Better Auth client SDK instance pointing at the server auth endpoints; the only auth-network code in the client. |
| Login/registration UI | `client/src/features/auth/` used by `client/src/app/(auth)/` pages | Sign-in and passenger registration forms via the client SDK. Counter Staff/Admin/Super Admin accounts are provisioned through Admin management (`features/admin` + `modules/users`/`counters`), not self-registration. |
| Route-area UX guards | `client/src/app/counter/layout.tsx`, `admin/layout.tsx`, `(passenger)` pages | Redirect unauthenticated/wrong-role visitors for convenience only. They are **not** security boundaries — every API call is re-authorised on the server. |

Sequence per protected request: client session cookie → server validates session through Better Auth → server loads application profile/roles → role guard decides → controller/service runs. Expired/invalid sessions return unauthenticated errors via the central error handler; wrong-role requests return forbidden errors; both are auditable (Phase 02 §2.5).

---

## 10. Where MongoDB Configuration and Database Modules Will Belong

- **Connection lifecycle:** `server/src/db/mongo.ts` — creates the MongoDB client from the validated connection string in `config/env.ts`, connects once at bootstrap (`server.ts`), and exposes the database handle and a clean shutdown path. No other file creates connections.
- **Transactions:** `server/src/db/transaction.ts` — a small helper wrapping multi-document transactions, used first by `seat-inventories` (lock creation, confirmation) and `bookings` (pending-booking + locks, confirmation + allocations). This is where the Phase 02 all-or-nothing multi-seat guarantee is implemented (Phase 02 §2.4). The deployment must provide a transaction-capable MongoDB topology (for example a replica set); exact topology/tier is **Pending Confirmation** for the database step.
- **Per-module persistence:** each module's `*.repository.ts` is the only place that touches its collections (Phase 01 §11 catalogue, with the `seatInventories` naming/design caveat of D-10). Services depend on repository functions, so swapping persistence details never ripples into routes/controllers.
- **Driver choice — Pending Confirmation:** native MongoDB driver behind repositories, or Mongoose models kept inside/behind repositories, is **not** decided by this step. The structure above works for either; the database implementation step must choose one, record it, and — only if Mongoose is chosen — add `*.model.ts` files inside the relevant modules in that step's documentation before writing them.
- **Better Auth collections** live in the same deployment but are library-owned (Section 9); the `db/` folder only supplies the connection/adapter input.
- **Indexes, validators, and the `seatInventories` document design** are intentionally absent from this structure design: they belong to the database-design/technical-review step (Phase 02 PC-08), and no unique-index claim about interval overlap is made anywhere in this structure.

---

## 11. Naming Conventions

| Thing | Convention | Examples |
|---|---|---|
| Folders (server, features) | kebab-case, plural for module/feature collections | `seat-inventories/`, `features/booking/` |
| Server files | kebab-case with role suffix | `trips.routes.ts`, `trips.controller.ts`, `trips.service.ts`, `trips.validation.ts`, `trips.repository.ts`, `trips.types.ts` |
| React component files | PascalCase file names matching the exported component | `SeatMap.tsx`, `TripCard.tsx` (inside feature folders) |
| Next.js routing files | Framework-reserved names only | `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx` |
| Hooks | `useX` file/function names; feature-local unless shared | `useTripSearch.ts` in the trips feature; shared ones in `src/hooks/` |
| Client lib files | kebab-case, one responsibility each | `api-client.ts`, `auth-client.ts`, `utils.ts` |
| Variables/functions | camelCase; types/interfaces PascalCase; constants UPPER_SNAKE_CASE only for true constants | `getAvailableSeats`, `TripStatus`, `MAX_SEATS_PER_BOOKING` (value Pending Confirmation — name shown as an example only) |
| API paths | Plural kebab-case nouns under the version prefix; auth handler at Better Auth's path | `/api/v1/trips`, `/api/v1/bookings`, `/api/auth/*` (exact endpoints decided per module step) |
| MongoDB collections | As catalogued in Phase 01 §11; inventory collection name Pending Confirmation | `bookings`, `payments`, `trips`; `seatInventories` (proposed) |
| Environment variables | UPPER_SNAKE_CASE; `NEXT_PUBLIC_` prefix only for values safe to expose to the browser | Server: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `PORT`; Client: `NEXT_PUBLIC_API_URL` |
| Environment files | `.env.example` committed (names/placeholders only); real `.env` files git-ignored | `client/.env.example`, `server/.env.example` |

---

## 12. How the Architecture Can Grow in Future Phases

- **Adding a capability = adding a module pair.** Create `server/src/modules/<name>/` with the standard six files (Section 7) and `client/src/features/<name>/` for its UI, mount the router in `app.ts`, and mirror only the DTO types the client consumes. Existing modules are untouched except for service-to-service calls where a workflow truly spans modules (booking already spans fares, seat-inventories, payments, and audit by design).
- **Pre-planned future modules** slot in without restructuring: `notifications` (Phase 01 collection exists; channel/tooling Pending Confirmation), `reports` (admin reporting over existing module data), and shift/reconciliation expansion inside `counters`. A separate `admin` module is added only if cross-module admin aggregates outgrow per-module admin endpoints.
- **Payments growth is contained:** provider-specific code stays behind the `payments/providers/` adapter slot, so changing or adding a provider (Pending Confirmation) never touches booking or counter code.
- **Seat-inventory growth is gated:** the `seat-inventories` folder fixes ownership now, but its collection/index/transaction design must pass the Phase 02 technical review (PC-08) before booking implementation builds on it. The folder pattern will not need to move when that review lands.
- **Shared types extraction (later, only if justified):** if mirrored DTO types become a real maintenance burden *and* a workspace tool is adopted, the mirrored types can graduate into a `shared/` types package. Until both conditions are true, duplication of plain types is preferred — it keeps each app runnable with a plain `npm install` and no build-order coupling.
- **Monorepo tooling (later, only if justified):** the initial structure needs no workspace tool. If root-level commands across both apps become necessary, evaluate npm/pnpm workspaces then, as its own documented step. Package manager choice is **Pending Confirmation** (the existing `api/` skeleton was installed with npm — `package-lock.json` — which is the default assumption, not a mandate).
- **Splitting services is explicitly deferred.** The modular monolith is the target shape for the MVP phases; modules are the seams. Extracting a service is a future architecture decision requiring its own review (distributed transactions across inventory/booking/payment would endanger the Phase 02 invariants).
- **Testing growth:** server tests can import the `app.ts` factory without listening; client tests sit beside features. Test tooling and placement details are decided in the step that introduces tests, within the folders above.

---

## 13. Architectural Decisions, Conflicts, and Open Questions

### 13.1 Decisions recorded by Step 3.1

1. Separate `client/` (Next.js) and `server/` (Express) applications in one repository, each with its own `package.json`; no workspace tool initially.
2. Frontend: feature-based organisation; thin App Router pages; shadcn/ui primitives in `components/ui/`; single `api-client.ts` and Better Auth client in `lib/`; no global state store initially.
3. Backend: modular monolith; per-module routes → controller → service → validation/repository/types; `app.ts` (build) strictly separated from `server.ts` (bootstrap/listen); shared `config/`, `db/`, `middleware/`, `lib/` at `src/` level.
4. Supporting modules `fares` and `audit` exist alongside the nine listed future modules; tickets live in `bookings`, shifts in `counters`, payment-provider code behind the `payments/providers/` slot.
5. Better Auth server instance/handlers in `modules/auth`, guards in `middleware/`, client SDK in `client/src/lib/auth-client.ts`; application RBAC data in `modules/users` (+ assignments in `modules/counters`).
6. MongoDB connection and transaction helper centralised in `server/src/db/`; collections accessed only through module repositories.
7. No shared types package initially — mirrored DTO types per app, JSON contract as the boundary.

### 13.2 Conflicts with Phase 01 or Phase 02

- **Business/architecture rules: no conflicts.** Route directions/stops, initial four daily trips as dynamic records (not hard-coded), 45-seat concept, segment booking, pooled inventory, hold→pay→confirm, backend payment verification, counter assigned-pickup equality, RBAC, Better Auth, and MongoDB transactions are all preserved exactly as Phase 01/02 define them.
- **Resolved open point (not a conflict):** Phase 01 §10.4 left the frontend framework undecided and called a fuller Next.js design merely proposed. The Phase 03 instruction now confirms Next.js + Express as separate applications; this structure implements that decision. Earlier single-application Next.js drafts in repository history are superseded accordingly — the client here is presentation-only and calls the Express server, which is also what Phase 02's backend-authoritative invariants require.
- **Naming clarification:** Phase 01's `seat_inventory` vs Phase 02's `seatInventories` — the folder is `seat-inventories/` either way; the collection design remains Pending Confirmation (D-10). No rule changes.
- **Pre-existing skeleton defects flagged, not fixed:** missing `tsconfig.build.json` (D-4) and hard-coded port/mixed bootstrap (D-3). Both are addressed by the proposed structure in later steps.

### 13.3 Unresolved questions (Pending Confirmation)

| # | Question | Blocks |
|---|---|---|
| Q-01 | Package manager and whether/when to adopt workspace tooling (npm is the skeleton's current assumption) | Root tooling and lockfile strategy in the scaffold step |
| Q-02 | MongoDB access approach: native driver repositories vs. Mongoose models (and the transaction-capable deployment topology) | `db/` and every `*.repository.ts` implementation |
| Q-03 | Validation library for `*.validation.ts` files | All module validation files |
| Q-04 | Auth topology: cross-origin API calls with CORS/credentialed cookies vs. same-origin Next.js proxy/rewrite; cookie/session settings; any MFA requirement for privileged roles | `auth-client.ts` base URL, server CORS/session config |
| Q-05 | `seatInventories` document shape, indexes, and transaction strategy (Phase 02 PC-08 technical review) | Lock/allocation persistence in `seat-inventories` |
| Q-06 | Guest browsing/checkout policy; required passenger fields; max seats per booking (Phase 01/02 open items) | `(public)`/`(auth)` page behaviour and booking feature |
| Q-07 | Payment provider (adapter slot designed; selection, amounts, and fare method all still Pending Confirmation per Phase 02) | `payments/providers/` implementation |
| Q-08 | Departure times, final 45-seat arrangement, cancellation/refund and lock-duration policies (unchanged from Phase 01/02) | Trip/layout feature data and booking-flow policy branches — folder slots exist, values do not |

---

**Step 3.1 completion statement:** this document is the sole output of the step. The existing `api/` skeleton, configuration, and documentation were inspected and left untouched; no proposed folder or file above was created; no packages were installed; no booking, payment, authentication, or database functionality was implemented. Step 3.2 has not been started.

---

## 14. Implementation Addendum (added during the Phase 03 setup execution, 19 December 2026)

The structure above was implemented as the executable Phase 03 setup, with these recorded deviations and resolutions:

- **`api/` migrated to `server/`** per D-1: skeleton files were copied into `server/`, restructured (`app.ts`/`server.ts`, `config/`, `db/`, `middleware/`, `lib/`, `modules/auth/`), verified (typecheck, lint, build, dev and production runs, health/404/error probes), and only then was the old `api/` folder removed. Reversible from git history until committed.
- **`client/` scaffolded** with `create-next-app` (Next.js 16.5.3, React 19.3.1, Tailwind CSS v4, src-dir, `@/*` alias), then `shadcn init` (style `base-nova`, `Button` component, `cn` util). Scaffold boilerplate created *by that scaffold in this step* (default SVGs, client README) was removed; `client/AGENTS.md` was kept (the installed Next.js re-creates it during `next dev`), as was the scaffold's nested `client/.gitignore` and `next-env.d.ts`.
- **Future folders are created when their step arrives, not emptied now:** `client/src/features/*`, `components/layout/`, `components/shared/`, `hooks/`, `types/`, and server `modules/*` other than `auth/` exist as design slots in Sections 4–7. This keeps "no unnecessary empty files" true while preserving the target structure. The health endpoint lives in `app.ts` for Phase 03 (no dedicated health module).
- **D-4 fixed:** `server/tsconfig.build.json` was created; the inherited `build` script now works.
- **Q-02 partially resolved:** MongoDB access uses the **native driver** behind per-module repositories (decision rationale in `docs/phase-03-setup-documentation.md` §7); deployment topology remains Pending Confirmation (PD-01).
- **Q-04 resolved for development:** direct cross-origin credentialed CORS (single `CLIENT_URL` origin, Better Auth `trustedOrigins`) chosen over a Next.js proxy — comparison and production caveats in setup documentation §8.
- **Server TypeScript standardized to stable 5.9.x** (`@types/node` aligned to Node 24): the skeleton's TypeScript 7.x conflicts with `typescript-eslint` peer ranges (`>=4.8.4 <6.1.0`) and broke installation; 5.9 supports every tsconfig feature the skeleton used.
- **`.gitignore` (D-8) implemented** in Step 3.2 with per-app `.env.example` templates kept trackable (root `.env.example` is a pointer file only — each app loads its own env file).

See `docs/phase-03-setup-documentation.md` for the as-built structure, commands, and verification results.
