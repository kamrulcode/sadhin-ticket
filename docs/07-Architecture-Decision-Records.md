# Architecture Decision Records
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 03 — Architecture Decision Records |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Companion document | `05-System-Architecture.md`, `06-Architecture-Diagrams.md` |
| Business baseline | Stage 01 v0.4 and Stage 02 documents |

### Purpose

This register records the significant technical decisions behind the architecture, the alternatives that were considered, the reasons for the choice, and the trade-offs accepted. It is a decision history, not an implementation guide.

### Status meanings

| Status | Meaning |
|---|---|
| **Proposed** | Recommended by architecture; requires approval before implementation. |
| **Accepted** | Approved and binding for the next stage. |
| **Superseded** | Replaced by a later ADR; retained for history. |
| **Rejected** | Considered and not adopted. |

### Constraints that are not open for ADR reversal

- MongoDB is the database (D-07).
- Better Auth handles authentication (D-08).
- Application-level RBAC is separate from authentication (D-08).
- shadcn/ui is the UI foundation (D-08).
- Inventory is pooled online and counter (D-03).
- No intentional overbooking (D-04).
- Hold, pay, confirm is the lifecycle (D-05).
- No offline counter selling (D-06).

### ADR index

| ADR | Decision | Status |
|---|---|---|
| ADR-001 | Modular monolith with a separate worker | Proposed |
| ADR-002 | One Next.js application with three route groups | Proposed |
| ADR-003 | One shared application layer for RSC and HTTP API | Proposed |
| ADR-004 | Better Auth for identity; domain profile linked by identifier | Proposed |
| ADR-005 | Capability-based application RBAC with resource scopes and limits | Proposed |
| ADR-006 | MongoDB replica set with transactions; primary reads for inventory | Proposed |
| ADR-007 | Per-seat inventory aggregate with interval list and conditional atomic updates | Proposed |
| ADR-008 | Idempotency via keys, unique constraints, and guarded transitions | Proposed |
| ADR-009 | Payment adapter, signed webhooks, and confirmation separated from payment success | Proposed |
| ADR-010 | Transactional outbox for notifications and asynchronous effects | Proposed |
| ADR-011 | Server-side quote, versioned fare table, and booking snapshot | Proposed |
| ADR-012 | Leased MongoDB-backed worker jobs, no separate broker | Proposed |
| ADR-013 | Versioned REST API with shared contracts; RSC calls services in-process | Proposed |
| ADR-014 | Container deployment with managed MongoDB | Proposed |
| ADR-015 | Append-only audit written with the sensitive change | Proposed |
| ADR-016 | Fail-closed inventory health and server-enforced counter read-only | Proposed |
| ADR-017 | Real-database concurrency and idempotency test suite | Proposed |
| ADR-018 | No authoritative caching of seat availability | Proposed |

---

## ADR-001 — Modular Monolith with a Separate Worker

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-01 to D-08; NFR-01, NFR-15 |

### Context

The hardest invariant is preventing overlapping segment reservations on the same seat. That is a per-seat concurrency problem. The system also needs asynchronous work: hold expiry, payment reconciliation, notifications, refunds, and reports.

A microservice split would place inventory, booking, payment, and ticketing behind network boundaries. The overlap invariant would then require distributed coordination or cross-service sagas, increasing failure modes without improving correctness.

### Decision

Build a modular monolith:

- one repository;
- one domain model;
- one application layer;
- one MongoDB replica set;
- one web process;
- one worker process sharing the same packages.

Modules have explicit boundaries and dependency rules. Modules do not read each other's collections directly.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Microservices per domain | Distributed transactions or sagas for the core invariant; higher operational cost; no benefit at this scale |
| Single process with in-request background work | Hold expiry and reconciliation would compete with request latency and die with the process |
| Serverless functions only | Long-running reconciliation and transaction behavior are awkward; worker still needed |
| Modular monolith with no worker | Scheduled work would be unreliable or embedded in request handling |

### Consequences

**Positive**

- One transactional boundary for the hardest invariant.
- Simple local development and testing.
- Shared domain logic between online, counter, and worker.
- Fewer deployment and observability surfaces.

**Negative**

- A single repository can become a dumping ground without discipline.
- Web and worker share a release cadence.
- Scaling is coarser than independent services.

**Mitigations**

- Enforce package dependency rules and module ownership.
- Keep the worker stateless and horizontally scalable.
- Extract a module only if a measured constraint justifies it.

### Review trigger

