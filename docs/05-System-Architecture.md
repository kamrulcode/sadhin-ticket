# System Architecture
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 03 — System Architecture |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Business baseline | Stage 01 v0.4; Stage 02 PRD, user stories, and open decisions |
| Scope | One bus company, multiple physical counters, online booking, shared segment-based inventory |
| Database | MongoDB (confirmed, D-07) |
| Authentication | Better Auth (confirmed, D-08) |
| Authorization | Application-level RBAC (confirmed direction, D-08) |
| UI | shadcn/ui (confirmed direction, D-08) |
| Explicitly excluded | Database schemas, API contracts, and application code — all deferred to later stages |

### Source hierarchy

1. **`Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx`** — authoritative business baseline and confirmed decisions D-01 to D-08.
2. **`02-Product-Requirements-Document.md`** — functional and non-functional requirements, acceptance criteria.
3. **`03-User-Stories.md`** — behavioral expectations.
4. **`04-Open-Decisions.md`** — unresolved business policy. Architecture must remain neutral where policy is open.
5. **`Bus_Ticket_System_Flow_Diagram.md`** — booking, overlap, outage, and state-lifecycle flows.
6. **`PRODUCT-DISCOVERY.md` v0.3** — historical only; superseded by v0.4.

### Documentation gap

`Bus_Ticket_System_Flow_Diagram.mmd` remains absent from the workspace. The Mermaid source inside `Bus_Ticket_System_Flow_Diagram.md` was used. No `.mmd` content was fabricated.

### Architecture status and constraints

- This document is a **technical proposal**. It is not an approval of any business policy.
- Every unresolved policy is referenced by its O-item. Where behavior depends on a policy, the architecture provides a **configurable seam** and states that the value is pending.
- Confirmed decisions D-01 to D-08 are treated as immovable constraints.
- No database schema, index definition, API payload, or implementation code is specified here. Logical ownership and enforcement mechanisms only.

### Decision labels used in this document

| Label | Meaning |
|---|---|
| **[C]** | Directly constrained by D-01 to D-08 or by a confirmed requirement. |
| **[P]** | Proposed architecture choice, recommended for approval. |
| **[O]** | Depends on an open business decision; architecture supports it but the value is not chosen here. |
| **[A]** | Architecture assumption, listed in §23 and requiring confirmation. |

---

## 1. Architecture Overview and Style

### 1.1 Architectural goals

The architecture must make the following true by construction, not by convention:

1. A seat cannot be confirmed for overlapping journey segments on the same trip.
2. Online and counter channels cannot independently sell the same inventory.
3. An expired hold cannot be confirmed by payment success alone.
4. Duplicate payment events cannot produce duplicate tickets or duplicate money postings.
5. Counter and administrative operations cannot be reached by an unauthorized actor, even with a valid session.
6. A passenger cannot influence the fare the server charges.
7. When inventory state is unknown, the system refuses to sell rather than guessing.

Secondary goals:

- A single codebase and a small number of deployable processes.
- Clear module boundaries so the portfolio project remains understandable and testable.
- Operational realism: shifts, audit, reconciliation, outage behavior, and reporting.
- A path to scale without a rewrite, but no premature microservices.

### 1.2 Chosen style: modular monolith with a background worker

The system is a **modular monolith**:

- One repository.
- One web application tier (horizontally scalable) serving all three interfaces (passenger, counter, back office).
- One background worker tier for time-based and asynchronous work.
- One MongoDB replica set.
- Strict internal module boundaries with a single domain layer.

This is deliberately **not** a microservice system. The hardest invariant — segment overlap — is a per-seat concurrency problem. Splitting inventory, booking, and payment into separate services would introduce distributed transactions or sagas across services without improving the invariant. A single transactional boundary in MongoDB is simpler and more correct.

The worker is separated from the web process because hold expiry, outbox delivery, payment reconciliation, and refund polling are long-running or scheduled concerns that do not belong in a request lifecycle. It shares the same domain and infrastructure packages, so there is no duplicated business logic.

### 1.3 System context

Actors:

- **Passenger** — unauthenticated or lightly authenticated user on the public site.
- **Counter agent** — authenticated staff bound to a counter and an active shift.
- **Counter supervisor** — authenticated staff with approval and variance authority.
- **Operations manager** — back-office staff managing routes, stops, buses, layouts, trips.
- **Finance officer** — back-office staff reconciling money and refunds.
- **Customer support** — back-office staff assisting passengers within policy.
- **Administrator** — configures users, roles, counters, fares, and policies.

External systems:

- Payment provider (selection open, O-05).
- Notification providers for SMS, email, and possibly WhatsApp (O-10).
- MongoDB (confirmed).
- Observability and error-tracking services.

### 1.4 Architectural principles

| Principle | Consequence |
|---|---|
| **The server is the only authority** | Fares, availability, permissions, and state transitions are decided server-side. The UI never computes a bookable answer. |
| **The database is the arbiter** | Concurrency correctness comes from conditional atomic writes, unique constraints, and transactions — not from in-process locks or read-then-write checks. |
| **Fail closed** | If inventory cannot be verified, the operation is rejected. No optimistic sale, no offline ticket. |
| **One inventory, many channels** | Online and counter use the same services and the same reservation records. Channel is metadata, not a separate pool (D-03). |
| **Payment is not confirmation** | Payment success triggers validation; it never directly flips a booking to confirmed (D-05). |
| **Policy is configuration, not code** | Hold durations, refund rules, limits, and thresholds are parameters pending O-items. No values are hard-coded. |
| **Audit is part of the transaction** | Sensitive state changes and their audit events are committed together. |
| **External calls are outside transactions** | Payment and notification calls never run inside a database transaction. The outbox pattern handles side effects. |
| **Modules own their data** | A module accesses another module through its application interface, not by querying its collections directly. |

### 1.5 Technology baseline

| Layer | Choice | Status |
|---|---|---|
| Language | TypeScript on Node.js LTS | [P] |
| Web framework | Next.js App Router (React Server Components + client components) | [P] |
| UI | shadcn/ui with Tailwind CSS and Radix primitives | [C direction, D-08] |
| Authentication | Better Auth | [C, D-08] |
| Authorization | Custom application RBAC with resource scopes and limits | [C direction, D-08] |
| Database | MongoDB replica set, transactions enabled | [C, D-07]; replica set is [A-01] |
| Validation | Schema validation at every boundary (for example Zod) | [P] |
| Background work | Worker process using MongoDB-backed jobs and outbox | [P] |
| Payment | Provider-agnostic adapter; provider open | [O-05] |
| Notifications | Provider-agnostic adapters; channels open | [O-10, O-17] |
| Observability | Structured logs, metrics, traces, error tracking | [P] |
| Deployment | Containers for web and worker; managed MongoDB | [P], see §20 |

No technology choice here overrides D-07 or D-08. Anything marked [P] requires approval.

---

## 2. Project Structure and Module Boundaries

### 2.1 Recommended repository layout

A single repository with workspace packages, producing two runnable processes from shared code.

| Path | Purpose |
|---|---|
| `apps/web` | Next.js application: passenger, counter, and back-office route groups, plus `/api/v1` route handlers and payment webhooks. |
| `apps/worker` | Background process: hold expiry, payment reconciliation, outbox delivery, refund polling, scheduled reports, archival. |
| `packages/domain` | Pure business rules: interval overlap, booking state machine, fare rules, money arithmetic, domain errors. No I/O. |
| `packages/application` | Use cases and ports: book, hold, confirm, cancel, refund, approve, close shift, publish trip. Orchestrates domain and infrastructure. |
| `packages/infrastructure` | MongoDB repositories, payment adapter implementations, notification adapters, clock, ID generation, logging. |
| `packages/contracts` | Shared request/response schemas, error codes, permission names, event names, and DTO types. |
| `packages/ui` | shadcn/ui primitives and shared presentational components. |
| `packages/config` | Environment parsing, constants that are genuinely technical, and feature flags. |
| `docs` | Stage documents. |

This is still a modular monolith: two processes, one domain model, one database. The package split exists to enforce dependency direction, not to create independent deployables per module.

### 2.2 Module catalogue

| Module | Responsibility | Owns (logical) | Exposes to other modules |
|---|---|---|---|
| **Identity and Access** | Better Auth integration, staff profiles, roles, permissions, counter assignments, sessions | Auth users/sessions via Better Auth; staff profile; role and permission assignments; counter assignment | `getActor`, `authorize`, `requirePermission`, assignment lookup |
| **Master Data** | Company profile, routes, ordered stops, buses, seat layouts, counters | Route/stop/bus/layout/counter records and versions | Route resolution, segment validation, layout lookup |
| **Trips and Schedules** | Dated trips, publishing, operational status, disruptions | Trip records, trip status history | Trip lookup, sellability check, disruption commands |
| **Fares** | Fare table versions, effective dates, fare resolution, quote generation | Fare versions and entries, quote records | `quote`, `resolveFare`, snapshot retrieval |
| **Inventory** | Segment availability, holds, confirmations, releases, expiry | Seat-inventory aggregate per trip and seat | `hold`, `confirm`, `release`, `availability` |
| **Bookings** | Booking aggregate, passenger details, state machine, ticket issuance | Booking records, ticket/PNR records | `createBooking`, `confirmBooking`, `cancelBooking`, retrieval |
| **Payments** | Payment intents, provider events, status, reconciliation, refunds | Payment records, provider event records, refund records | `startPayment`, `handleProviderEvent`, `refund` |
| **Counter Operations** | Shifts, cash declarations, counter sale context, cash exceptions, reprints | Shift records, cash declarations, exception records | `openShift`, `closeShift`, `recordException`, `reprint` |
| **Notifications** | Templates, outbox dispatch, delivery status | Notification records, template versions | `enqueue`, delivery status |
| **Audit** | Immutable audit events and access logging | Audit records | `record`, query |
| **Reporting** | Occupancy, sales, refunds, shift, exception, fare snapshot reports | Read models or report queries | Report queries and exports |

### 2.3 Dependency rules

1. `apps/*` may depend on `application`, `contracts`, `ui`, and `config`.
2. `application` may depend on `domain`, `contracts`, and **ports** it defines.
3. `infrastructure` implements `application` ports; it may depend on `domain` and `contracts`.
4. `domain` depends on nothing except language primitives.
5. A module never imports another module's repository. Cross-module work goes through an application interface or a domain event.
6. Only the application layer opens a transaction boundary. Repositories participate; they do not commit independently.
7. `contracts` contains no business logic and no persistence details.

### 2.4 Why these boundaries

- **Inventory is isolated** because it is the highest-risk invariant and must be testable without HTTP, UI, or payment.
- **Fares are isolated** because pricing must be consistent across channels and must produce snapshots.
- **Bookings orchestrate, but do not own inventory** — this prevents the booking module from writing seat state directly and bypassing overlap checks.
- **Payments are isolated** because provider events are asynchronous, untrusted, and retryable.
- **Counter operations are isolated** because shift and cash context must be derived from trusted assignments, not from the sale request.
- **Reporting reads; it does not mutate.** Reports may use read replicas or derived read models.

---

## 3. Frontend Architecture

### 3.1 One application, three route groups

The Next.js application hosts three interface areas with distinct layouts, navigation, and access rules:

