# Shadhin Bus Ticket

Bus ticket booking and management system for buying tickets **online** and at **physical counters**. Passengers book journeys on two directional routes (Mirpur-12 ↔ Vagga (Bhanga)) with segment-based seat booking: a seat can be resold for non-overlapping journey segments on the same trip, while overlapping segments are prevented by the backend.

> **Current status — Phase 03 complete (development environment setup).** The Next.js client and Express server are scaffolded and verified to start, type-check, lint, and build. Booking, payment, authentication UI, counter, and admin features are *not* built yet — they arrive in later phases. See `docs/`.

## Tech stack

- **Frontend:** Next.js (App Router) + TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend:** Node.js + Express + TypeScript (modular monolith)
- **Database:** MongoDB (native driver; transactions require a replica set)
- **Authentication:** Better Auth (server instance + client SDK; app roles enforced server-side)

## Quick start

Prerequisites: Node.js 20.9+ and npm. A reachable MongoDB is needed for live database/auth features — without one the server starts in degraded mode and `/api/health` reports the database as disconnected.

```bash
# 1. Install dependencies (per application)
cd server && npm install && cd ..
cd client && npm install && cd ..

# 2. Environment files (placeholders are documented templates)
#    server/.env.example  -> server/.env       (copy, then fill real local values)
#    client/.env.example  -> client/.env.local

# 3. Start the backend (terminal 1) — http://localhost:5000
cd server && npm run dev

# 4. Start the frontend (terminal 2) — http://localhost:3000
cd client && npm run dev
```

Health check: `GET http://localhost:5000/api/health`

## Project layout

```text
client/   Next.js frontend (presentation only; the backend is authoritative)
server/   Express backend (REST API, Better Auth, MongoDB)
docs/     Phase documents: requirements, architecture, structure, git workflow, setup
```

## Documentation

- `docs/phase-01-project-requirements.md` — finalized business requirements (PRD v1.0)
- `docs/phase-02-system-architecture-database-design.md` — architecture and system flowcharts
- `docs/phase-03-project-structure.md` — repository structure design
- `docs/phase-03-git-workflow.md` — branch strategy and Conventional Commits
- `docs/phase-03-setup-documentation.md` — full development setup, env vars, and verification results

## Scripts

| App | Dev | Build | Start | Lint | Type-check |
|---|---|---|---|---|---|
| `client/` | `npm run dev` | `npm run build` | `npm start` | `npm run lint` | `npm run typecheck` |
| `server/` | `npm run dev` | `npm run build` | `npm start` | `npm run lint` | `npm run typecheck` |