Revisit if inventory write volume, team size, or independent scaling needs exceed what a single domain boundary can serve.

---

## ADR-002 — One Next.js Application with Three Route Groups

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-08; US-001 to US-058 |

### Context

There are three distinct audiences: passengers, counter staff, and back-office staff. They have different layouts, density, security posture, and workflows. Building three separate applications would triple deployment and shared-component maintenance.

### Decision

Use one Next.js App Router application with three route groups:

- public passenger routes;
- counter routes;
- back-office routes.

They share the design system, contracts, and application layer but have separate layouts, navigation, and access gates. Counter and back office require staff sessions; the passenger area may allow guest access pending O-07.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Three independent apps | Duplicated UI, contracts, and deployment work for a portfolio-scale project |
| One undifferentiated app | Risky mixing of public and privileged surfaces; harder to reason about access |
| Separate counter desktop app | Adds packaging and update complexity; browser print is sufficient pending O-10 |
| Admin framework separate from public site | Two stacks and two design systems without a clear benefit |

### Consequences

**Positive**

- Shared components and contracts.
- One deployment and one authentication integration.
- Route-level access separation remains clear.

**Negative**

- A bug in shared code can affect all audiences.
- Bundle discipline is required so passenger pages do not ship admin code.
- One release cadence for all interfaces.

**Mitigations**

- Route-group layouts and server-side gates.
- Code-splitting and server components by default.
- Permission checks repeated in the application layer, never inferred from route group alone.
- Explicit tests that a counter session cannot reach admin capabilities and vice versa.

### Review trigger

Revisit if the counter interface needs native hardware integration or if back-office usage grows enough to justify a separate deployment.

---

## ADR-003 — One Shared Application Layer for RSC and HTTP API

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | FR-051 to FR-053; NFR-01, NFR-15 |

### Context

Next.js offers server components, server actions, and route handlers. If server components call the database directly and route handlers implement their own logic, the same business rule will drift between paths. Booking and payment rules are too important to duplicate.

### Decision

All state-changing and authorization-sensitive behavior lives in the application layer. Server components, route handlers, server actions, and the worker call the same use cases. Transport layers only parse, authenticate, delegate, and map errors.

Server components call use cases in-process. Client components call `/api/v1`. The path does not change the rule.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Business logic in route handlers | Server components would need a second implementation or an internal HTTP hop |
| Business logic in server components | Not reusable by the API, worker, or future clients; hard to test |
| Thin API with database access in components | Authorization and invariants would be scattered and bypassable |
| Separate backend service called over HTTP by RSC | Adds latency and a network failure mode without a current need |

### Consequences

**Positive**

- One implementation of each rule.
- Use cases are testable without HTTP or UI.
- The worker reuses the same behavior.
- Authorization cannot be skipped by choosing a different transport.

**Negative**

- The application layer becomes the most important package and must be well structured.
- Server components must not accidentally perform privileged writes without the same checks.

**Mitigations**

- Code review rule: no business logic in `app/` route files.
- Integration tests invoke use cases directly and through the API.
- Authorization is part of the use-case template, not an optional wrapper.

### Review trigger

Revisit if a second client (for example, a native mobile app) requires a separately deployed API with independent scaling.

---

## ADR-004 — Better Auth for Identity; Domain Profile Linked by Identifier

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-08; FR-051, FR-052; O-07, O-08, O-15 |

### Context

Better Auth is confirmed for authentication. It manages users, credentials, sessions, and verification. The business also needs staff profiles, roles, counter assignments, and passenger details. Mixing business attributes into the auth record would couple domain evolution to the auth library.

### Decision

- Better Auth owns identity, credentials, sessions, and verification.
- A domain profile record links to the Better Auth user identifier.
- Staff and passenger concerns are modeled separately.
- Better Auth roles, if present, are not authoritative for business permissions.
- Deactivation revokes sessions and blocks privileged use cases.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Store roles and counter assignment in Better Auth only | Couples authorization policy to the auth library and weakens separation |
| Build custom authentication | Contradicts D-08 and adds security risk |
| Use auth user records as the full passenger record | Mixes identity with booking and privacy concerns; complicates retention |
| One shared profile for staff and passengers | Different lifecycles, fields, and access rules |

### Consequences

**Positive**

- Clear separation between identity and business authority.
- Domain data can evolve without auth migrations.
- Session revocation and profile deactivation can be handled together.

**Negative**

- Two records must be kept consistent.
- A missing profile must be treated as deny, not as an anonymous user.
- Deactivation requires coordination between auth and domain state.