| Route group | Audience | Characteristics |
|---|---|---|
| `(public)` | Passengers | Search, seat map, checkout, ticket retrieval, cancellation request. Indexable marketing pages. Low-trust input. |
| `(counter)` | Counter agents and supervisors | Shift-first workflow, dense data entry, ticket printing, exception recording. Requires staff session and counter assignment. |
| `(admin)` | Operations, finance, support, administrators | Master data, trips, fares, reports, approvals, audit review. Requires back-office permission. |

The route groups share the design system but not navigation or permission assumptions. A counter agent is not automatically an administrator, and an administrator is not automatically bound to a counter.

### 3.2 Rendering model

| Concern | Approach |
|---|---|
| Initial page data | React Server Components call application services in-process. No internal HTTP hop. |
| Interactive booking | Client components call `/api/v1` for quote, hold, payment start, confirmation status, and retrieval. |
| Seat map | Client component rendering server-provided segment availability; refreshes on focus, on explicit refresh, and after a conflict. Never computes availability locally. |
| Forms | Server-validated; client-side validation is advisory only. Progressive enhancement where practical. |
| Sensitive back-office actions | Server actions are acceptable only for low-risk forms; high-risk actions use explicit API endpoints with idempotency and audit. |
| Printing | Browser print/PDF of a server-rendered ticket. Native counter-printer integration is not assumed (see O-10 and AQ-07). |

### 3.3 State management

- **Server state** is fetched through RSC or the API; no global client store duplicates authoritative booking state.
- **Client state** is limited to ephemeral UI: selected seats, form progress, modal state, and a short-lived quote reference.
- **Quote and hold tokens are opaque references**, not client-computed prices.
- **Optimistic UI is prohibited for confirmation.** The UI may show "reserving" but must not show "confirmed" until the server confirms.
- **Conflict handling is a first-class state**: seat conflicts, hold expiry, payment pending, and inventory unavailable each have explicit screens and recovery actions.

### 3.4 Seat map behavior

The seat map is the most sensitive passenger component.

- The server returns, for the requested trip and segment, a per-seat state: available, held by another, held by this attempt, sold for an overlapping segment, or not sellable.
- The client renders those states; it never derives them from a whole-trip seat list.
- On selection, the client submits seat identifiers and the quote reference. The server revalidates the segment and availability.
- On conflict, the client refreshes the map and shows the alternative seats. It never silently substitutes a seat.
- Accessibility: seats are reachable by keyboard, have text labels, and do not rely on color alone. shadcn/ui primitives are used with explicit focus states.

### 3.5 Counter interface

- The interface is shift-aware: the agent cannot start a sale without an active shift and a trusted counter binding.
- The counter context is displayed prominently (counter name, agent, shift, opening time) so mis-attribution is visible.
- Payment recording, ticket issue, and reprint are separate, explicit steps.
- The read-only outage state is visually unmistakable and disables all inventory-changing controls. The server enforces the same restriction.
- Exception recording is reachable without leaving the sale, but approval is not available to the agent.

### 3.6 Back-office interface

- Master-data edits use optimistic concurrency (version or ETag) to avoid overwriting another manager's change.
- Destructive or high-impact actions (trip cancellation, layout change, fare publish, role change) require confirmation, a reason where applicable, and show the blast radius before committing.
- Reports and audit views are read-only and permission-scoped.
- Approval queues show the original transaction, requester, reason, and limits.

### 3.7 Localization and accessibility

- Copy and formatting are externalized; Bangla/English, numerals, currency, and time zone remain open (O-11).
- Dates and times are rendered in the configured business time zone, not the browser's zone, for operational screens.
- Accessibility baseline: keyboard operability, visible focus, semantic labels, error announcements, and no color-only status. Formal conformance target remains open.

### 3.8 Frontend security posture

- No secrets, provider keys, or service credentials in client bundles.
- Session cookies are HTTP-only and secure; the client never handles raw tokens.
- Role checks in the UI are cosmetic. Every action is authorized again on the server.
- Untrusted content is escaped by React; any rendered ticket HTML is generated from server-controlled templates, not passenger input.
- A strict Content Security Policy and standard security headers are applied at the edge.

---

## 4. Backend Architecture

### 4.1 Layering

| Layer | Responsibility | Must not |
|---|---|---|
| **Transport** | Route handlers, server actions, webhook endpoints. Parse input, authenticate session, map errors, set status codes. | Contain business rules, open transactions, or call the database directly. |
| **Application** | Use cases: orchestrate domain rules, authorize, open transactions, call ports, emit events. | Contain HTTP concepts or provider-specific details. |
| **Domain** | Pure functions and entities: interval overlap, state transitions, fare arithmetic, money, validation invariants. | Perform I/O, read config, or depend on frameworks. |
| **Infrastructure** | Repositories, MongoDB access, provider adapters, clock, IDs, logging. | Decide business outcomes. |

The dependency direction points inward. The domain knows nothing about MongoDB, Next.js, Better Auth, or payment providers.

### 4.2 Use-case pattern

Every state-changing operation is an application use case with a consistent shape:

1. Resolve the actor from the trusted session.
2. Authorize the action against the resource and any limits.
3. Validate input and referenced state.
4. Open a transaction where the invariant spans records.
5. Execute domain logic.
6. Persist through repositories.
7. Record audit and enqueue outbox events in the same transaction.
8. Commit.
9. Perform no external side effect inside the transaction.

Examples: `CreateHold`, `ConfirmBooking`, `CancelBooking`, `RequestRefund`, `ApproveRefund`, `OpenShift`, `CloseShift`, `PublishTrip`, `RecordCashException`, `ReprintTicket`.

### 4.3 Transport rules

- **RSC path:** server components call the application layer directly. This path still performs authorization; it is not a privileged bypass.
- **HTTP path:** route handlers call the same application layer. No business logic is duplicated.
- **Server actions:** allowed only for low-risk forms (for example, updating a display preference). Booking, payment, refund, shift, and master-data actions use explicit endpoints so idempotency, rate limiting, and audit are uniform.
- **Webhooks:** separate from user-authenticated routes, verified by provider signature, with their own rate limits and replay protection.

### 4.4 Transaction boundary

The application layer owns the unit of work. A repository method never commits on its own. A use case explicitly declares whether it runs inside a transaction:

- Single-seat hold: one atomic conditional write; no multi-document transaction required.
- Multi-seat hold: transaction across seat aggregates plus the booking attempt.
- Confirmation: transaction across booking, seat aggregate(s), payment status, ticket, audit, and outbox.
- Cancellation: transaction across booking, seat release, audit, and outbox.
- Master-data edit: single-document conditional update with version check.

### 4.5 Validation

- Input is validated at the transport boundary and again in the use case for invariants that depend on database state.
- Domain validation is expressed as explicit error types, not exceptions with ambiguous meaning.
- Client-supplied identifiers are treated as untrusted: trip, seat, counter, shift, role, amount, and expiry are re-derived or verified server-side.
- Unknown fields are rejected rather than ignored.

### 4.6 Error model

The application layer returns typed outcomes: success, validation failure, conflict, forbidden, not found, expired, unavailable, or internal failure. Transport maps these to HTTP status codes and stable error codes. The domain never throws raw strings.

### 4.7 Testing strategy implied by the architecture

| Test level | Focus |
|---|---|
| Domain unit | Overlap predicate, boundary semantics, state transitions, fare arithmetic, money rounding, permission rules. |
| Application integration | Use cases against a real MongoDB replica set, including transaction retry and conflict paths. |
| Concurrency | Parallel holds, confirmations, cancellations, duplicate callbacks, online-versus-counter races. |
| Contract | Request/response schemas and error codes remain stable. |
| End-to-end | Passenger happy path, counter sale, outage behavior, refund, reprint. |
| Security | IDOR, privilege escalation, counter spoofing, price tampering, webhook forgery. |

Concurrency tests must run against the real database. Mocks cannot prove atomicity.

### 4.8 Background worker

The worker uses the same application layer but no HTTP transport. Jobs:

- Expire stale holds and mark attempts expired.
- Dispatch outbox events to notification providers.
- Reconcile pending payments against provider status.
- Poll refund outcomes.
- Mark trips completed or no-show per approved policy.
- Build scheduled report snapshots where approved.
- Archive or purge records per retention policy (O-15).

Jobs are claimed with a lease so multiple worker instances do not run the same job simultaneously. Handlers are idempotent; at-least-once delivery is assumed.

---

## 5. Authentication Using Better Auth

### 5.1 Responsibilities

Better Auth owns:

- Credential verification and supported sign-in flows.
- Session creation, storage, rotation, and revocation.
- Password reset and verification flows where enabled.
- Cookie issuance and the authentication boundary.

Better Auth does **not** own:

- Business roles and permissions.
- Counter assignment.
- Resource-level access decisions.
- Financial or inventory authority limits.

### 5.2 Identity model

- Better Auth user records are the identity anchor.
- A separate domain profile record links to the auth user identifier.
- Passenger profiles and staff profiles are distinct concerns even if they share an identity.
- Staff status (active, suspended, deactivated) is a domain attribute checked on every privileged request.
- Deleting or deactivating a staff member must revoke sessions and block future privileged actions.

### 5.3 Session handling

| Concern | Approach |
|---|---|
| Storage | Database-backed sessions through Better Auth, enabling server-side revocation. |
| Cookie | HTTP-only, secure in production, same-site configuration appropriate to the deployment. |
| Lifetime | Configured; sensitive actions may require recent authentication (step-up) pending O-08/O-15. |
| Revocation | On deactivation, role change, or suspected compromise. |
| Context | The session identifies the user. Counter, shift, and role context are loaded server-side per request; they are never accepted from the client. |

### 5.4 Sign-in surfaces

- **Passenger:** guest or account flow per O-07. Guest retrieval requires PNR plus an approved verification factor.
- **Counter:** staff sign-in, then assignment to a counter. A staff member without an active assignment cannot sell.
- **Back office:** staff sign-in with role-based landing. Administrative and financial roles should use stronger authentication; the exact requirement is open (O-08, O-15).

### 5.5 Counter binding

This is a security-critical flow:

1. The session establishes the user identity.
2. The server loads the staff profile and active counter assignment.
3. The server loads the active shift for that counter.
4. The sale request does not carry a trusted counter identifier; if it does, the server ignores it.
5. Every sale, refund, void, correction, and reprint is attributed to the server-derived counter, shift, and agent.

### 5.6 CSRF, origin, and replay

- Authentication routes rely on Better Auth's protections.
- Application mutations require a same-site session and an origin check.
- State-changing requests use POST/PATCH/DELETE with explicit content types; no state change on GET.
- Webhooks do not use session cookies; they use provider signatures, timestamp tolerance, and event identifiers.
- Authentication endpoints are rate-limited more aggressively than browsing endpoints.

### 5.7 Account lifecycle

- New staff accounts are created by an administrator, not by self-registration.
- Role and counter assignment changes are audited.
- Deactivation revokes sessions and prevents new sign-ins.
- Passenger account deletion, if offered, must respect retention and financial record obligations (O-15).

---

## 6. Application Authorization and RBAC

### 6.1 Why RBAC is separate from authentication

D-08 is explicit: Better Auth handles identity and sessions; application authorization remains the product's responsibility. Treating an authenticated session as authorization would let any signed-in user perform any action the UI exposes.

### 6.2 Authorization model

The model has four parts:

| Part | Meaning |
|---|---|
| **Actor** | The authenticated user plus server-derived staff profile, roles, counter assignment, and shift. |
| **Action** | A named capability, for example `booking.cancel`, `refund.approve`, `shift.close`, `trip.publish`, `fare.publish`, `audit.read`. |
| **Resource** | The target and its scope: own booking, own counter, assigned counter, any counter, company-wide. |
| **Constraint** | Limits and conditions: amount threshold, time window, separation of duties, reason code requirement. |