**Mitigations**

- Create the profile as part of staff onboarding.
- Deny privileged actions when the profile is missing or inactive.
- Test deactivation end to end, including session revocation.

### Review trigger

Revisit if Better Auth introduces a first-class organization or role model that changes the integration boundary, or if O-07 requires a substantially different passenger identity model.

---

## ADR-005 — Capability-Based Application RBAC with Resource Scopes and Limits

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-08; FR-050 to FR-052; O-08, O-09 |

### Context

Authentication answers who the user is. It does not answer whether a counter agent may refund 5,000 BDT, whether a supervisor may approve a correction, or whether an administrator may also act as a finance approver. The PRD explicitly separates authentication from authorization.

### Decision

Implement an application-level authorization service with four inputs:

- actor: identity plus trusted staff profile, roles, counter, shift;
- action: a named capability;
- resource: target and scope (own, counter, company);
- constraint: amount, time window, separation of duties, reason code.

Enforcement happens in the application layer. Middleware is a coarse gate; the UI is cosmetic. Deny by default.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Role checks in middleware only | Middleware does not know the resource or amount; easy to bypass via another route |
| UI-only role gating | Trivially bypassed; not a security control |
| Store permissions only in the auth provider | Couples policy to identity and makes fine-grained limits awkward |
| Hard-code limits in handlers | Duplicated, inconsistent, and hard to audit |
| Full ABAC/policy engine | Overkill for the current role set; adds a new dependency and operational surface |

### Consequences

**Positive**

- One place to answer "may this actor do this to this resource?"
- Limits and separation of duties are explicit.
- Denials are auditable.
- The permission catalogue can evolve with O-08.

**Negative**

- More upfront modeling than scattered role checks.
- Every new capability needs a permission and a test.
- Poorly designed scopes can become confusing.

**Mitigations**

- Keep the capability catalogue small and domain-oriented.
- Test the role-by-capability matrix.
- Treat ambiguous limits as deny and route to approval.
- Review the catalogue when O-08 is approved.

### Review trigger

Revisit if policy becomes attribute-heavy or if external policy authoring is required.

---

## ADR-006 — MongoDB Replica Set with Transactions; Primary Reads for Inventory

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-07; NFR-01, NFR-02, NFR-03; A-01 |

### Context

MongoDB is confirmed. The booking invariant spans multiple records in some operations: a multi-seat hold touches several seat aggregates; confirmation touches the booking, seat aggregates, payment, ticket, audit, and outbox. Conditional single-document writes cover the per-seat race, but multi-record consistency requires transactions.

A standalone MongoDB deployment cannot provide multi-document transactions.

### Decision

- Require a replica set or sharded cluster in every environment.
- Use conditional atomic writes for single-document invariants.
- Use multi-document transactions for invariants spanning records.
- Read inventory from the primary for write decisions and use a read concern that reflects committed data.
- Use majority write concern for inventory and financial state.
- Permit secondary reads only for reports that can tolerate staleness.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Standalone MongoDB plus application locks | Locks fail across instances and do not survive crashes; not a correctness guarantee |
| Single-document design for everything | Would create unbounded or hot documents and still need cross-record consistency for bookings and money |
| Switch to a relational database | Contradicts D-07 |
| Event sourcing as the primary model | Adds significant complexity for a portfolio-scale product without a current need |
| Distributed lock service (Redis) as the arbiter | Adds infrastructure and a second failure domain; the database can arbitrate correctly |

### Consequences

**Positive**

- Database-enforced atomicity for both single and multi-record invariants.
- Transactions and conditional writes share one operational model.
- Primary reads avoid stale-write decisions.

**Negative**

- Transaction-capable MongoDB is a hard deployment requirement.
- Transactions add latency and retry behavior.
- Primary reads increase load on the primary.
- Secondary reads can be stale and must not inform sales.

**Mitigations**

- Keep transactions short and external calls outside them.
- Bound retries with backoff and surface conflicts.
- Use read replicas only for tolerant reports.
- Monitor transaction retry rate and primary load.

### Review trigger

Revisit if the database platform cannot provide transactions or if sharding becomes necessary for scale.

---

## ADR-007 — Per-Seat Inventory Aggregate with Conditional Atomic Updates

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-01, D-03, D-04, D-05; FR-016 to FR-023; AC-04 to AC-10; O-04 |

### Context

A seat may be sold repeatedly on one trip for non-overlapping segments. The system must reject overlapping holds and confirmations even under concurrent online and counter traffic. Application-level read-then-write checks are not sufficient.

The design needs a serialization point that:

- expresses the half-open interval rule;
- supports atomic conditional writes;
- keeps document size bounded;
- works with MongoDB transactions;
- supports availability reads and cancellation by booking.

### Decision

Use one **seat-inventory aggregate per trip and seat**. It contains the active and historical reservation intervals for that seat. Each interval records the owning booking attempt, the ordered stop interval, the state (held, confirmed, released), and the hold expiry where applicable.

Every hold and confirmation is a **conditional atomic write** whose predicate requires that no active interval overlaps the requested interval. A held interval is active only while its expiry is in the future. A confirmed interval is always active. Multi-seat operations run in a transaction.

The aggregate is seeded when a trip is published, so a missing aggregate is a fail-closed integrity error rather than a normal create path.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| **Per-leg reservation documents with a unique index** (one document per seat per travel leg) | Strong and index-enforced, but creates capacity × legs documents per trip, makes partial-hold cleanup depend on expiry deletion, and turns a booking into many document operations. Viable alternative if the data stage prefers index-enforced uniqueness. |
| Unique index on origin/destination pair | Does not prevent partial overlap; a unique pair index cannot express interval intersection |
| One trip-level document holding all seats | Creates a hot document, serializes unrelated seats, and risks unbounded size |
| Optimistic version on a trip document | Every seat conflicts with every other; high retry rate on popular trips |
| Distributed lock per seat | Adds a second failure domain; lock loss or expiry can violate the invariant |
| Pure application-level check plus retry | Not a guarantee; fails across instances and under replica staleness |
| Serializable transaction that scans the trip | Correct in principle but expensive and contention-prone; MongoDB transactions do not provide serializable isolation by default |

### Consequences

**Positive**

- The concurrency guarantee is local to one document for a single-seat operation.
- The interval rule is represented directly.
- Document size is bounded by the number of travel legs.
- Availability for a trip is a bounded read of one document per seat.
- Cancellation releases only the owning interval.
- The design works identically for online and counter.

**Negative**

- Every seat state is a separate document; a trip with many seats requires many reads for a map.
- A popular seat still serializes on one document.
- Expired holds require a sweeper for hygiene, even though correctness does not depend on it.
- The aggregate embeds reservation history, so historical growth must be managed.

**Mitigations**

- Seed aggregates at trip publication; keep the document small.
- Sweep expired holds regularly.
- Archive or trim released history per retention policy.
- Process seats in deterministic order for multi-seat transactions.
- Monitor conflict and retry rates; adjust UX rather than weaken the guard.
- Keep the domain interval logic in one pure package with exhaustive tests.

### Why not rely on a unique index alone

A unique index can enforce "one document per seat per leg," but the business interval spans multiple legs. Preventing overlap through uniqueness requires either one document per leg or a derived segment key. A segment key such as origin–destination pair does not catch partial overlap: `[0,2)` and `[1,3)` are different pairs but overlap. The per-seat interval predicate handles this directly.

### Review trigger

Revisit during the data stage if profiling shows the per-seat document is too large or if the team prefers the leg-document unique-index model. Any replacement must preserve the same external invariant and pass the same concurrency tests.

---

## ADR-008 — Idempotency via Keys, Unique Constraints, and Guarded Transitions

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-05; FR-023, FR-045, FR-047; AC-09, AC-10 |

### Context

Users retry. Networks retry. Payment providers retry webhooks. A retry must not create a second booking, a second ticket, or a second refund. In-memory deduplication fails across instances and restarts.

### Decision

Use three complementary mechanisms:

1. **Client idempotency keys** on state-changing requests, scoped to actor and operation, stored durably with the outcome.
2. **Unique constraints** on identifiers that must never duplicate: provider event identifier, booking reference, idempotency key.
3. **Guarded state transitions** so a repeated command cannot move an already-completed record backwards or repeat its effect.

The same key with a different payload is rejected as a conflict. The same key with the same payload returns the stored outcome.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Deduplicate in application memory | Lost on restart and not shared across instances |
| Rely on the UI to disable the button | Does not survive retries, scripts, or multiple tabs |
| Rely on provider retry semantics only | Does not protect client-initiated duplicates or internal retries |
| Make every operation naturally idempotent by overwrite | Not possible for payments, tickets, and refunds without losing history |

### Consequences

**Positive**

- Safe retries across instances and restarts.
- Duplicate provider events are harmless.
- Financial effects are not repeated.

**Negative**