### 6.3 Permission catalogue

The catalogue is intentionally capability-based, not screen-based. A proposed baseline:

| Domain | Example capabilities |
|---|---|
| Booking | `booking.create`, `booking.read.own`, `booking.read.any`, `booking.cancel.own`, `booking.cancel.any` |
| Counter sale | `counter.sell`, `counter.reprint`, `counter.exception.record` |
| Refund and void | `refund.request`, `refund.approve`, `void.perform`, `correction.approve` |
| Shift | `shift.open`, `shift.close`, `shift.verify` |
| Master data | `route.manage`, `stop.manage`, `bus.manage`, `layout.manage`, `counter.manage` |
| Trips | `trip.create`, `trip.publish`, `trip.cancel`, `trip.disrupt` |
| Fares | `fare.read`, `fare.edit`, `fare.publish` |
| Reporting | `report.sales`, `report.occupancy`, `report.shift`, `report.export` |
| Administration | `user.manage`, `role.manage`, `policy.manage`, `audit.read` |

Exact role-to-capability mapping and monetary limits are open (O-08). The architecture provides the catalogue and enforcement; it does not choose the values.

### 6.4 Enforcement points

Authorization is enforced in the application layer, not only in middleware or the UI.

| Layer | Role |
|---|---|
| Edge/middleware | Coarse gate: requires a session for protected route groups; may redirect unauthenticated users. |
| Transport | Reject malformed or unauthenticated requests; attach the actor. |
| Application use case | **Authoritative check**: permission, resource scope, constraint, and separation of duties. |
| Repository | No authorization logic, but queries are always scoped by tenant/company and, where relevant, by counter or owner. |
| UI | Hides unavailable actions for usability only. Never trusted. |

### 6.5 Resource scoping rules

- A counter agent may act only within their assigned counter and active shift.
- A supervisor may act within assigned counters and within limits.
- An operations manager may act company-wide for operational data, not for financial approval.
- A finance officer may reconcile and approve within financial policy, not edit routes or roles.
- Customer support may read bookings within approved scope and must not obtain financial authority.
- An administrator manages configuration and access but does not automatically gain operational approval authority; separation of duties is configurable.

### 6.6 Separation of duties

The architecture supports, and should default to, these controls where policy allows:

- The requester of a refund cannot be its sole approver.
- A cash correction requires an approver other than the agent who recorded the original.
- A role change cannot be self-approved where dual control is enabled.
- A fare publish and a fare edit may be separated.

Whether each control is mandatory is part of O-08; the enforcement seam exists regardless.

### 6.7 Deny by default

- Unknown capability: deny.
- Missing role: deny.
- Missing counter assignment: deny counter operations.
- Inactive staff: deny.
- Expired shift: deny inventory-changing counter actions.
- Resource outside scope: deny.
- Ambiguous limit: deny and route to approval.

### 6.8 Auditing authorization outcomes

Allowed sensitive actions are audited. Denied attempts on sensitive capabilities are also recorded with actor, action, resource, time, and outcome, excluding sensitive payloads. This supports detection of privilege probing without turning the audit log into a PII store.

---

## 7. MongoDB Integration

### 7.1 Deployment requirement

Multi-document transactions and conditional atomic updates are central to the design. The database must run as a **replica set** (or sharded cluster). A standalone MongoDB deployment cannot provide the required transaction guarantees.

Assumption **A-01**: a transaction-capable MongoDB deployment (for example, MongoDB Atlas) is available in every environment. This must be confirmed before build.

### 7.2 Logical data ownership

No schema is defined here. The following are logical aggregates and their owners. Physical collections, fields, indexes, and migrations belong to the data/architecture stage that follows.

| Aggregate | Owner module | Purpose |
|---|---|---|
| Auth identity and session | Identity (Better Auth) | Authentication only |
| Staff profile, role, permission, counter assignment | Identity and Access | Authorization context |
| Route, stop sequence, bus, seat layout, counter | Master Data | Sellable structure |
| Trip and trip status history | Trips | Dated departure and sellability |
| Fare version, fare entry, quote | Fares | Price resolution and snapshot |
| Seat-inventory aggregate per trip and seat | Inventory | Holds, confirmations, releases, overlap guard |
| Booking, passengers, ticket/PNR | Bookings | Commercial record and lifecycle |
| Payment, provider event, refund | Payments | Money movement and reconciliation |
| Shift, cash declaration, cash exception, reprint record | Counter Operations | Counter accountability |
| Notification and delivery attempt | Notifications | Outbound messaging |
| Audit event | Audit | Immutable evidence |
| Outbox event | Cross-cutting application infrastructure | Reliable asynchronous side effects |
| Idempotency record | Cross-cutting application infrastructure | Safe retries |

### 7.3 The seat-inventory aggregate

This is the most important logical record in the system.

**Granularity:** exactly one aggregate per `(trip, seat)`. The trip and seat pair is the identity and the serialization point. All reservations for that seat on that trip live in this aggregate as a small list of reservation intervals.

**Each reservation interval conceptually records:**

- the owning booking attempt;
- the journey interval, expressed as ordered stop indexes with half-open semantics;
- the state: held, confirmed, or released/cancelled;
- the hold expiry, where applicable;
- the channel and actor that created it;
- timestamps for creation, confirmation, and release.

**Why the list stays small:** a trip has a fixed stop sequence. For a five-stop route there are four travel legs. A single seat can hold at most one active reservation per leg, so the number of simultaneously active intervals is bounded by the number of legs, not by the number of bookings over time. Released and expired entries are swept, and the aggregate remains compact.

**Why the aggregate is the serialization point:** all conflicting operations for the same seat and trip target the same document. MongoDB evaluates a conditional update on that document atomically. There is no window between "check" and "write" visible to another request.

### 7.4 Transaction strategy

| Operation | Records touched | Strategy |
|---|---|---|
| Single-seat hold | One seat aggregate, booking attempt | Conditional atomic update; no multi-document transaction strictly required. |
| Multi-seat hold | N seat aggregates, booking attempt | Multi-document transaction; abort all on any conflict. |
| Confirm booking | Booking, N seat aggregates, payment status, ticket, audit, outbox | Multi-document transaction. |
| Cancel booking | Booking, N seat aggregates, audit, outbox | Multi-document transaction. |
| Payment event ingest | Provider event record, payment, possibly booking state | Transaction or guarded idempotent write; uniqueness on provider event id. |
| Master-data edit | One master record | Conditional update with version check. |

Rules:

- No network call to a payment or notification provider inside a transaction.
- Transactions are short-lived; validation and provider preparation happen before the transaction opens.
- Multi-seat operations sort seat identities deterministically to reduce contention and retry churn.
- Transient transaction errors are retried with bounded backoff and jitter.
- If a transaction cannot complete, the operation fails closed; no partial hold or partial confirmation is left behind.

### 7.5 Read and write concerns

- Inventory reads used for a write decision occur on the primary with a read concern that reflects committed data.
- Inventory writes use a write concern that acknowledges majority durable writes.
- Reports may read from secondaries with an explicitly accepted staleness tolerance. Financial reconciliation should not rely on stale reads.
- Causal consistency is used where a session must observe its own prior write.

### 7.6 Expiry correctness

MongoDB TTL indexes are not a correctness mechanism for holds. TTL deletion runs on a background cycle and is not immediate or precise.

Correctness instead comes from comparing the hold expiry against server time **inside the same conditional write** that confirms or conflicts. A sweeper removes expired entries for hygiene. Even if the sweeper is late, an expired hold is treated as inactive by every guard.

### 7.7 Index strategy (conceptual)

Indexes are chosen to support the access paths, not to define the domain:

- Unique booking reference and ticket identifiers.
- Trip lookup by travel date and route/direction.
- Seat-inventory lookup by trip.
- Unique provider event identifier.
- Unique idempotency key per actor and operation.
- Outbox dispatch by status and next attempt time.
- Audit lookup by entity, actor, and time.
- Fare lookup by route, direction, stop pair, and effective range.
- Shift lookup by counter and status.

Exact index definitions and their write-cost trade-offs are deferred to the data stage.

### 7.8 Migrations and evolution

- Application code and data shape evolve with expand-contract changes.
- New fields are additive first; readers tolerate absence; backfills run separately; old fields are removed only after all readers stop using them.
- Index builds are performed deliberately and monitored; large builds are not run during peak booking windows.
- Every migration is versioned, repeatable, and tested against a production-like dataset.

### 7.9 Backup and restore

- Continuous backup or point-in-time recovery is expected for a production-like deployment.
- Restore drills are required, not assumed.
- Retention and recovery targets remain open (O-15) and are listed as an architecture question.
- Backups are encrypted and access-controlled.

---

## 8. API Communication Architecture

### 8.1 Communication paths

There are three distinct paths, and they must share one application layer:

| Path | Caller | Mechanism | Purpose |
|---|---|---|---|
| **Server-rendered path** | Browser requesting a page | React Server Components calling application services in-process | Fast first paint, no internal HTTP overhead |
| **Client API path** | Interactive browser components, future mobile client | HTTPS JSON under `/api/v1` | Quote, hold, payment, confirmation status, retrieval, counter actions, admin actions |
| **Provider webhook path** | Payment provider | HTTPS POST to a dedicated webhook route | Asynchronous payment and refund events |

The RSC path is not a privileged shortcut. It authenticates the actor and runs the same authorization and domain rules as the API path.

### 8.2 API style

- **Resource-oriented JSON over HTTPS**, versioned under `/api/v1`.
- Commands that are not natural CRUD operations are explicit action endpoints, for example hold, confirm, cancel, approve, void, close shift, publish trip, reprint.
- Responses use stable machine-readable codes in addition to human-readable messages.
- The API is intentionally internal-first. A public partner API is out of scope for MVP.

Representative resource areas (shapes are illustrative; contracts are deferred):

| Area | Examples |
|---|---|
| Discovery | segment search, trip detail, segment seat map |
| Quote | create quote, retrieve quote |
| Booking | create booking/hold, confirm, retrieve by PNR, cancel request |
| Payment | start payment, payment status, webhook |
| Ticket | retrieve, reprint |
| Counter | open shift, close shift, record payment, record exception, shift summary |
| Back office | routes, stops, buses, layouts, trips, fares, users, roles, approvals |
| Reporting | occupancy, sales, refunds, shift, exceptions, fare snapshot |
| Audit | search audit events |

### 8.3 Contracts and validation

- Request and response shapes are defined once in `packages/contracts` and reused by the server and client.
- Every boundary validates input; unknown fields are rejected.
- Contract changes follow additive evolution. Breaking changes require a new version.
- Error codes and permission names are part of the contract and are version-controlled.
- Generated API documentation may be produced from the contracts, but the contracts remain the source of truth.

### 8.4 Error envelope

Every non-success response carries:

- a stable error code;
- a safe human-readable message;
- optional field-level details;
- a request/correlation identifier;
- no stack trace, internal query, or provider secret.

Proposed error families:

| Code family | HTTP status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Malformed or invalid input |
| `SEGMENT_INVALID` | 422 | Origin/destination pair is not sellable |
| `AUTH_REQUIRED` | 401 | No valid session |
| `FORBIDDEN` | 403 | Authenticated but not permitted |
| `NOT_FOUND` | 404 | Resource absent or outside scope |
| `SEAT_CONFLICT` | 409 | Overlapping or taken interval |
| `HOLD_EXPIRED` | 409 | Hold is no longer valid |
| `HOLD_NOT_OWNED` | 409 | Payment/booking does not own the hold |
| `IDEMPOTENCY_CONFLICT` | 409 | Same key, different payload |
| `TRIP_UNAVAILABLE` | 409 | Trip not sellable |
| `PAYMENT_REQUIRED` | 402 | Payment not completed |
| `PAYMENT_MISMATCH` | 409 | Amount or reference does not match the quote |
| `INVENTORY_UNAVAILABLE` | 503 | Inventory cannot be verified; fail closed |
| `RATE_LIMITED` | 429 | Too many attempts |
| `INTERNAL` | 500 | Unexpected failure; no state change asserted |

### 8.5 Idempotency

- State-changing requests accept an `Idempotency-Key` header, scoped to actor and operation.
- The first request stores the outcome; a replay with the same key and same payload returns the stored outcome.
- A replay with the same key and a different payload is rejected as `IDEMPOTENCY_CONFLICT`.
- Keys are retained for a bounded, configurable window.
- Webhooks use the provider's event identifier as the idempotency key in addition to signature verification.

This is required for booking creation, confirmation, payment start, refunds, voids, cash corrections, and reprints.

### 8.6 Concurrency on master data

Back-office edits use optimistic concurrency:

- Each editable master record carries a version or equivalent change marker.
- The client submits the version it read.
- A stale version is rejected with a conflict, and the user is shown the current state.
- No last-write-wins updates on routes, stops, layouts, trips, fares, roles, or counters.

### 8.7 Pagination, filtering, and limits

- List endpoints use cursor pagination, not unbounded offsets.
- Every list has a maximum page size.
- Search input is length-bounded and escaped; user text never becomes an unescaped database expression.
- Reports and exports have explicit time bounds.
- Expensive queries are rate-limited and, where appropriate, moved to the worker.

### 8.8 Rate limiting

| Surface | Suggested posture |
|---|---|
| Authentication | Strict per IP and per account |
| PNR retrieval | Strict per IP and per PNR to prevent enumeration |
| Quote and hold | Moderate per session; tighter per IP |
| Counter operations | Per counter and per agent, generous enough for real work |
| Webhooks | Per provider, with signature failure thresholds |
| Reports and exports | Per user, with concurrency caps |

Rate limiting protects availability. It is not an authorization mechanism, and its state must not be the only record of a business decision.

### 8.9 Caching

- Static assets and public pages may be cached at the edge.
- Master data and fare versions may be cached briefly with explicit invalidation on publish.
- **Seat availability is never cached** as an authoritative answer. A cached seat map may be displayed for a moment, but every hold and confirmation revalidates.
- Personalized responses are not cached at shared edges.

---

## 9. Booking and Reservation Lifecycle

### 9.1 Lifecycle states

The states match the PRD and the existing flow diagram.

| State | Meaning | Allowed next states |
|---|---|---|
| `Searching` | Passenger or agent is browsing; no reservation held | `HoldCreated` |
| `HoldCreated` | Seats are held for the segment | `PaymentPending`, `HoldExpired` |
| `PaymentPending` | Payment initiated or awaited | `PaymentReceived`, `PaymentFailed`, `HoldExpired` |
| `PaymentReceived` | Provider reports success; confirmation not yet complete | `ConfirmationPending`, `ConfirmationFailed` |
| `ConfirmationPending` | Atomic validation in progress or awaiting retry | `Confirmed`, `ConfirmationFailed` |
| `Confirmed` | Ticket issued; reservation committed | `Cancelled`, `Completed`, `NoShow` |
| `Completed` | Travel finished | Terminal |
| `Cancelled` | Booking cancelled under policy | `RefundPending` or terminal if no refund |
| `NoShow` | Passenger did not travel, per approved policy | Terminal |
| `HoldExpired` | Hold elapsed without confirmation | Terminal |
| `PaymentFailed` | Payment did not succeed | Terminal, or a new attempt creates a new booking attempt |
| `ConfirmationFailed` | Payment succeeded but reservation validation failed | `RefundPending` |
| `RefundPending` | Refund owed or in progress | `Refunded` |
| `Refunded` | Refund completed | Terminal |

### 9.2 Transition guards

Every transition is guarded server-side:

| Transition | Guard |
|---|---|
| Searching → HoldCreated | Valid segment, trip sellable, all seats available, hold acquired atomically |
| HoldCreated → PaymentPending | Quote still valid, payment intent created |
| PaymentPending → PaymentReceived | Verified provider event for the correct payment and amount |
| PaymentReceived → ConfirmationPending | Confirmation worker or request accepted |
| ConfirmationPending → Confirmed | Hold owned and unexpired, trip sellable, no overlapping active reservation, capacity respected, payment matches quote |
| Any → HoldExpired | Server time past expiry and no confirmation |
| ConfirmationPending → ConfirmationFailed | Any guard fails or retry budget exhausted |
| Confirmed → Cancelled | Cancellation policy allows it (O-06) and actor authorized |
| Confirmed → Completed | Trip completion rule |
| Confirmed → NoShow | Approved no-show rule (O-06) |
| Cancelled/ConfirmationFailed → RefundPending | Refund owed under policy |
| RefundPending → Refunded | Provider or cash refund confirmed |

A transition that is not listed is rejected. No state is set by a client request directly.

### 9.3 Orchestration

Booking is an orchestrated saga across local state, inventory, and an external payment provider:

1. **Quote** — resolve fare, create a quote snapshot, return an opaque reference.
2. **Hold** — acquire all seat intervals atomically; persist the booking attempt as `HoldCreated` or `PaymentPending`.
3. **Payment** — create a provider intent for the quoted amount; persist the payment record.
4. **Await** — the provider confirms via webhook or status polling.
5. **Confirm** — on verified success, run the atomic confirmation use case.
6. **Issue** — issue PNR/ticket, write audit and outbox in the same transaction.
7. **Notify** — the worker delivers the ticket and updates delivery status.

Each step records its outcome so a crash resumes rather than repeats.

### 9.4 Compensation

| Failure | Compensation |
|---|---|
| One seat in a multi-seat hold conflicts | Transaction aborts; no seat is held |
| Payment intent created but not paid | Intent expires or is cancelled per provider capability; hold expires naturally |
| Paid, but confirmation guard fails | No ticket; booking becomes `ConfirmationFailed` → `RefundPending`; finance reconciliation |
| Confirmed, but ticket rendering fails | Booking remains confirmed; ticket issuance retried; PNR remains valid |
| Confirmed, but notification fails | Booking remains valid; outbox retries; fallback retrieval remains available |
| Duplicate provider event | No-op after the first successful processing |
| Cancellation succeeds but refund fails | Cancellation stands; refund remains pending and alerts finance |

Compensations are idempotent. A compensation that runs twice must not refund twice.

### 9.5 Time handling

- Expiry and transition timestamps use server time, not client time.
- Hold expiry is evaluated inside the same atomic guard used for confirmation.
- A payment that arrives after expiry does not revive the hold. It is reconciled and refunded under the approved policy.
- A late payment must never override a newer reservation. This invariant holds even if a grace policy is later approved.

### 9.6 Reconciliation

A reconciliation process handles the cases that asynchronous systems inevitably create:

- paid but unconfirmed;
- confirmed without a recorded payment;
- duplicate payment events;
- provider success without local record;
- local success without provider confirmation;
- refund requested but not completed;
- cash collected but no ticket issued.

Each case has an operational queue, an owner role, and an audit trail. The architecture does not auto-correct silently; it surfaces and resolves with approval where money is involved.

---

## 10. Segment-Based Seat Inventory Management

### 10.1 Interval model

- A route has an ordered stop sequence with stable indexes.
- A journey is a half-open interval from the origin index to the destination index.
- A valid interval requires origin before destination on the same direction-specific route.
- Two intervals overlap when the later start is strictly before the earlier end.
- Adjacent intervals that share only a boundary stop do not overlap.

This matches D-01 and the Stage 01 appendix exactly. The interval rule is implemented once in the domain package and reused by availability, hold, confirmation, cancellation, and reporting.

### 10.2 Availability read path

For a requested trip and segment:

1. Validate the segment against the trip's route and direction.
2. Load the seat-inventory aggregates for the trip. The number of aggregates equals the number of physical seats, which is bounded.
3. For each seat, ignore released intervals and ignore held intervals whose expiry has passed.
4. A seat is available for the segment when no remaining active interval overlaps the requested interval.
5. Return a per-seat state and a segment-level count.

The read path is advisory. It informs the UI but never authorizes a write. The write path revalidates.

### 10.3 Hold acquisition

A hold is acquired by a **conditional atomic write on the seat aggregate**:

- The write predicate requires that no active interval overlaps the requested interval.
- "Active" means confirmed, or held with an expiry still in the future.
- The write appends a held interval owned by the booking attempt, with an expiry derived from server time and the configured hold policy (O-04).
- If the predicate matches no document, the operation fails as a conflict.
- If the seat aggregate itself is missing, the system fails closed rather than creating a partial record.

For a multi-seat booking, all seat writes occur in one transaction. If any seat conflicts, the whole transaction aborts. The passenger never receives a partial hold.

### 10.4 Confirmation

Confirmation is a conditional transition on the same aggregate:

1. The booking must own the held interval.
2. The interval must still be held.
3. The expiry must be in the future, or an approved grace rule must apply.
4. The trip must still be sellable.
5. No other active interval on the seat may overlap the requested interval.
6. The payment amount and reference must match the quote.

Only when all conditions hold does the interval transition from held to confirmed. The transition is atomic with the booking status change, ticket issuance, audit, and outbox.

### 10.5 Release and cancellation

- Cancellation releases only the booking's own interval.
- Adjacent and overlapping reservations owned by others are untouched.
- Release is conditional on ownership and current state, making it idempotent.
- A released interval no longer blocks future holds.
- If the cancellation policy forbids release (for example, after departure), the inventory is not freed.

### 10.6 Expiry

- The sweeper periodically marks stale holds expired and removes them.
- Correctness does not depend on the sweeper. A stale held interval is treated as inactive by every guard once its expiry has passed.
- If a hold is extended under an approved policy, the extension is a conditional write that must not create an overlap and must be audited.
- Hold extension is not implemented until O-04 is approved.

### 10.7 No-overbooking argument

For each seat and trip:

- The aggregate admits only non-overlapping active intervals.
- Therefore, at any travel leg, a seat has at most one active reservation.
- The number of seat aggregates equals the number of physical seats.
- Therefore, confirmed occupancy at any leg cannot exceed physical capacity.

This is an invariant of the write predicate, not a periodic check. Reporting later verifies it as a safety net.

### 10.8 Trip and layout interactions

- A trip pins the route direction, stop sequence version, bus, and seat-layout version used at publication.
- Holding and confirmation require the trip to be sellable in its current status.
- If a trip is cancelled, new holds and confirmations are blocked, and existing holds are released.
- A bus or layout change after sales is a controlled workflow (O-20). The architecture versions layouts and forbids silent reassignment; it does not define the passenger-handling policy.
- If a return direction is required (O-02), it is a separate route with its own ordered stops and fares. No reverse inference is performed.

### 10.9 Edge-case behavior