- Idempotency records consume storage and need retention limits.
- A badly scoped key can block a legitimate different request.
- The client must generate and reuse keys correctly.

**Mitigations**

- Define key scope and retention explicitly.
- Return the stored result on replay.
- Reject key reuse with a different payload.
- Test duplicate and conflicting replays.

### Review trigger

Revisit if a provider offers a stronger exactly-once mechanism or if key storage becomes a measured cost.

---

## ADR-009 — Payment Adapter, Signed Webhooks, and Confirmation Separated from Payment Success

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-05; FR-020, FR-026, FR-045, FR-046; O-05, O-06; AC-08 to AC-11 |

### Context

Payment is asynchronous and external. A provider may send duplicate events, delayed events, or forged requests. The business rule is explicit: payment success never confirms a ticket by itself.

### Decision

- Integrate payments through a provider-agnostic adapter.
- Verify webhook signatures on the raw body and enforce replay tolerance.
- Persist each provider event once using its unique identifier.
- Treat a verified success as a trigger for the booking confirmation use case.
- Confirm only through the atomic guard that validates ownership, expiry, trip, overlap, and amount.
- Reconcile pending and inconsistent cases asynchronously.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Confirm directly in the webhook handler | Violates D-05; a forged or buggy callback could issue tickets |
| Trust the browser redirect | Easily spoofed; not proof of payment |
| Poll only, no webhooks | Slower confirmation and more load; weaker UX |
| Provider-specific logic in booking use cases | Couples the domain to one vendor and complicates replacement |
| Store card data for verification | Unnecessary PCI scope and risk |

### Consequences

**Positive**

- Payment success cannot bypass inventory validation.
- Duplicate and forged events are contained.
- Provider replacement is localized to the adapter.
- Reconciliation has a clear queue.

**Negative**

- Confirmation is eventually consistent after payment.
- More states and operational visibility are required.
- Provider limitations may force manual refund steps.

**Mitigations**

- Show an explicit "payment received, confirming" state.
- Poll provider status when webhooks are delayed.
- Alert on pending age and signature failures.
- Keep manual refund queues auditable.

### Review trigger

Revisit when O-05 selects a provider, or if the provider supports a different confirmation model that still preserves D-05.

---

## ADR-010 — Transactional Outbox for Notifications and Asynchronous Effects

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | FR-030, FR-031; O-10, O-17; AC-25 |

### Context

Notifications and other side effects must happen after a booking is committed. Calling a provider inside the transaction would hold a transaction open across a network call and could roll back a confirmed booking because an SMS failed. Publishing after commit without a durable record can lose the event if the process crashes.

### Decision

Write an outbox event in the same transaction as the business change. The worker claims events with a lease, delivers them, records the outcome, and retries with backoff. Handlers are idempotent.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Send inside the transaction | Slow, failure-prone, and can roll back committed business state |
| Fire-and-forget after commit | Events lost on crash; no retry visibility |
| External message broker | Another service to operate for a small system |
| Database triggers | Harder to test and evolve; limited application context |

### Consequences

**Positive**

- No lost notifications after a committed booking.
- Failures are visible and retryable.
- The transaction stays local and short.
- The same pattern supports audit fan-out and reporting events.

**Negative**

- Delivery is eventually consistent.
- The outbox needs cleanup and monitoring.
- Duplicate delivery is possible and must be tolerated.

**Mitigations**

- Idempotent handlers and provider-side deduplication where available.
- Outbox lag and failure alerts.
- Retention and archival policy for processed events.

### Review trigger

Revisit if volume requires a dedicated broker or if multiple consumers need independent subscriptions.

---

## ADR-011 — Server-Side Quote, Versioned Fare Table, and Booking Snapshot

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-01; FR-040 to FR-044; O-03, O-19, O-24; AC-19, AC-20 |

### Context

Fares are segment-based. The price must be consistent across online and counter, resistant to client tampering, stable after booking, and auditable when it changes. The fare method itself is not yet chosen.

### Decision

- Resolve fares server-side from a versioned fare table.
- Support a pricing strategy seam for manual pair fares, distance-based, or formula-based methods (O-03).
- Persist a quote with its inputs, breakdown, amount, currency, and expiry.
- Return an opaque quote reference, never a client-computed price.
- Store an immutable snapshot on the booking.
- Compare the payment amount and currency to the quote at confirmation.
- Use integer minor units and a single defined rounding step.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Client calculates the fare | Trivially tampered with; channels could disagree |
| Read the live fare table at payment time | A fare change mid-checkout would change the charge |
| Store only the final amount | Loses the breakdown needed for refunds, audits, and disputes |
| Use floating-point currency | Rounding drift and equality failures |
| Hard-code fares in code | Violates configurability and auditability |

### Consequences

**Positive**

- Consistent pricing across channels.
- Tamper-resistant and auditable.
- Fare changes do not alter existing bookings.
- Refunds have a stable basis.

**Negative**

- Quote records add storage and expiry handling.
- The pricing strategy remains undecided.
- Effective-date semantics must be confirmed (O-19).

**Mitigations**

- Expire quotes with holds.
- Re-quote rather than silently reprice.
- Keep the strategy behind an interface and test all supported methods.
- Confirm effective-date policy before implementation.

### Review trigger

Revisit when O-03 and O-19 are approved, or if tax and fee rules add a separate pricing stage.

---

## ADR-012 — Leased MongoDB-Backed Worker Jobs, No Separate Broker

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | NFR-08, NFR-13; O-15 |

### Context

The system needs recurring and asynchronous work: hold expiry, outbox delivery, payment reconciliation, refund polling, report snapshots, and archival. A separate message broker or Redis-based queue adds infrastructure and a second consistency domain.

### Decision

Implement jobs as durable records in MongoDB. Workers claim a job by atomically setting a lease with an expiry. The handler runs, records the outcome, and releases or reschedules the job. Multiple workers can run safely.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Redis plus BullMQ | Extra service, extra failure mode, and a second source of job truth |
| Cloud queue service | Vendor lock-in and another integration for a portfolio project |
| Cron process only | No leasing, weak retry visibility, and duplicate runs across instances |
| In-process timers | Lost on restart and duplicated across web instances |

### Consequences

**Positive**

- One datastore for business state and job state.
- Leases prevent duplicate execution.
- Job history is queryable for operations.
- Fewer services to deploy.

**Negative**

- Polling adds database load.
- Lease tuning affects latency and duplicate risk.
- Very high throughput would eventually favor a dedicated broker.

**Mitigations**

- Index pending jobs and use short claim intervals.
- Keep job handlers idempotent.
- Monitor lag, lease expiry, and retry counts.
- Plan extraction if throughput demands it.

### Review trigger

Revisit if job volume, latency, or fan-out exceeds what polling can handle.

---

## ADR-013 — Versioned REST API with Shared Contracts; RSC Calls Services In-Process

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | FR-013 to FR-054; NFR-15 |

### Context

The interactive UI needs a stable communication boundary. Server-rendered pages need fast data access. Future clients may need the same operations. Duplicating shapes between client and server invites drift.

### Decision

- Expose JSON over HTTPS under `/api/v1`.
- Define request and response schemas once in a shared contracts package.
- Use stable error codes and an error envelope.
- Require idempotency keys for state-changing operations.
- Let server components call application services directly; do not make an internal HTTP request.
- Use cursor pagination and bounded page sizes.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| GraphQL | Flexible but adds schema and resolver complexity without a current need |
| tRPC-only | Tight coupling to TypeScript clients; less natural for webhooks and future non-TS clients |
| Internal HTTP from RSC to the API | Extra latency and failure surface for no benefit |
| Unversioned API | Breaking changes become risky |
| Ad-hoc shapes per endpoint | Contract drift and inconsistent validation |

### Consequences

**Positive**

- One contract source for client and server.
- Stable errors and versioning.
- RSC performance without an internal hop.
- Future clients can reuse the API.

**Negative**

- Two invocation paths must be kept behaviorally identical.
- Versioning discipline is required.
- Shared contracts add a build dependency.

**Mitigations**

- Both paths call the same use cases.
- Contract tests and generated types.
- Additive changes preferred; breaking changes require a new version.

### Review trigger

Revisit if a public partner API or a non-TypeScript client becomes a requirement.

---

## ADR-014 — Container Deployment with Managed MongoDB

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-07; NFR-03, NFR-12, NFR-13; A-01, A-04 |

### Context

The system needs reliable background jobs, transactions, and predictable connection behavior. Pure serverless hosting complicates long-running work and transaction retries. A portfolio project also needs deployment to be understandable and affordable.

### Decision

Deploy two containers from one repository:

- web container running the Next.js application;
- worker container running leased jobs.