| Case | Architectural behavior |
|---|---|
| Origin equals destination | Rejected before any write |
| Reverse pair with no return route | Rejected as not sellable |
| Adjacent intervals | Allowed; boundary stop is shared, no travel leg is shared |
| Nested intervals | Rejected; they overlap |
| Full-route interval | Blocks every overlapping segment on that seat |
| Duplicate hold retry | Idempotent; one active hold per booking attempt and interval |
| Hold expires during payment | Confirmation guard rejects; refund/reconciliation path |
| Cancellation races with a new hold | Whichever transaction commits first wins; the other revalidates against committed state |
| Seat aggregate missing | Fail closed; operational alert |
| Inventory database unavailable | Fail closed; counters read-only |
| Trip cancelled during checkout | Confirmation rejected; refund/reconciliation path |

---

## 11. Critical Business Logic Enforcement

This section addresses the six risks named in the Stage 03 brief. The central rule is:

> **No application-level read-then-write check is treated as a guarantee. The guarantee comes from an atomic conditional write evaluated by the database, from unique constraints, and from transactions that cover every record in the invariant.**

### 11.1 Risk-to-control matrix

| Risk | Why a naive implementation fails | Architectural control | Evidence required |
|---|---|---|---|
| **1. Two users book the same seat for overlapping segments** | Two requests read "available," both write, and both succeed. Multiple app instances make in-memory locks useless. Replica reads can be stale. | One seat-inventory aggregate per trip and seat; every hold and confirmation is a conditional atomic update whose predicate rejects any active overlapping interval; multi-seat operations use a transaction. | Concurrency tests for adjacent, nested, full-route, and same-last-seat cases; AC-04 to AC-07. |
| **2. Online and counter sell the same inventory simultaneously** | Separate channel inventories, cached availability, or per-channel quotas create double sales. | Both channels call the same inventory use cases and write the same aggregates. Channel is metadata only. No channel quota exists (D-03). Counter binding is server-derived. | Online-versus-counter race tests; AC-07; every counter sale asserted to reference the same aggregate set. |
| **3. An expired hold is confirmed** | Payment success is treated as permission to confirm; expiry is checked in a separate read; the client supplies the expiry. | Confirmation is a conditional transition requiring held status, ownership, unexpired server time, sellable trip, and no overlap. Payment success only triggers confirmation; it never sets confirmed. | Expiry-during-payment test; AC-08; late-payment test proving no override of a newer reservation. |
| **4. Duplicate payment processing** | Webhooks are retried; handlers create a new booking or payment each time; confirmation is not idempotent. | Provider event identifier is unique; payment state transitions are guarded; booking confirmation is keyed to the booking and current state; client mutations carry idempotency keys; duplicate events are no-ops. | Duplicate-callback and repeated-confirmation tests; AC-09, AC-10. |
| **5. Unauthorized counter or admin operations** | UI hiding, client-provided roles, or client-provided counter identifiers are trusted. | Authoritative RBAC in the application layer; server-derived staff profile, counter assignment, and shift; deny by default; resource scoping; audited denials. | IDOR, privilege-escalation, and counter-spoofing tests; AC-23. |
| **6. Incorrect fare calculations** | The client calculates price; the server trusts a posted amount; the fare table changes mid-checkout; floating-point arithmetic drifts. | Server-generated quote from a versioned fare table; signed or opaque quote reference; booking-time snapshot; integer minor units; payment amount equality check; no client price authority. | Quote tampering, fare-change-mid-checkout, and rounding tests; AC-19, AC-20. |

### 11.2 Why ordinary application-level checks are insufficient

A concrete interleaving without database enforcement:

1. Request A reads the seat map and sees seat 12 free for `Mawa → Vagga`.
2. Request B reads the same seat map and sees the same seat free.
3. Request A writes a hold.
4. Request B writes a hold.
5. Both succeed, because neither write revalidated against the other under a shared atomic condition.

Adding a process-level mutex fails as soon as there are two web instances or a worker. Adding a pre-check immediately before the write narrows but does not close the race. Reading from a secondary replica adds staleness on top of the race.

The design instead makes the **write itself** the decision. Request B's conditional update is evaluated against the document state that includes A's committed interval, so B matches zero documents and fails. This holds across processes and instances because the arbiter is the database document, not application memory.

### 11.3 Atomicity

| Invariant | Atomic unit |
|---|---|
| A seat has no overlapping active intervals | The seat-inventory aggregate |
| A multi-seat booking holds all seats or none | Transaction over all selected seat aggregates |
| Confirmed booking and released/held seat state agree | Transaction over booking, seat aggregates, ticket, audit, outbox |
| Payment event is processed once | Unique event record plus guarded payment transition |
| Audit exists for a sensitive change | Same transaction as the change, or outbox within it |

### 11.4 Concurrency control

- **Primary mechanism:** conditional atomic updates with predicates that encode the invariant.
- **Secondary mechanism:** unique constraints for identifiers that must never duplicate (provider event, idempotency key, booking reference).
- **Tertiary mechanism:** multi-document transactions for invariants spanning records.
- **Not used for correctness:** in-memory locks, Redis locks, optimistic UI, scheduled checks, TTL deletion, or "check again before commit."
- **Retry policy:** transient transaction conflicts are retried with bounded exponential backoff and jitter. Exhausted retries surface as a conflict or an unavailable error, never as a silent success.
- **Contention management:** seat identities are processed in deterministic order; transaction bodies are short; external calls are outside transactions.
- **Contention visibility:** metrics track conflict rate, retry rate, and hold failure rate so hot trips or abusive clients can be identified.

### 11.5 Idempotency strategy

| Operation | Idempotency mechanism |
|---|---|
| Create booking/hold | Client idempotency key, unique per actor and operation; replay returns the original outcome |
| Confirm booking | Booking identity plus guarded state transition; repeated confirmation returns the same confirmed result |
| Payment start | Idempotency key scoped to booking and attempt |
| Provider webhook | Provider event identifier uniqueness plus signature verification |
| Refund | Refund request identity plus provider idempotency key where supported |
| Void/correction | Operation identity plus audit reference; original record never deleted |
| Reprint | Reprint request identity; reprint never creates a new booking |
| Notification | Outbox event identity; duplicate delivery tolerated but deduplicated where the provider allows |

Idempotency records are stored durably. They are not kept only in process memory.

### 11.6 Transaction rules

1. Open the transaction only after input validation and authorization.
2. Do not call payment, SMS, email, or any network service inside the transaction.
3. Keep the transaction to the minimum records required by the invariant.
4. Write audit and outbox inside the same transaction as the state change.
5. Commit once. Do not use nested independent commits.
6. On abort, leave no partial hold, ticket, or money record.
7. Reconcile any external effect that was initiated before the transaction and whose local commit failed.

### 11.7 Failure behavior

| Failure | Behavior |
|---|---|
| Database timeout during hold | Fail closed; return `INVENTORY_UNAVAILABLE`; no hold claimed |
| Transaction conflict | Retry within budget; then return `SEAT_CONFLICT` |
| Seat aggregate missing | Fail closed; alert; do not synthesize inventory |
| Payment provider timeout | Keep booking pending; poll and reconcile; do not confirm |
| Webhook signature invalid | Reject; record security event; do not process |
| Duplicate webhook | Acknowledge; no duplicate effect |
| Worker crash mid-job | Lease expires; another worker retries; handler is idempotent |
| Clock skew across instances | Use a consistent server time source; monitor skew; expiry guards remain conservative |

### 11.8 Required test scenarios

The following must exist as executable tests against a real MongoDB replica set before the inventory engine is considered complete:

1. Two online requests for the same seat and same segment: exactly one succeeds.
2. Online and counter requests for the same seat and segment: exactly one succeeds.
3. Two counters request overlapping but non-identical segments: exactly one succeeds.
4. Adjacent segments on the same seat: both succeed.
5. Nested segments: the second fails.
6. Full-route booking followed by a shorter segment: the second fails.
7. Shorter segment followed by a full-route booking: the second fails.
8. Hold expires during payment: confirmation fails; refund path starts.
9. Late payment arrives after a newer reservation: no override; refund path starts.
10. Duplicate payment callback: one confirmation, one ticket, one financial posting.
11. Duplicate confirmation request: one ticket.
12. Cancellation races with a new hold: consistent final state, no double release.
13. Multi-seat booking with one conflicting seat: no seats held.
14. Trip cancelled between hold and confirm: confirmation fails; refund path starts.
15. Inventory unavailable: no hold, no sale, counter read-only.

These map to AC-04 through AC-10, AC-14, AC-18, and the concurrency requirements in PRD §8.9.

---

## 12. Fare Calculation Architecture

### 12.1 Components

| Component | Responsibility |
|---|---|
| Fare table | Versioned set of fares for valid origin–destination pairs on a route and direction |
| Pricing strategy | Resolves a fare for a segment: configured pair fare, distance-based, or formula-based, selected by O-03 |
| Quote service | Produces a server-side quote with a snapshot and an opaque reference |
| Quote store | Persists the quote, its inputs, its resolved amount, and its expiry |
| Booking snapshot | Copies the priced breakdown onto the booking at confirmation time |
| Administration | Versioned fare edits, effective dates, and publish approval |

### 12.2 Fare resolution

Resolution inputs are server-derived:

- route and direction;
- origin and destination stop indexes;
- travel date and trip;
- passenger count and any approved category;
- the fare version applicable at pricing time.

The strategy returns either a resolved breakdown or an explicit "no fare" outcome. **No fare means no sale.** The system does not fall back to a guessed price, the full-route fare, or a client-supplied value.

The pricing method is open (O-03). The architecture exposes a strategy seam so the method can be chosen without rewriting the booking flow. The same seam supports rounding rules and currency handling.

### 12.3 Quote lifecycle

1. The client requests a quote for a trip and segment.
2. The server validates the segment and resolves the fare.
3. The server persists a quote record containing the inputs, breakdown, amount, currency, and expiry.
4. The server returns an opaque quote reference. The reference is bound to the trip, segment, seats if already selected, amount, and expiry.
5. The hold and payment steps must reference this quote.
6. At confirmation, the server re-reads the quote and verifies that the payment amount and currency match.

The client never posts a price. If a client posts an amount, it is ignored or rejected as a mismatch.

### 12.4 Fare snapshot and effective dates

- The booking stores an immutable snapshot of the priced breakdown.
- Later fare changes do not alter existing bookings.
- Cancellation and refund calculations use the snapshot, not the current table.
- Fare versions carry effective dates and a publish state.
- Whether the applicable fare is determined by **booking time** or **travel date** is open (O-19). The architecture supports either through the pricing policy, but the policy must be chosen before implementation.
- Retroactive application to existing bookings is prohibited.

### 12.5 Money handling

- Amounts are stored and compared in integer minor units, never binary floating point.
- Currency is explicit; BDT is the expected currency but is not hard-coded into domain logic.
- Rounding occurs once, at the defined step, according to the approved rule. It is not applied repeatedly at display time.
- Display formatting is a presentation concern and cannot change the charged amount.
- Totals are recomputed server-side and compared; client-side totals are illustrative only.

### 12.6 Categories, discounts, and fees

- Passenger categories, concessions, discounts, and fees are policy inputs (O-24).
- The quote breakdown exposes each component separately so the passenger sees base fare, approved additions, approved deductions, and the final amount.
- Manual discounts require an authorized actor, a reason, and an audit event.
- Channel-specific fees are not assumed. Online and counter parity is the proposed default; any fee must be explicitly approved.
- Discount rules are evaluated server-side from the same fare service used by both channels.

### 12.7 Fare administration

- Fare edits create a new version or a scheduled change; they do not mutate historical snapshots.
- Publishing a fare change requires the approved authority and is audited.
- A fare change must not leave any valid sellable pair without a fare. Validation runs before publish.
- The fare service caches resolved tables briefly but revalidates at quote and confirmation.

### 12.8 Failure behavior

| Case | Behavior |
|---|---|
| No fare for a valid pair | Do not offer the trip for that pair; alert operations |
| Fare service unavailable | Fail closed; do not quote from a stale or guessed value |
| Quote expired | Require a new quote; do not silently reprice |
| Payment amount mismatch | Reject confirmation; escalate or refund |
| Currency mismatch | Reject; never convert silently |
| Fare changed after quote | Honor the quote until its expiry; new quotes use the new version per O-19 |

---

## 13. Payment Gateway Integration Architecture

### 13.1 Adapter boundary

Payments are integrated through a provider-agnostic port. The provider is open (O-05). The port covers:

- create a payment intent for a quoted amount;
- retrieve payment status;
- verify and parse a webhook;
- refund a captured payment where the provider supports it;
- query refund status.

Provider-specific payloads, signatures, and error codes stay inside the adapter. The application layer sees only normalized outcomes.

### 13.2 Payment flow

1. The booking is in `PaymentPending` with a valid quote and hold.
2. The server creates a provider intent for the exact quoted amount and currency.
3. The passenger completes payment in the provider's hosted flow.
4. The provider sends a signed webhook, or the worker polls status if webhooks are delayed.
5. The server verifies the signature and timestamp.
6. The event is persisted with a unique provider event identifier.
7. The payment record transitions according to the verified event.
8. A successful payment triggers the confirmation use case — it does not confirm directly.
9. The provider receives a prompt acknowledgement; slow work continues asynchronously.

### 13.3 Webhook security

- Verify the signature against the raw request body before trusting any field.
- Enforce a timestamp tolerance to limit replay.
- Deduplicate by provider event identifier.
- Reject events for unknown payments, mismatched amounts, or mismatched currency.
- Never trust a client redirect as proof of payment.
- Never confirm a booking from a webhook handler without running the atomic confirmation use case.
- Log verification failures as security events, without logging secrets or full payloads containing sensitive data.

### 13.4 Payment state model

Normalized states:

`Initiated → Pending → Succeeded | Failed | Cancelled | Expired`, with `RefundPending → Refunded | RefundFailed` for refunds.

Transitions are guarded. A succeeded payment cannot become pending again. A refund cannot exceed the captured amount. Duplicate events are no-ops.

### 13.5 Confirmation coupling

The critical rule (D-05) is enforced structurally:

- The payment module may emit "payment succeeded."
- Only the booking confirmation use case may set a booking to confirmed.
- That use case validates hold ownership, expiry, trip status, overlap, capacity, and amount.
- If validation fails, the booking moves to confirmation failed and refund pending.

This separation is why a compromised or buggy webhook handler cannot issue tickets by itself.

### 13.6 Reconciliation

The worker reconciles:

- pending payments older than a threshold;
- provider successes without a local event;
- local successes without provider confirmation;
- amount mismatches;
- duplicate events;
- refunds stuck in pending.

Reconciliation is observable and attributable. Financial corrections require approval and never delete the original record.

### 13.7 Refunds

- Refund eligibility and amount come from policy (O-06) and the booking snapshot.
- Refunds require authorization within limits (O-08).
- Automated provider refunds are used where supported; otherwise a manual queue records the operator, method, reference, and evidence.
- Cash refunds are recorded in the counter module, not the gateway.
- Refund execution is idempotent; retries do not double-pay.
- Failed refunds alert finance and remain visible at shift close where relevant.

### 13.8 Card data and PCI posture

- The system never stores raw card data.
- Card entry occurs in the provider's hosted fields or hosted page.
- Only provider references, statuses, and non-sensitive metadata are stored.
- Secrets and provider credentials remain server-side and are rotated.
- Payment logs are redacted.

### 13.9 Provider failure handling

- Timeouts do not imply failure; status is queried before retrying.
- Circuit breaking prevents cascading failures.
- A provider outage does not permit offline sales. Counters remain read-only for inventory reasons regardless of payment method.
- Cash sales continue only if inventory is reachable and the sale can be confirmed; otherwise they stop under D-06.

---

## 14. Counter and Online Booking Integration

### 14.1 One inventory, two experiences

Online and counter are two presentation channels over the same application services:

- same segment validation;
- same fare service;
- same inventory aggregates;
- same booking lifecycle;
- same confirmation guards;
- same audit and outbox.

The channel is recorded on the booking and payment for reporting and dispute resolution. It does not select a different inventory, a different fare table, or a different confirmation rule.

### 14.2 Counter context

A counter sale is valid only when all of the following are server-derived:

- an authenticated staff identity;
- an active staff profile;
- an assigned counter;
- an active shift for that counter;
- authorization to perform the sale.

The client may display these values, but the server ignores client-supplied counter, shift, agent, or role identifiers.

### 14.3 Counter sale path

1. The agent searches a segment; the server returns live availability.
2. The agent selects seats; the server creates holds.
3. The agent captures passenger details.
4. The agent records the approved payment method and amount.
5. The server confirms atomically.
6. Only after confirmation may the ticket be printed.
7. The sale is attributed to agent, counter, shift, payment method, and audit event.

Cash collection before confirmation is an exception, not a sale. It must be recorded, reviewed, and remediated under O-14.

### 14.4 Outage and read-only mode

- The inventory service exposes a health signal.
- When inventory cannot be verified, counter mutations are rejected server-side, not merely disabled in the UI.
- The counter UI switches to read-only and explains the situation.
- No offline queue, local ticket, handwritten ticket, or deferred confirmation is permitted (D-06).
- Existing confirmed tickets remain valid and can be displayed where safe.
- Outage details and affected cases are recorded.
- After restoration, unresolved cases are reconciled before normal selling resumes.

The manual customer-handling procedure is open (O-14). The architecture provides the state and the enforcement; it does not invent the script.

### 14.5 Printing and reprint

- Ticket rendering is server-controlled and reproducible.
- Printing is a browser/PDF action by default. A native printer agent or specialized hardware integration is not assumed (O-10).
- A printer failure after confirmation does not invalidate the booking.
- A reprint never creates a new booking or seat reservation.
- Reprints record the original ticket, actor, counter/device, time, reason, and copy indicator.
- Reprint scope and authority are open (O-08, O-18).

### 14.6 Shift close and cash accountability

- The shift summary is derived from immutable transaction records, not from editable totals.
- Expected cash is computed from recorded cash sales, refunds, voids, and corrections.
- The agent declares closing cash; the supervisor verifies variance.
- Unresolved exceptions remain visible and block a clean close.
- Exact shift and cash rules are open (O-09).

### 14.7 Cross-channel lookup

Whether a counter may look up or reprint a booking made online or at another counter is open (O-18). The architecture supports scoping by own counter, any counter, or supervisor-only, and defaults to deny until the policy is approved.

### 14.8 Simultaneous selling

Because both channels target the same aggregates, simultaneous selling is resolved by the same conditional writes. There is no channel priority, quota, or reservation split. The loser of a race receives a conflict and a refreshed availability view.

---

## 15. Notification Architecture

### 15.1 Principle

Notification is a **side effect of a committed business event**, not part of the transaction that creates the event. A failed SMS must never roll back a confirmed booking, and a slow provider must never hold a database transaction open.

### 15.2 Outbox pattern

1. A use case commits the booking change, audit, and an outbox event in one transaction.
2. The worker claims pending outbox events with a lease.
3. The worker renders the approved template and calls the provider adapter.
4. Delivery outcome is recorded.
5. Failures are retried with backoff; exhausted events are surfaced for operations.
6. Duplicate delivery is tolerated; deduplication is applied where the provider supports it.

### 15.3 Channels and templates

- Channels are open (O-10): SMS, email, WhatsApp, or another approved channel.
- Templates are versioned and server-controlled.
- Ticket content includes PNR, trip, date, seat, origin, destination, fare, and status.
- Passenger input is escaped; templates do not interpolate raw HTML.
- Localization follows O-11.

### 15.4 Events

- Booking confirmed.
- Ticket retrieval information.
- Cancellation and refund status.
- Trip cancellation or disruption.
- Counter outage guidance where applicable.
- Shift or cash exception notices to supervisors where approved.

### 15.5 Failure and fallback

- The booking remains valid regardless of delivery outcome.
- The confirmation screen always shows the ticket.
- PNR retrieval with approved verification remains available.
- The fallback path is open (O-17), but the architecture guarantees that at least the on-screen and retrieval paths exist.
- Delivery failures are visible to support and operations for resend.

### 15.6 Privacy

- Only the minimum passenger contact data is sent to a provider.
- Provider credentials and message contents are not logged in full.
- Opt-in, consent, and retention rules depend on O-15 and applicable regulation.

---

## 16. Audit Logging

### 16.1 Purpose

The audit log answers who did what, to which record, when, from which counter or device, and why. It supports dispute resolution, financial investigation, and security review.

### 16.2 What is recorded

Every sensitive action records:

- actor identity and role at the time;
- counter, shift, and device context where applicable;
- action or capability;
- target entity and identifier;
- timestamp from the server;
- reason code where required;
- before/after references for edits;
- request or correlation identifier;
- outcome, including denied attempts on sensitive capabilities;
- reference to the related booking, payment, ticket, trip, or fare version.

Sensitive actions include refunds, voids, corrections, discounts, reprints, inventory overrides, fare publishes, trip cancellations, role changes, counter assignments, and access to sensitive passenger records.

### 16.3 Immutability

- Audit records are append-only.
- The application role cannot update or delete them.
- Corrections are new records that reference the original; the original remains.
- Optional tamper evidence: a hash chain per audit stream, with periodic anchoring. This is a proposed enhancement, not a confirmed requirement.
- Access to audit data is itself audited where approved.

### 16.4 Transactional coupling

- For a local state change, the audit record is written in the same transaction as the change and the outbox event.
- For actions spanning external systems, separate intent and outcome audit events are recorded.
- If the audit write cannot be committed, the sensitive change fails closed.

### 16.5 Relationship to logs

Audit is not application logging:

- Logs are operational, high-volume, and retention-limited.
- Audit is durable, structured, access-controlled, and retention-governed.
- Audit records contain references and minimal necessary personal data, not full payloads.
- Log redaction rules apply, but the audit record is designed to be evidence.

### 16.6 Query and retention

- Audit search supports entity, actor, counter, action, and time range.
- Access is permission-scoped and read-only.
- Retention and legal obligations are open (O-15).
- Exports are controlled, logged, and limited to approved roles.

---

## 17. Error Handling and Logging

### 17.1 Error taxonomy

| Class | Meaning | Client behavior |
|---|---|---|
| Validation | Input is malformed or missing | Correct the field |
| Domain rejection | The request is well-formed but not allowed | Explain and offer alternatives |
| Conflict | Concurrent change or unavailable seat | Refresh and retry |
| Expired | Hold, quote, or session is no longer valid | Restart the step |
| Authorization | Not permitted | Do not retry; contact support if unexpected |
| Unavailable | A dependency cannot be verified | Retry later; counter read-only |
| Rate limit | Too many attempts | Wait and retry |
| Internal | Unexpected failure | Safe message plus reference ID; no state asserted |