Use managed MongoDB with transactions, private networking, continuous backup, and monitoring. Put a CDN/WAF and TLS in front. Inject secrets per environment.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Serverless functions for everything | Worker and transaction behavior are awkward; cold starts hurt counter workflows |
| Kubernetes | Operationally heavy for a small product; unnecessary orchestration |
| Single VM with everything | Simple but weaker isolation, deployment, and scaling |
| Self-hosted MongoDB | Backup, failover, and transaction operations become the project's burden |
| Managed platform with no worker separation | Background work would compete with requests or be unreliable |

### Consequences

**Positive**

- Predictable runtime for transactions and jobs.
- Clear separation of web and worker scaling.
- Managed backups and database operations.
- Straightforward local reproduction with containers.

**Negative**

- Two processes to deploy and monitor.
- Container platform and database cost.
- Single-region limits disaster recovery.

**Mitigations**

- Health checks, rolling deploys, and runbooks.
- Restore drills and backup verification.
- Revisit multi-region only if required.

### Review trigger

Revisit if scale, budget, or availability requirements change materially.

---

## ADR-015 — Append-Only Audit Written with the Sensitive Change

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | FR-050; NFR-09; O-15; AC-24 |

### Context

Refunds, voids, corrections, reprints, discounts, fare publishes, trip cancellations, and role changes need evidence. Application logs are operational, high-volume, and not suitable as an audit trail. An audit record written after the fact can be lost if the process crashes.

### Decision

- Record audit events in an append-only collection.
- Write the audit event in the same transaction as the sensitive state change, or via the outbox within that transaction.
- Capture actor, role, counter/shift/device, action, target, time, reason, before/after references, and correlation identifier.
- Deny updates and deletes to audit records at the application and database-role level.
- Keep audit separate from operational logs.
- Treat hash chaining as an optional enhancement pending O-15.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Use application logs as audit | Not durable enough, not access-controlled as evidence, high volume |
| Write audit after commit | Lost on crash; cannot prove the change was audited |
| Allow edits with history | Weakens tamper evidence and complicates investigation |
| Full event sourcing | Broader change than needed for audit requirements |
| Blockchain/external notarization | Disproportionate for the current scope |

### Consequences

**Positive**

- Sensitive changes and evidence commit together.
- Immutable history supports disputes and investigations.
- Access can be permission-scoped.

**Negative**

- Audit writes add transaction work.
- Storage grows continuously.
- Immutability requires careful database permissions.

**Mitigations**

- Minimal necessary fields and references rather than full payloads.
- Retention and archival policy (O-15).
- Separate database role for application writes with no update/delete on audit.

### Review trigger

Revisit if O-15 requires hash chaining, external anchoring, or a specific retention regime.

---

## ADR-016 — Fail-Closed Inventory Health and Server-Enforced Counter Read-Only

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-06; FR-037; NFR-03; O-14; AC-14 |

### Context

D-06 prohibits offline counter selling. If the counter UI merely hides buttons during an outage, a script or a stale tab could still submit a mutation. If the system guesses availability during a database problem, it can double-sell.

### Decision

- Inventory mutations are rejected server-side when inventory state cannot be verified.
- The counter UI enters an explicit read-only state, but the server is the enforcement point.
- No offline queue, handwritten ticket, or deferred confirmation exists.
- Existing confirmed tickets remain valid and displayable where safe.
- Outage details and affected cases are recorded for reconciliation.
- Selling resumes only after inventory is verified again.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| UI-only read-only mode | Bypassable; not a guarantee |
| Offline sales with later sync | Directly violates D-06 and risks double sale |
| Cached availability during outage | Stale data could cause a double sale |
| Queue mutations locally and replay | Conflicts with pooled inventory and D-06 |
| Optimistic sale with later reconciliation | Unacceptable customer and financial risk |

### Consequences

**Positive**

- No channel can sell unverified inventory.
- Outage behavior is consistent across counters.
- Double-sale risk during failure is removed.

**Negative**

- Counters lose selling capability during outages.
- Staff need a manual customer procedure (O-14).
- Some customers may be turned away.

**Mitigations**

- Clear counter messaging and outage runbook.
- Fast health detection and recovery.
- Reconciliation queue for cases already in progress.

### Review trigger

Revisit only if management approves a different outage policy; D-06 would need to change first.

---

## ADR-017 — Real-Database Concurrency and Idempotency Test Suite

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | NFR-01, NFR-02, NFR-08; AC-04 to AC-10 |

### Context

The most important guarantees are concurrency properties. Unit tests with mocks can prove that a function was called; they cannot prove that two simultaneous writes cannot both succeed. A test suite that runs against an in-memory fake will pass while production double-sells.