### 17.2 Mapping to transport

- Each domain error maps to a stable API code and an appropriate HTTP status.
- Internal exceptions are wrapped; stack traces never reach the client.
- A failed operation must not return a success-shaped response.
- A timeout must not be reported as success.
- Error responses include a correlation identifier that support can use to find the server-side event.

### 17.3 Fail-closed rule

For inventory and payment validation:

- Unknown state is not treated as available.
- A timeout is not treated as success.
- A missing seat aggregate is not recreated optimistically.
- A webhook that cannot be verified is not processed.
- A confirmation whose guard cannot be evaluated is not confirmed.

### 17.4 Structured logging

- JSON logs with timestamp, level, service, environment, request ID, actor ID where safe, route, latency, and outcome.
- No passwords, session tokens, card data, full provider payloads, or unnecessary PII.
- Passenger identifiers are minimized or hashed where operational logging allows.
- Log levels are consistent: error for failed invariants, warn for recoverable anomalies, info for business milestones, debug for development only.

### 17.5 Correlation and tracing

- Every request receives a correlation identifier propagated to the worker and provider calls where supported.
- Distributed tracing spans cover the API, application use case, database operation, and outbound call.
- A booking, payment, or refund can be reconstructed from its correlation trail without exposing sensitive payloads.

### 17.6 Metrics and alerts

Proposed operational signals:

- hold acquisition success, conflict, and latency;
- confirmation success and failure reasons;
- expired holds and late payments;
- payment webhook failures and duplicates;
- refund pending age;
- outbox backlog and delivery failure rate;
- inventory-unavailable events per counter;
- authorization denials on sensitive capabilities;
- transaction retry rate;
- database latency and connection saturation.

Alerts are actionable: each points to a runbook or a known operational queue.

### 17.7 Client-facing messages

- User-facing messages explain what happened and what to do next.
- Counter messages distinguish "seat taken," "inventory unavailable," and "payment pending."
- No message implies a ticket exists before confirmation.
- No message blames the user for a system failure.

---

## 18. Security Architecture

### 18.1 Threat model summary

| Threat | Example | Primary controls |
|---|---|---|
| Broken access control | Passenger reads another booking by changing an identifier | Server-side resource authorization; ownership checks; scoped queries; no sequential public identifiers |
| Privilege escalation | Counter agent calls an admin endpoint directly | Capability checks in the application layer; deny by default; audited denials |
| Counter spoofing | Client submits a different counter or shift identifier | Counter, shift, and agent derived from trusted assignment; client values ignored |
| Price tampering | Client posts a lower amount or changes the quote | Server-side quote; opaque reference; amount/currency equality check; no client price |
| Payment forgery | Forged webhook claims success | Signature verification on raw body; timestamp tolerance; event deduplication; confirmation revalidation |
| Replay and duplicate submission | Repeated confirm or refund request | Idempotency keys; unique constraints; guarded state transitions |
| Session theft or fixation | Stolen cookie used elsewhere | Secure HTTP-only cookies; session rotation; revocation; short sensitive-action freshness where approved |
| CSRF | Cross-site form triggers a mutation | Same-site cookies; origin checks; no state change on GET; explicit content types |
| XSS | Passenger name rendered into a ticket | React escaping; server-controlled templates; CSP; input length limits |
| Injection | Search text alters a database query | Schema validation; parameterized queries; escaped user patterns; no string-built operators |
| Enumeration | Automated PNR guessing | Rate limits; verification factor; no bulk lookup for public users |
| PII exposure | Logs or exports contain full passenger data | Minimization; redaction; scoped access; audited exports; encryption at rest |
| Audit tampering | Insider edits history | Append-only records; restricted database role; optional hash chain |
| Denial of service | Flood of holds or searches | Rate limits; page caps; query bounds; circuit breakers; per-counter quotas for operational endpoints |
| Insider abuse | Agent repeatedly voids and reissues | Limits; separation of duties; reason codes; anomaly reports; immutable audit |

### 18.2 Authentication controls

- Better Auth manages credentials and sessions; no custom password storage.
- Secure, HTTP-only, same-site cookies in production.
- Session revocation on deactivation and role change.
- Stronger authentication or step-up for administrative and financial actions is proposed pending O-08/O-15.
- No shared accounts; every action is attributable to a person.

### 18.3 Authorization controls

- Application-level RBAC with resource scopes and constraints, enforced in use cases.
- Least privilege by default; permissions are explicit, not inherited from a broad role.
- Separation of duties where policy requires it.
- Counter context is server-derived.
- Denied sensitive attempts are logged.

### 18.4 Data protection

- TLS in transit for all external and database connections.
- Encryption at rest through the managed database and storage.
- PII minimization; the exact field set is open (O-07).
- Sensitive fields such as identity numbers, if collected, should use field-level protection or tokenization where feasible (depends on O-07/O-15).
- Backups encrypted and access-restricted.
- Exports limited, logged, and time-bounded.

### 18.5 Secrets and configuration

- Provider keys, webhook secrets, database credentials, and signing keys live in a secret manager or environment injection, never in source control.
- Separate secrets per environment.
- Rotation is planned and tested.
- The browser bundle contains no server secret.
- Configuration is validated at startup; a missing critical secret fails the process rather than silently degrading.

### 18.6 Infrastructure hardening

- Database not publicly reachable except through approved network rules.
- Least-privilege database users: application, migration, and read-only analytics separated.
- Container images minimal, pinned, and scanned.
- Administrative interfaces restricted and monitored.
- Security headers and a restrictive Content Security Policy.
- Dependencies monitored and updated; lockfiles committed.

### 18.7 Secure development lifecycle

- Threat review for each high-risk flow.
- Authorization tests for every capability and resource scope.
- Concurrency and idempotency tests in CI.
- Static analysis and dependency scanning.
- Code review required for inventory, payment, refund, and authorization changes.
- No production data in development environments; use synthetic or masked data.

### 18.8 Incident readiness

- Ability to revoke sessions and disable a counter or user quickly.
- Ability to stop sales for a trip or route without deleting data.
- Audit trail sufficient to reconstruct a disputed transaction.
- A documented path for suspected payment compromise or inventory integrity failure.
- No silent auto-correction of financial or inventory discrepancies.

---

## 19. Performance and Scalability Considerations

### 19.1 Targets

Measurable targets are open (O-23), and expected scale is open (O-13). This architecture avoids committing to numbers, but it defines the budgets that will need values:

- segment search latency;
- seat-map latency;
- hold acquisition latency;
- confirmation latency;
- counter sale end-to-end time;
- peak concurrent users and peak bookings per minute.

Provisional design budgets should be agreed before load testing. They are not business promises.

### 19.2 Access-path efficiency

| Path | Design intent |
|---|---|
| Segment search | Indexed query by travel date and route; fare and availability resolved in bounded work per trip |
| Seat map | One query across the trip's seat aggregates; the number of aggregates equals physical capacity |
| Hold | One conditional write per seat; short critical section; no scans |
| Confirmation | Small transaction touching only the booking, selected seats, payment, ticket, audit, and outbox |
| Booking retrieval | Unique PNR lookup plus verification |
| Shift summary | Indexed aggregation over the shift's transactions |
| Report | Bounded time range; read replica where acceptable; asynchronous export for large results |

### 19.3 Caching

- Cache route, stop, bus, layout, and fare-version metadata with explicit invalidation.
- Do not cache seat availability as an authoritative answer.
- Cache public, non-personalized pages at the edge.
- Quote resolution revalidates fare version and segment.
- Cache invalidation is version-based; a stale cache must never authorize a write.

### 19.4 Contention and hot spots

- The per-seat aggregate distributes write contention across seats rather than concentrating it on a trip document.
- A single popular seat can still see contention; the critical section is a single-document conditional update, and losers fail fast with a conflict.
- Multi-seat bookings touch several aggregates and may retry; the transaction is kept short.
- Counter and online traffic share the same aggregates, so no channel-specific bottleneck appears.
- Fairness is not guaranteed; the UX must handle conflict gracefully.

### 19.5 Scaling path

1. **Vertical and instance scaling:** increase database tier and web/worker replicas.
2. **Read scaling:** route reporting and non-critical reads to secondaries.
3. **Worker scaling:** multiple workers claim jobs by lease; no duplicate execution.
4. **Data lifecycle:** archive completed trips and old audit/report data per retention policy.
5. **Sharding (only if justified):** a shard key aligned to trip or route can distribute inventory writes if scale eventually requires it. This is a future option, not a current requirement.

### 19.6 Load and stress testing

Scenarios:

- peak simultaneous search;
- seat-map refresh storm for a popular trip;
- many concurrent holds for the same segment;
- online-versus-counter race at peak;
- payment callback burst;
- worker backlog recovery after downtime;
- report generation during peak sales.

Tests run against a production-like MongoDB replica set, not mocks.

### 19.7 Capacity and cost

- The worker and web processes scale independently.
- Database tier is the main cost and correctness dependency.
- Caching master data reduces repeated reads without weakening inventory guarantees.
- Report exports are asynchronous to protect interactive latency.

---

## 20. Deployment Architecture

### 20.1 Topology

| Component | Form | Notes |
|---|---|---|
| Web | Container running the Next.js application | Serves UI, `/api/v1`, and webhooks |
| Worker | Container running background jobs | Hold expiry, outbox, reconciliation, refund polling |
| Database | Managed MongoDB replica set | Transactions required; private network access |
| Edge | CDN, TLS, WAF | Static assets, public pages, basic protections |
| Observability | Managed logs, metrics, traces, error tracking | Separate from audit |
| Secrets | Managed secret store or platform secret injection | Per environment |

### 20.2 Why containers rather than pure serverless

- Booking confirmation and payment reconciliation need reliable background execution.
- Multi-document transactions and connection pooling behave more predictably in long-lived processes.
- A worker process is required regardless.
- Containers keep local and production behavior close and make concurrency testing realistic.

Serverless functions could host the web tier, but the worker and transaction behavior make a container platform the simpler, more honest choice for this project.

### 20.3 Environments

| Environment | Purpose | Data |
|---|---|---|
| Local | Development and domain tests | Synthetic, disposable replica set |
| CI | Automated tests | Ephemeral replica set |
| Staging | End-to-end and operational rehearsal | Synthetic or masked |
| Production | Live operation | Real, protected |

Configuration is environment-specific; code and domain rules are not.

### 20.4 CI/CD pipeline

1. Install and cache dependencies.
2. Lint and type-check.
3. Domain unit tests.
4. Integration tests against a real MongoDB replica set.
5. Concurrency and idempotency test suite.
6. Contract tests.
7. Build web and worker images.
8. Scan dependencies and images.
9. Deploy to staging; run smoke and end-to-end tests.
10. Apply additive migrations/index changes.
11. Deploy production with rolling replacement.
12. Verify health, error rate, and key business metrics.

### 20.5 Database changes in deployment

- Expand-contract migrations; no destructive change in the same release that stops using a field.
- Index builds monitored and scheduled away from peak.
- Rollback plan for every migration.
- Seed data for routes, stops, counters, and roles is versioned and auditable.

### 20.6 Zero-downtime expectations

- Web instances are stateless; sessions live in the database.
- Rolling deploys tolerate mixed versions during the transition.
- Workers use leases, so an old worker finishing a job does not conflict with a new one.
- Webhook endpoints remain backward compatible during rollout.