### Decision

- Run integration and concurrency tests against a real MongoDB replica set in CI.
- Include deterministic and parallel scenarios for holds, confirmations, cancellations, payment callbacks, and retries.
- Assert database state, not only HTTP responses.
- Keep the interval domain tests exhaustive and independent of the database.
- Treat a failing concurrency test as a release blocker.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Mock the repository | Cannot validate atomicity or unique constraints |
| In-memory MongoDB substitute | May not reproduce transaction and write-conflict behavior |
| Manual testing only | Not repeatable and not a regression guard |
| Test only the happy path | Misses the exact failures the architecture exists to prevent |

### Consequences

**Positive**

- The core invariant is continuously verified.
- Regressions are caught before release.
- The tests document expected conflict behavior.

**Negative**

- CI needs a replica set and takes longer.
- Flaky concurrency tests require careful design.
- More infrastructure in the pipeline.

**Mitigations**

- Use ephemeral containers for the database.
- Seed deterministic data and use bounded retries in tests.
- Separate fast domain tests from slower integration suites.
- Quarantine and fix flakiness rather than ignoring it.

### Review trigger

Revisit if the database platform changes or if a new inventory model is proposed.

---

## ADR-018 — No Authoritative Caching of Seat Availability

| Field | Value |
|---|---|
| Status | Proposed for approval |
| Date | 10 December 2026 |
| Related | D-03, D-04; FR-017; NFR-01 |

### Context

Seat availability changes with every hold, confirmation, cancellation, and expiry. Caching it improves read performance but creates a window where two users see the same seat as free. The business cannot tolerate a double sale caused by a cache.

### Decision

- Cache master data and fare versions with explicit version-based invalidation.
- Do not cache seat availability as an authoritative answer.
- A displayed seat map is a snapshot; every hold and confirmation revalidates against the database.
- Short-lived client refresh is allowed for UX, but it never authorizes a write.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Cache the seat map for seconds at the edge | Could show stale availability and mislead users; still requires revalidation, so the cache adds risk without removing work |
| Cache per-trip availability counts | Counts change constantly and can be wrong under concurrency |
| Push updates via websockets instead of revalidation | Improves freshness but still cannot replace the atomic write guard |
| No caching of anything | Unnecessary; master data is stable and safe to cache |

### Consequences

**Positive**

- Availability shown is recent and revalidated.
- No cache invalidation bug can cause a double sale.
- Master data still benefits from caching.

**Negative**

- Seat-map reads hit the database more often.
- Popular trips create read load.

**Mitigations**

- Index by trip and read bounded seat aggregates.
- Cache only stable reference data.
- Rate-limit abusive refreshes.
- Add read replicas only if measured load requires it, never for write decisions.

### Review trigger

Revisit if a real-time availability service can preserve the same atomic guarantee and measured load justifies it.

---

## Summary of Trade-offs

| Trade-off | Why it is acceptable |
|---|---|
| More database work per booking | Correctness of the seat invariant outweighs the cost at expected scale |
| Two deployable processes | Background reliability and transaction behavior require a worker |
| No offline selling | D-06 is explicit; avoiding double sales is more important than outage sales |
| Report staleness on replicas | Non-financial reporting tolerates bounded delay; financial reconciliation does not |
| No availability cache | Prevents cache-induced double sales; master data caching still reduces load |
| Some architectural seams for undecided policy | Allows progress without inventing business rules |
| Manual refund fallback | Provider capability is unknown; a manual queue keeps money accountable |

## Decisions Requiring Approval

1. ADR-001 modular monolith with worker.
2. ADR-002 one Next.js application with three route groups.
3. ADR-003 single shared application layer.
4. ADR-004 Better Auth identity boundary.
5. ADR-005 capability-based RBAC.
6. ADR-006 MongoDB replica set and primary inventory reads.
7. ADR-007 per-seat inventory aggregate.
8. ADR-008 idempotency strategy.
9. ADR-009 payment and confirmation separation.
10. ADR-010 transactional outbox.
11. ADR-011 server-side quote and snapshot.
12. ADR-012 leased MongoDB-backed jobs.
13. ADR-013 REST contracts and in-process RSC calls.
14. ADR-014 container deployment.
15. ADR-015 append-only audit.
16. ADR-016 fail-closed counter behavior.
17. ADR-017 real-database concurrency tests.
18. ADR-018 no authoritative availability cache.

Approval of these ADRs does not approve any open business policy. O-01 to O-24 remain in force.