### 20.7 Backup, restore, and disaster recovery

- Continuous backup or point-in-time recovery.
- Restore drills with a defined verification checklist.
- RPO/RTO targets are open (O-15) and must be approved.
- A regional outage plan depends on the chosen provider and is an architecture question.

### 20.8 Observability in production

- Dashboards for booking funnel, hold conflicts, confirmation failures, payment reconciliation, refund backlog, outbox lag, and counter outages.
- Alerts routed to an on-call or owner.
- Audit remains separate and is not used as an operational log.
- Release markers annotate dashboards so regressions are attributable.

### 20.9 Runbooks

At minimum:

- inventory unavailable / counter read-only;
- payment provider outage;
- webhook backlog or signature failures;
- stuck paid-but-unconfirmed cases;
- refund failures;
- duplicate payment investigation;
- trip cancellation and passenger remediation;
- database failover and restore;
- suspected unauthorized access.

---

## 21. External Services and Integrations

| Service | Purpose | Failure behavior | Status |
|---|---|---|---|
| MongoDB (managed replica set) | Primary datastore and transaction arbiter | Fail closed for sales; counters read-only | Confirmed DB, deployment assumption A-01 |
| Payment provider | Online collection; refunds where supported | Booking stays pending; reconcile; no confirmation without validation | Provider open, O-05 |
| SMS provider | Ticket and disruption messages | Booking remains valid; retry; fallback retrieval | Channel open, O-10/O-17 |
| Email provider | Ticket, receipt, disruption messages | Same as SMS | Channel open, O-10/O-17 |
| WhatsApp provider (optional) | Notifications | Same as SMS | Open, O-10 |
| CDN / WAF | Static delivery and edge protection | Degraded performance; app remains reachable | Proposed |
| Error tracking | Exception visibility | Non-blocking; local logs remain | Proposed |
| Metrics/tracing backend | Operational visibility | Non-blocking; local metrics buffer | Proposed |
| Secret manager | Credential storage | Startup fails if critical secret missing | Proposed |
| QR/PDF generation | Ticket rendering | In-process library; no external dependency | Proposed |

No third-party OTA, aggregator, loyalty, parcel, or dynamic pricing integration is included in MVP.

---

## 22. Requirements Traceability

| Requirement | Architectural mechanism |
|---|---|
| NFR-01 inventory consistency | Per-seat aggregate with atomic conditional writes; transactions for multi-record invariants |
| NFR-02 concurrency | Database-evaluated predicates; unique constraints; bounded retries; concurrency test suite |
| NFR-03 fail-closed | No optimistic inventory; unavailable dependency returns an error and blocks sales |
| NFR-04 performance | Indexed access paths; bounded seat-map work; short transactions; targets pending O-23 |
| NFR-05 scalability | Stateless web, leased worker jobs, read replicas for reports, future sharding option |
| NFR-06 security | Better Auth sessions, application RBAC, resource scoping, input validation, least privilege |
| NFR-07 privacy | PII minimization, redaction, scoped access, encrypted storage and transport |
| NFR-08 reliability | Idempotency, outbox, reconciliation, retries, durable state transitions |
| NFR-09 auditability | Append-only audit written with the state change; reason codes; access controls |
| NFR-10 accessibility | shadcn/ui with keyboard and focus requirements; server-rendered semantics |
| NFR-11 localization | Externalized copy and formatting; business time zone on operational screens; scope open |
| NFR-12 backup/DR | Managed continuous backup; restore drills; RPO/RTO pending O-15 |
| NFR-13 observability | Structured logs, metrics, traces, correlation IDs, actionable alerts |
| NFR-14 compatibility | Modern browser support; server-rendered ticket/PDF; printer format pending O-10 |
| NFR-15 maintainability | Modular monolith, dependency rules, pure domain, shared contracts |
| NFR-16 compliance | Retention, privacy, and legal obligations pending O-15; architecture provides controls |
| NFR-17 usability | Explicit conflict, expiry, pending, and outage states; no false confirmation |
| NFR-18 data retention | Archive and purge jobs parameterized by O-15; audit retention separately governed |

Acceptance criteria mapping:

| Acceptance criteria | Architecture evidence |
|---|---|
| AC-04 to AC-07 | Interval domain rule, seat aggregates, conditional writes, concurrency tests |
| AC-08 to AC-10 | Confirmation guard, idempotency, provider event uniqueness, reconciliation |
| AC-13 to AC-17 | Counter context, shift binding, payment recording, reprint audit, cash exception |
| AC-18 | Booking-scoped release; no effect on other intervals |
| AC-19, AC-20 | Versioned fare table, server quote, snapshot, amount equality |
| AC-21, AC-22 | Trip status guards, controlled layout versioning, disruption workflow seams |
| AC-23, AC-24 | Application RBAC, server-derived context, immutable audit |
| AC-25 | Outbox retries, on-screen ticket, retrieval fallback |
| AC-26 | Reporting module and read models |
| AC-27, AC-28 | Targets and localization remain open; architecture provides seams |

---

## 23. Architecture Assumptions

Each assumption requires confirmation. None is a business policy.

| ID | Assumption | Impact if wrong |
|---|---|---|
| A-01 | A transaction-capable MongoDB replica set is available in every environment. | Without transactions, multi-seat and confirmation atomicity must be redesigned. |
| A-02 | TypeScript on Node.js with Next.js App Router is the implementation stack. | Changes project structure and some framework-specific controls, not the domain design. |
| A-03 | One web process and one worker process share a repository and domain packages. | Splitting further increases operational complexity without improving the core invariant. |
| A-04 | Deployment is single-region, close to the operating area. | Multi-region raises latency, consistency, and failover questions. |
| A-05 | The selected payment provider supports signed webhooks and status queries. | A polling-only provider changes reconciliation cadence and UX. |
| A-06 | Party size per booking is small and bounded (O-16). | Large group bookings increase transaction size and may require a different hold strategy. |
| A-07 | Fare applicability (booking time or travel date) is configurable and will be confirmed under O-19. | A fixed rule may change quote and refund behavior. |
| A-08 | Counter ticket printing uses browser print or PDF rather than native hardware integration. | Native printing requires a local agent or device integration. |
| A-09 | No offline counter selling or deferred confirmation (D-06). | Any offline requirement would invalidate the read-only design. |
| A-10 | Notification channels are interchangeable behind adapters. | A channel with unique constraints may need a dedicated adapter and retry model. |
| A-11 | Interface copy is externalized; English-first until O-11 is resolved. | Bangla-first or bilingual may change template and layout work, not the backend. |
| A-12 | No public partner API, OTA, or mobile app in MVP. | External clients raise contract, rate-limit, and versioning commitments. |
| A-13 | Non-financial reports may tolerate bounded staleness from read replicas. | Financial reporting may require primary reads or reconciled snapshots. |
| A-14 | Managed observability and error tracking are acceptable. | Self-hosted alternatives add operational work. |
| A-15 | Hold-expiry sweeping is a technical hygiene job; correctness comes from expiry checks in guards. | Treating the sweeper as correctness would create a race window. |
| A-16 | Currency is modeled generically; BDT is the expected value. | Multi-currency would require explicit conversion and rounding policy. |

---

## 24. Unresolved Architecture Questions

These require approval or confirmation. They are distinct from the business O-items but often depend on them.

| ID | Question | Depends on | Why it matters |
|---|---|---|---|
| AQ-01 | Confirm the managed MongoDB deployment and tier that supports transactions and backups. | A-01, O-15 | Atomicity and recovery depend on it |
| AQ-02 | Which payment provider, and does it support automated refunds and signed webhooks? | O-05, O-06 | Adapter design, reconciliation, refund UX |
| AQ-03 | Which notification channels and providers are in MVP? | O-10, O-17 | Adapter scope and fallback design |
| AQ-04 | Confirm deployment target, region, and operating budget. | A-04, O-13 | Latency, disaster recovery, cost |
| AQ-05 | Is the applicable fare determined by booking time or travel date? | O-19 | Quote validity and refund basis |
| AQ-06 | What is the maximum party size, and is partial fulfilment allowed? | O-16 | Transaction size and seat-map UX |
| AQ-07 | Is native counter printing required, or is browser/PDF acceptable? | O-10 | Device integration and support burden |
| AQ-08 | Is boarding/alighting validation in MVP, and does it require offline conductor tooling? | O-12 | A new client surface and offline concerns |
| AQ-09 | Is a return-direction route required for MVP? | O-02 | Master data and fare coverage |
| AQ-10 | What are the retention, audit immutability, and restore targets? | O-15 | Storage, backup, purge design |
| AQ-11 | What are the measurable performance and scale targets? | O-13, O-23 | Load testing and capacity |
| AQ-12 | Is multi-factor or step-up authentication required for admin and finance roles? | O-08, O-15 | Better Auth configuration and UX |
| AQ-13 | Which reports and exports are required at launch, and is external BI needed? | O-22 | Reporting module scope and read models |
| AQ-14 | Must financial reports read from the primary for strong consistency? | A-13, O-22 | Read preference and reconciliation design |
| AQ-15 | Is a public or mobile API planned within the next phase? | A-12 | Contract and versioning investment |
| AQ-16 | Is hash-chained audit required, or is append-only with access control sufficient? | O-15 | Audit implementation complexity |
| AQ-17 | How are cash-collected-but-unconfirmed cases approved and remediated? | O-14, O-08 | Counter exception workflow and finance controls |
| AQ-18 | Are counter devices registered/trusted, or is session plus assignment sufficient? | O-08, O-09 | Device binding and reprint controls |

---

## 25. Architecture Approval Checklist

The architecture is ready to proceed when the following are accepted:

| # | Item to approve | Related |
|---|---|---|
| 1 | Modular monolith with a separate worker, not microservices | §1, ADR-001 |
| 2 | One Next.js application with passenger, counter, and admin route groups | §3, ADR-002 |
| 3 | One shared application layer for RSC and `/api/v1` | §4, §8, ADR-003 |
| 4 | Better Auth for identity only; application RBAC for authority | §5, §6, ADR-004, ADR-005 |
| 5 | MongoDB replica set with transactions and conditional writes | §7, ADR-006, A-01 |
| 6 | Per-seat inventory aggregate as the concurrency serialization point | §10, §11, ADR-007 |
| 7 | Idempotency keys plus database uniqueness plus guarded transitions | §8, §11, ADR-008 |
| 8 | Payment adapter, signed webhooks, and confirmation separated from payment success | §13, ADR-009 |
| 9 | Transactional outbox for notifications and asynchronous effects | §15, ADR-010 |
| 10 | Server-side quote, versioned fare table, and booking snapshot | §12, ADR-011 |
| 11 | Leased worker jobs for expiry, reconciliation, and delivery | §4, §20, ADR-012 |
| 12 | Container deployment with managed MongoDB | §20, ADR-014 |
| 13 | Append-only audit written with the sensitive change | §16, ADR-015 |
| 14 | Assumptions A-01 to A-16 accepted or corrected | §23 |
| 15 | Architecture questions AQ-01 to AQ-18 answered or explicitly deferred | §24 |
| 16 | Fail-closed inventory and server-enforced counter read-only | §11, §14, ADR-016 |
| 17 | Real-database concurrency and idempotency test suite | §11, ADR-017 |
| 18 | No authoritative caching of seat availability | §19, ADR-018 |

No schema, API contract, or application code is included in this stage. Those remain for the next stage after architecture approval.

