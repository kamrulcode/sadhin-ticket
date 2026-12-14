# Database Decision Log
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 04 - Database Decision Log |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Companion documents | `08-MongoDB-Database-Design.md`, `09-Database-Relationship-Diagrams.md`, `10-Database-Indexes-and-Query-Strategy.md` |
| Relationship to Stage 03 | Implements ADR-001 to ADR-018; does not replace them |

### Purpose

This log records the significant **data-model** decisions: what was chosen, what was rejected, why, and what the choice costs. Architecture decisions live in `07-Architecture-Decision-Records.md`. Where a database decision implements an architecture decision, both identifiers are shown.

### Status model

| Status | Meaning |
|---|---|
| **Proposed** | Recommended here; requires approval before implementation |
| **Accepted** | Approved and binding |
| **Superseded** | Replaced by a later DDR; retained for history |
| **Rejected** | Considered and not adopted |

### Constraints that are not open for reversal

- MongoDB (D-07).
- Better Auth for identity (D-08).
- Application-level RBAC (D-08).
- Segment-based fares and inventory (D-01).
- One pooled inventory for both channels (D-03).
- No intentional overbooking (D-04).
- Hold, pay, confirm (D-05).
- No offline counter selling (D-06).
- Per-seat inventory aggregate with conditional atomic updates (ADR-007).

### DDR index

| ID | Decision | Status |
|---|---|---|
| DDR-001 | One seat-inventory document per trip and seat | Proposed |
| DDR-002 | Half-open intervals with integer stop indexes | Proposed |
| DDR-003 | Reservations embedded in the seat aggregate | Proposed |
| DDR-004 | Inventory seeded at trip publication, fail closed if missing | Proposed |
| DDR-005 | Expiry evaluated inside every guard; sweeper is hygiene | Proposed |
| DDR-006 | Transactions for multi-seat holds and confirmation | Proposed |
| DDR-007 | No unique index on origin and destination | Proposed |
| DDR-008 | Passengers and fare snapshot embedded in bookings | Proposed |
| DDR-009 | Tickets are a separate collection | Proposed |
| DDR-010 | Payments, provider events, and refunds are separate collections | Proposed |
| DDR-011 | Durable idempotency records with scoped unique keys | Proposed |
| DDR-012 | Money as integer minor units with explicit currency | Proposed |
| DDR-013 | Business date string plus UTC instants | Proposed |
| DDR-014 | Versioned master data pinned by trips and immutable after sale | Proposed |
| DDR-015 | Fare entries are separate from fare versions | Proposed |
| DDR-016 | Fare quotes are persisted, expiring, and single-use | Proposed |
| DDR-017 | Permission catalogue in code; roles and limits in data | Proposed |
| DDR-018 | One open shift per counter via partial unique index | Proposed, pending O-09 |
| DDR-019 | Append-only audit written in the business transaction | Proposed |
| DDR-020 | Transactional outbox and MongoDB-backed leased jobs | Proposed |
| DDR-021 | TTL only for transient collections | Proposed |
| DDR-022 | Retention classes and trip-scoped inventory archival | Proposed |

---

## DDR-001 - One Seat-Inventory Document per Trip and Seat

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-007, D-01, D-03, D-04, NFR-01, NFR-02 |
| Collections | `seat_inventory` |

### Context

The system must reject overlapping segment sales on the same seat under concurrent online and counter traffic. The check and the write must be one atomic decision.

### Decision

Create exactly one document per `(tripId, seatId)`. That document contains every reservation interval for the seat on that trip. The unique index `(tripId, seatId)` defines identity.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| One document per trip holding all seats | Hot document; unrelated seats serialize; unbounded growth as reservations accumulate |
| One document per reservation, unique on covered legs | Correct, but multiplies records per booking, makes expiry depend on state updates before re-sale, and turns a six-seat hold into twelve or more writes |
| One document per booking | Cannot express two non-overlapping passengers on the same seat; overlap checks would scan bookings |
| Distributed lock per seat plus a plain insert | Adds a second failure domain; lock loss or expiry can violate the invariant; no database proof |
| Application-level check then write | Not atomic across instances; fails the core requirement |

### Rationale

The seat is the natural serialization point. Conflicting operations for the same seat target the same document, and MongoDB evaluates the conditional predicate atomically. No cross-document coordination is needed for a single-seat hold.

### Consequences and trade-offs

- **Positive:** correct by construction; simple failure model; works for both channels.
- **Negative:** a busy seat still serializes; a seat map requires one read per seat document; reservation history accumulates inside the document.
- **Mitigation:** seed at publish, keep active intervals bounded by legs, sweep expired holds, archive with the trip.

### Review trigger

Revisit if the aggregate approaches the growth threshold in `08` §7.13, or if a future requirement needs seat-level state that is not reservation-based.

---

## DDR-002 - Half-Open Intervals with Integer Stop Indexes

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | D-01, FR-013 to FR-023, AC-04 to AC-07 |
| Collections | `seat_inventory`, `trips`, `routes`, `fare_entries` |

### Context

A journey is defined by an origin and destination stop. The overlap rule must be unambiguous at boundaries.

### Decision

- Store `originIndex` and `destinationIndex` as integers from the trip's pinned stop sequence.
- Use the half-open interval `[originIndex, destinationIndex)`.
- Two intervals overlap when `a.originIndex < b.destinationIndex AND a.destinationIndex > b.originIndex`.
- Adjacent intervals that share a boundary stop do not overlap.
- Origin must be strictly less than destination.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Closed intervals `[start, end]` | Would make adjacent journeys conflict at the shared stop, blocking legal re-sale |
| Stop codes or names as the interval | Not ordered; requires a lookup on every comparison |
| Distance in kilometres | Loses stop-boundary semantics and is harder to validate |
| Bitmask of covered legs | Compact but opaque, harder to audit, and awkward as a query predicate |

### Rationale

Half-open integer intervals match the business examples exactly, are compact, indexable, and expressible in one MongoDB predicate. The same arithmetic is used for fares and reporting, so there is one definition of a segment.

### Consequences and trade-offs

- **Positive:** boundary-correct, small, auditable, directly queryable.
- **Negative:** the stop sequence must be stable for the trip's life; a route change requires a new trip.
- **Mitigation:** trips pin `routeVersion` and `stopTimes`; inventory stores `routeVersion` and `stopCount` for sanity checks.

### Review trigger

Revisit only if the business introduces loop routes or open-ended passes that cannot be expressed as a single interval.

---

## DDR-003 - Reservations Embedded in the Seat Aggregate

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-007, DDR-001, DDR-007 |
| Collections | `seat_inventory` |

### Context

Reservations need to be compared and updated together with the seat document.

### Decision

Embed reservations as an array inside `seat_inventory`. Each element is a self-contained interval with its own `reservationId`, owner, status, expiry, and financial reference.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Separate `seat_reservations` collection | The overlap predicate would need a multi-document read or transaction; the write would no longer be decided by one document |
| Per-leg documents | More writes per booking and a different expiry model |
| Reservation array inside `bookings` | A booking spans seats; overlap is per seat, so this is the wrong owner |
| Event-sourced reservation log | Adds projection complexity for no current requirement |

### Rationale

Embedding is what makes the atomic guard possible. It also keeps reservation and seat state consistent without a transaction for a single seat.

### Consequences and trade-offs

- **Positive:** one read for availability, one write for a hold, one predicate for overlap.
- **Negative:** history accumulates in the document; the array must never be indexed wholesale.
- **Mitigation:** growth guard, sweeper, archival, minimal closed-entry fields.

### Review trigger

Revisit if reservation history must be queried independently at scale, which would justify a separate archive.

---

## DDR-004 - Inventory Seeded at Trip Publication, Fail Closed If Missing

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-007, ADR-016, NFR-03, O-20 |
| Collections | `trips`, `seat_inventory` |

### Context

A hold can only be atomic if the seat document exists. Creating it lazily during a sale would introduce a race between "check existence" and "create", and a missing document could be mistaken for available inventory.

### Decision

- When a trip is published, create one inventory document per sellable seat.
- Use `insertMany` with `ordered: false` and the unique `(tripId, seatId)` index, making the operation idempotent.
- Open sales only after a count check confirms `seatCount` documents.
- A missing document during hold or confirmation is `INVENTORY_UNAVAILABLE`; the system never creates it on demand.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Lazy creation on first hold | Race between existence check and insert; partial inventory is hard to detect |
| Upsert on hold | An upsert could mask a corrupted trip or a missing seat |
| Derive availability from bookings only | No per-seat serialization point; overlap check would scan bookings |
| Seed at first search | Search is a read path; it must not mutate inventory |

### Rationale

Seeding makes inventory existence a publish-time invariant. A missing document then means something is genuinely wrong, which is exactly when the system should refuse to sell.

### Consequences and trade-offs

- **Positive:** no lazy-create race; easy completeness check; idempotent re-seed after a partial failure.
- **Negative:** publish must create many documents; a failed publish needs cleanup or re-run.
- **Mitigation:** idempotent seeding, count verification, and a publish status that stays closed until complete.

### Review trigger

Revisit if a trip can be published before its layout is final, which would require a controlled inventory migration.

---

## DDR-005 - Expiry Evaluated Inside Every Guard; Sweeper Is Hygiene

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | D-05, ADR-007, A-15, O-04 |
| Collections | `seat_inventory`, `bookings` |

### Context

Holds expire. A payment may arrive after expiry. The system must not confirm an expired hold, and it must not wait for a background job to free the seat.

### Decision

- An interval is active when `status = "confirmed"` or `status = "held"` with `expiresAt > now`.
- Every availability, hold, and confirmation predicate evaluates `expiresAt > now` against server time.
- A worker marks stale holds `expired` for hygiene and reporting.
- TTL deletion is never used for holds.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| TTL index on `expiresAt` to delete holds | Deletion lag is variable; a seat could remain blocked after expiry or a deleted hold could lose evidence |
| Sweeper-only expiry | A late sweeper would block legitimate sales or, worse, allow stale confirmation |
| Client-supplied expiry | Untrusted and trivially manipulated |
| Status change on a timer per hold | Does not scale and still races with confirmation |

### Rationale

Time-based validity belongs in the same predicate that decides the write. This makes correctness independent of worker health and gives the same answer under retries.

### Consequences and trade-offs

- **Positive:** no TTL correctness dependency; immediate re-sale after expiry; late payment cannot revive a hold.
- **Negative:** predicates are slightly more complex; expired entries remain until swept.
- **Mitigation:** the sweeper keeps documents tidy, and `activeCount` supports monitoring.

### Review trigger

Revisit only if an approved hold-extension policy (O-04) requires a different expiry model.

---

## DDR-006 - Transactions for Multi-Seat Holds and Confirmation

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-006, ADR-007, NFR-01, NFR-02, A-01 |
| Collections | `bookings`, `seat_inventory`, `payments`, `tickets`, `audit_events`, `outbox_events` |

### Context

Some invariants span documents: a multi-seat booking must hold every seat or none, and confirmation must change the booking, seats, payment, tickets, audit, and outbox together.

### Decision

- Single-seat hold: one conditional update; no multi-document transaction required.
- Multi-seat hold: one transaction over the booking attempt and every selected seat, with seats processed in deterministic order.
- Confirmation: one transaction over booking, seats, payment usage, tickets, audit, and outbox.
- Cancellation: one transaction over booking, seats, refund obligation, audit, and outbox.
- Transactions use snapshot read concern and majority write concern.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Sequential independent writes plus compensation | A crash between writes leaves a partial hold or a ticket without a confirmed seat |
| All operations as single-document writes | Impossible across the required records |
| Saga with external coordinator | Adds a service and failure mode for a local invariant |
| Two-phase commit outside MongoDB | Not supported by the platform and unnecessary |

### Rationale

MongoDB transactions provide the required all-or-nothing boundary inside one database. They are short because no external call is inside them.

### Consequences and trade-offs

- **Positive:** no partial holds or partial confirmations; one commit point.
- **Negative:** transactions require a replica set and add latency; conflicts must be retried.
- **Mitigation:** bounded retry, deterministic ordering, short bodies, and real-database concurrency tests.

### Review trigger

Revisit if a future requirement spans an external system that cannot participate in the transaction; that would need an explicit saga.

---

## DDR-007 - No Unique Index on Origin and Destination

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-007, DDR-001, DDR-003 |
| Collections | `seat_inventory` |

### Context

A tempting shortcut is a unique index on `(tripId, seatId, originIndex, destinationIndex)`.

### Decision

Do not use such an index as the overlap defence. The overlap guarantee is the conditional predicate `originIndex < requestedDestination AND destinationIndex > requestedOrigin` combined with active-state checks.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Unique on the origin/destination pair | Blocks only identical intervals; `[0,2)` and `[1,3)` are different keys but overlap |
| Unique on every covered leg in an array | Requires a per-reservation or per-leg document model and still needs expiry state handling |
| Check constraint or validator expression | MongoDB validators cannot express cross-document interval exclusion |
| Application check plus unique pair | Leaves the partial-overlap race open |

### Rationale

Uniqueness is equality; overlap is a range relationship. The predicate is the only mechanism in this design that expresses both interval intersection and atomic enforcement on the aggregate.

### Consequences and trade-offs

- **Positive:** correct for all partial overlaps, including nested and full-route intervals.
- **Negative:** the database cannot show the rule as an index; it must be tested.
- **Mitigation:** exhaustive domain tests, concurrency tests, and a documented proof in `08` §7.12.

### Review trigger

Revisit only if the team adopts the per-leg unique-document model; the external invariant and tests must remain identical.

---

## DDR-008 - Passengers and Fare Snapshot Embedded in Bookings

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | FR-024, FR-025, FR-041, ADR-011, O-07, O-16 |
| Collections | `bookings` |

### Context

A booking is a commercial record: who travelled, on which segment, on which seats, at what price. It is read together on retrieval, manifests, cancellation, and refund.

### Decision

Embed the passenger array, segment, trip snapshot, and fare snapshot inside the booking. Reference tickets, payments, and refunds.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Separate `passengers` collection | Requires joins on every retrieval; risks orphaned passengers; adds no independent lifecycle |
| Separate `booking_fares` collection | The snapshot is read with the booking and must be immutable; splitting it invites drift |
| Reference live trip and fare documents | Historical bookings would change when master data or fares change |
| Store only the total amount | Loses the breakdown needed for refunds, disputes, and audit |

### Rationale

The embedded parts are bounded, immutable after confirmation, and always read as a unit. Referenced parts have their own identity, constraints, and lifecycle.

### Consequences and trade-offs

- **Positive:** one read for retrieval and manifest; stable history; clear ownership.
- **Negative:** party size must be bounded; a very large group booking would enlarge the document.
- **Mitigation:** O-16 sets a maximum; validation rejects an oversized party.

### Review trigger

Revisit if group bookings become a first-class product with hundreds of passengers.

---

## DDR-009 - Tickets Are a Separate Collection

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | FR-027, FR-035, FR-050, O-10, O-12 |
| Collections | `tickets`, `bookings` |

### Context

Each passenger has a ticket that can be printed, reprinted, voided, and later validated. The booking is the financial and commercial parent.

### Decision

Create one ticket document per passenger, with unique `ticketNumber`, unique `(bookingId, passengerId)`, and a stored QR hash. Do not embed tickets in the booking.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Embed tickets in the booking passenger array | No independent unique constraint, no clean ticket lifecycle, and ticket validation events would grow the booking |
| One ticket per booking covering all passengers | Cannot void or reprint one passenger independently |
| Reuse the booking PNR as the ticket | Loses per-passenger identity and print artifacts |
| Store the raw QR token | A database leak would expose usable tokens |

### Rationale

A ticket has its own lifecycle and identifiers. Separating it gives clean uniqueness, void history, and a future attachment point for validation without touching the booking shape.

### Consequences and trade-offs

- **Positive:** one ticket per passenger is enforceable; void and reprint are explicit; QR is stored hashed.
- **Negative:** confirmation writes N ticket documents; retrieval needs a second query or a bounded `$in`.
- **Mitigation:** tickets are inserted in the confirmation transaction and indexed by `bookingId`.

### Review trigger

Revisit if O-12 introduces boarding validation with a different artifact model.

---

## DDR-010 - Payments, Provider Events, and Refunds Are Separate Collections

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | FR-045 to FR-047, ADR-009, O-05, O-06 |
| Collections | `payments`, `payment_events`, `refunds` |

### Context

Money state has three different concerns: the attempt, what the provider reported, and what must be given back. Duplicate callbacks and double captures are the primary risks.

### Decision

- `payments`: one document per attempt, with normalized state and guard fields.
- `payment_events`: one immutable document per provider event, unique on `(provider, eventId)`.
- `refunds`: one document per refund obligation, with approval and execution state.
- A **proposed partial unique index** on `payments` allows at most one `succeeded` payment per booking.
- A refund increments `payments.refundedAmountMinor` only while the total stays within the captured amount.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Embed payment attempts in the booking | Attempt history grows, provider references need unique constraints, and reconciliation queries become awkward |
| One payment document updated by every event | Loses event evidence and makes duplicate detection dependent on application logic |
| Refund as a negative payment | Blurs capture and reversal, complicates reporting, and weakens the balance guard |
| Trust provider idempotency only | Does not protect client retries or internal duplicate processing |

### Rationale

Each concern gets its own identity and constraint. Duplicate detection is a database guarantee, not a convention.

### Consequences and trade-offs

- **Positive:** duplicate events and double capture are blocked; refunds have an auditable trail; reconciliation is queryable.
- **Negative:** more documents and a multi-collection confirmation transaction.
- **Mitigation:** short transactions, unique indexes, and a reconciliation queue.

### Review trigger

Revisit if the approved provider supports a stronger settlement model that changes the meaning of an attempt.

---

## DDR-011 - Durable Idempotency Records with Scoped Unique Keys

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-008, FR-023, NFR-08 |
| Collections | `idempotency_records` |

### Context

Clients, networks, and workers retry. A retry must not create a second booking, payment, ticket, or refund.

### Decision

Store one record per `(actorId, operation, key)` with a request hash, outcome, and resource reference. Replay with the same hash returns the stored outcome; a different hash is rejected. Records expire after a bounded replay window.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| In-memory deduplication | Lost on restart and not shared across instances |
| UI button disabling | Does not survive scripts, tabs, or retries |
| Rely on unique business identifiers alone | Does not cover operations whose identity is client-generated |
| No idempotency records, only guarded states | Some operations have side effects before a state change, such as provider intent creation |

### Rationale

The record is the only durable, cross-instance memory of an attempted operation. It complements unique constraints and guarded transitions rather than replacing them.

### Consequences and trade-offs

- **Positive:** safe retries; consistent responses; no duplicate side effects.
- **Negative:** storage and a retention window; a stuck `in_progress` record needs takeover handling.
- **Mitigation:** TTL after the window, `lockedUntil`, and an explicit conflict error for hash mismatch.

### Review trigger

Revisit if the provider or platform offers a stronger exactly-once primitive.

---

## DDR-012 - Money as Integer Minor Units with Explicit Currency

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-011, FR-042, NFR-15, O-11 |
| Collections | all financial collections |

### Context

Fares are summed, discounted, refunded, and compared to provider amounts. Binary floating point produces drift and equality failures.

### Decision

Store every amount as `{amountMinor: <integer>, currency: "<ISO-4217>"}`. Round once at a defined step. Compare amounts as integers. Never store a float for money.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| BSON `double` | Rounding drift and unreliable equality |
| BSON `Decimal128` | Correct but heavier and easy to mix accidentally with doubles; integer minor units are simpler for BDT |
| String amounts | Lexicographic and arithmetic hazards |
| Store only major units | Cannot represent paisa reliably |

### Rationale

Integer minor units are exact, compact, and directly comparable. A single rounding step keeps display and charge consistent.

### Consequences and trade-offs

- **Positive:** exact arithmetic; reliable comparisons; simple provider matching.
- **Negative:** every boundary must convert consistently; currency must travel with the amount.
- **Mitigation:** shared money type in the domain package; validation rejects floats; tests cover rounding.

### Review trigger

Revisit if a currency with non-standard minor units or multi-currency settlement is approved.

---

## DDR-013 - Business Date String Plus UTC Instants

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | O-11, NFR-11 |
| Collections | `trips`, `bookings`, `fare_versions`, `shifts` |

### Context

A trip belongs to a local operating day, while expiry, audit, and provider events are instants. Storing only a UTC timestamp makes "trips on 15 December" ambiguous around midnight.

### Decision

- `serviceDate` is a `YYYY-MM-DD` string in the company time zone.
- Operational instants (`departureAt`, `expiresAt`, `occurredAt`, `openedAt`) are UTC `Date`.
- The company time zone is stored once in `company_settings` and applied at the boundary.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Store only UTC and derive the local date | Depends on a time-zone lookup at query time and shifts if the zone or rule changes |
| Store only local timestamps | Breaks comparison across services and daylight-saving boundaries |
| Store both a date and an offset on every record | Duplicated and inconsistent |

### Rationale

The business date is a first-class search key; instants are first-class for ordering and expiry. Separating them removes ambiguity without losing precision.

### Consequences and trade-offs

- **Positive:** unambiguous daily queries; correct expiry comparisons; time-zone change is a configuration decision.
- **Negative:** two representations must be kept consistent at write time.
- **Mitigation:** derive `serviceDate` once at trip creation and validate it against `departureAt` in the company zone.

### Review trigger

Revisit if the company operates across multiple time zones.

---

## DDR-014 - Versioned Master Data Pinned by Trips and Immutable After Sale

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | FR-002, FR-005, FR-010, O-02, O-20 |
| Collections | `routes`, `seat_layouts`, `buses`, `trips`, `fare_versions` |

### Context

Routes, layouts, buses, and fares change. Historical bookings and tickets must not change with them.

### Decision

- Master records are versioned and published.
- A trip pins `routeId` + `routeVersion`, `layoutId` + `layoutVersion`, and `busId`.
- Stop names, bus registration, and departure time are snapshotted into the trip and booking.
- Once a trip has a confirmed booking, its route version, layout version, bus, and stop times are immutable.
- A change requires a new version and, for a live trip, the controlled workflow in O-20.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Mutable master data with historical reconstruction | Reconstruction is unreliable and often impossible after edits |
| Copy the entire route into every trip | Duplicates large documents and creates divergence |
| Reference "latest" route at read time | A later edit silently changes history |

### Rationale

Versioning plus snapshotting gives stable history and a clear audit boundary. The trip is the point where a version becomes operational.

### Consequences and trade-offs

- **Positive:** historical accuracy; safe edits; auditable changes.
- **Negative:** more documents; publish and migration workflows are stricter.
- **Mitigation:** clear publish validation and an explicit change workflow.

### Review trigger

Revisit if O-20 approves a controlled in-place bus or layout swap with passenger remediation.

---

## DDR-015 - Fare Entries Are Separate from Fare Versions

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | FR-040, ADR-011, O-03, O-24 |
| Collections | `fare_versions`, `fare_entries` |

### Context

A fare table contains one amount for every ordered stop pair and passenger category. It is validated for completeness, queried by pair, and versioned as a unit.

### Decision

Keep the version header in `fare_versions` and one document per pair and category in `fare_entries`, unique on `(fareVersionId, originIndex, destinationIndex, categoryCode)`.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Embed all entries in the version document | A large, frequently rewritten document; hard to index by pair; risks the 16 MB limit as pairs and categories grow |
| One collection with a version field and no header | No clean publish state, effective dates, or approval record |
| Store a triangular matrix | Awkward to validate and query, and does not extend to categories |
| Compute fares from distance only | The pricing method is open (O-03) and must remain pluggable |

### Rationale

Separation supports per-pair lookup, completeness validation, independent indexing, and a small header document. It also keeps every pricing method representable.

### Consequences and trade-offs

- **Positive:** queryable, validatable, versioned, and scalable in pair count.
- **Negative:** publish writes many documents; a transaction or staged status is needed to avoid a half-published table.
- **Mitigation:** publish as `draft`, insert and verify entry count, then atomically set `published`.

### Review trigger

Revisit if O-03 chooses a purely formula-based method with no pair table.

---

## DDR-016 - Fare Quotes Are Persisted, Expiring, and Single-Use

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-011, FR-041, FR-042, O-19 |
| Collections | `fare_quotes`, `bookings` |

### Context

The client must never supply a price. The server must prove which fare version, segment, seats, and breakdown produced the amount that is later paid.

### Decision

Persist a quote with an opaque `quoteRef`, the fare version, the interval, the seat list, the breakdown, the total, and an expiry. Consumption is a conditional update that sets `consumedByBookingId` once. The confirmation transaction compares the booking snapshot, the quote, and the payment amount.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Signed price token only, no stored quote | Cannot re-verify the breakdown or seat selection; revocation is awkward |
| Recompute the fare at payment time | A fare change mid-checkout would change the charge |
| Store the quote only in the client session | Lost on restart, not auditable, and tamperable |
| Make quotes permanent | Storage growth and ambiguity about which price is current |

### Rationale

A stored, expiring, single-use quote is both a pricing receipt and a tamper defence. It cleanly separates quote validity from hold validity while allowing them to share an expiry policy.

### Consequences and trade-offs

- **Positive:** reproducible pricing; client cannot invent an amount; consumption is atomic.
- **Negative:** extra writes and a retention choice.
- **Mitigation:** TTL after the replay window; correctness from status and expiry, not deletion.

### Review trigger

Revisit if O-19 requires quotes to remain valid across a fare-version change in a way the current expiry model cannot express.

---

## DDR-017 - Permission Catalogue in Code; Roles and Limits in Data

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-005, D-08, O-08 |
| Collections | `roles`, `staff_profiles` |

### Context

Capabilities must be stable, testable, and impossible to invent at runtime. Role composition and monetary limits must be configurable without a deployment.

### Decision

- The list of valid capabilities is code-defined and version-controlled.
- `roles` stores a role's name, capability subset, scope, and limits.
- `staff_profiles.roleCodes` references roles by stable code.
- Unknown capabilities are rejected at startup and at role write time.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Fully data-driven permission catalogue | An administrator could create a capability no code enforces, creating false confidence |
| Fully code-defined roles | Every limit change would need a release |
| Permissions embedded per staff member | Duplication, drift, and hard-to-audit authority |
| Auth-provider roles only | Couples authorization to identity and cannot express limits |

### Rationale

Code owns the vocabulary; data owns the assignment. This keeps the security surface finite while allowing operational flexibility.

### Consequences and trade-offs

- **Positive:** no phantom permissions; testable catalogue; configurable limits.
- **Negative:** adding a capability needs a code change; role edits need validation.
- **Mitigation:** a startup check and an integration test that every catalogue entry is enforced.

### Review trigger

Revisit if policy authoring moves to non-developers and requires a stricter policy engine.

---

## DDR-018 - One Open Shift per Counter via Partial Unique Index

| Field | Value |
|---|---|
| Status | Proposed, pending O-09 |
| Date | 10 December 2026 |
| Related | FR-032, FR-039, O-09, AC-13 |
| Collections | `shifts` |

### Context

Shift and cash accountability require an unambiguous active shift per counter.

### Decision

Create a partial unique index on `{counterId: 1}` with filter `{status: "open"}`. Closing a shift leaves the index, so historical shifts repeat normally.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Unique on `(counterId, openedAt)` | Prevents duplicate timestamps but not two open shifts |
| Application-only check | Two agents could open simultaneously |
| A separate `active_shift` pointer on the counter | Two documents to keep consistent; a crash could orphan the pointer |
| No constraint, allow shared shifts | Depends on O-09; not the recommended default |

### Rationale

The partial index expresses the exact business rule and is enforced by the database. It is small because only open shifts are indexed.

### Consequences and trade-offs

- **Positive:** impossible to have two open shifts under the default model.
- **Negative:** a shared-counter model would require dropping or changing the index.
- **Mitigation:** treat the index as a policy-coupled constraint and review it when O-09 is approved.

### Review trigger

O-09 approval, or any move to shared counters or multiple drawers per counter.

---

## DDR-019 - Append-Only Audit Written in the Business Transaction

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-015, FR-050, NFR-09, O-15 |
| Collections | `audit_events` |

### Context

Sensitive actions and their evidence must not diverge. A separate log written after commit can be lost, and application logs are not suitable evidence.

### Decision

Write the audit event in the same transaction as the business change, or through the outbox within that transaction. The application database role cannot update or delete audit documents. Denied sensitive attempts are recorded too.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Application log as audit | Not durable or access-controlled as evidence; high volume |
| Audit after commit | A crash loses the evidence while the change remains |
| Mutable audit with history | Weakens tamper evidence |
| External audit service only | Adds a dependency and a distributed consistency problem |

### Rationale

Same-transaction audit makes "the change happened" and "the change was recorded" a single fact. Database permissions make tampering harder than application discipline alone.

### Consequences and trade-offs

- **Positive:** complete evidence; denied attempts visible; immutable by role.
- **Negative:** every sensitive write pays the audit cost; storage grows forever.
- **Mitigation:** minimal fields, bounded changes, retention policy (O-15), optional hash chain (AQ-16).

### Review trigger

If O-15 or AQ-16 mandates a specific tamper-evidence or archival regime.

---

## DDR-020 - Transactional Outbox and MongoDB-Backed Leased Jobs

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-010, ADR-012, NFR-08, NFR-13 |
| Collections | `outbox_events`, `jobs`, `notifications` |

### Context

Notifications and reconciliation must happen after commit, survive a crash, and avoid a second broker.

### Decision

- Commit an outbox event in the same transaction as the business change.
- Workers claim events and jobs with an atomic lease.
- Handlers are idempotent; at-least-once delivery is assumed.
- No external broker or Redis queue.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| Send inside the transaction | Slow and failure-prone; a failed SMS could roll back a ticket |
| Fire-and-forget after commit | Lost on crash; no retry visibility |
| Redis or a cloud queue | A second service and a second source of truth for a small system |
| Database triggers | Harder to test, version, and attribute to an actor |

### Rationale

One datastore for business state and work state keeps the operational model small. Leases make multiple workers safe without a broker.

### Consequences and trade-offs

- **Positive:** no lost side effects; visible backlog; fewer services.
- **Negative:** polling load; lease tuning; eventual consistency.
- **Mitigation:** short poll intervals, indexed claim paths, backlog alerts, idempotent handlers.

### Review trigger

If job volume or fan-out exceeds what polling can serve, or if multiple independent consumers are required.

---

## DDR-021 - TTL Only for Transient Collections

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | ADR-007, NFR-18, O-15 |
| Collections | `fare_quotes`, `idempotency_records`; never financial or audit collections |

### Context

TTL indexes are convenient but imprecise. Using them for holds or financial records would make correctness depend on a background monitor.

### Decision

TTL is allowed only on transient collections where deletion is housekeeping: expired quotes and old idempotency records. Every business rule that depends on time is enforced in a write predicate or a guarded state transition.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| TTL on `seat_inventory.reservations` | Deletion lag and loss of evidence; cannot be trusted for availability |
| TTL on payments or audit | Destroys financial and audit evidence |
| No TTL anywhere | Unnecessary storage growth for quotes and idempotency records |
| Scheduled purge for everything | Useful for retention, but not a substitute for a correctness guard |

### Rationale

This separates "data we may delete eventually" from "data whose absence changes a business decision".

### Consequences and trade-offs

- **Positive:** no correctness dependency on the TTL monitor; bounded transient storage.
- **Negative:** expired quotes may linger briefly; the replay window must be long enough.
- **Mitigation:** status and expiry checks at use; documented window.

### Review trigger

If a new collection is proposed with TTL, it must pass this rule before approval.

---

## DDR-022 - Retention Classes and Trip-Scoped Inventory Archival

| Field | Value |
|---|---|
| Status | Proposed |
| Date | 10 December 2026 |
| Related | NFR-18, O-15, AQ-10 |
| Collections | all |

### Context

Financial records, audit evidence, operational messages, and transient quotes have different legal and operational lifetimes. Without classes, retention becomes ad hoc.

### Decision

Assign every collection one of R1 financial, R2 audit, R3 operational, R4 reference, or R5 transient. Archive inventory with its trip after completion and the dispute window. Never purge financial or audit records before O-15 is approved. Purging is a privileged, audited job with a dry-run.

### Alternatives considered

| Alternative | Why not chosen |
|---|---|
| One retention period for everything | Either destroys required evidence or keeps transient data forever |
| Delete on trip completion | Destroys dispute evidence and financial traceability |
| Keep everything forever | Unbounded cost and privacy exposure |
| Rely on TTL | Imprecise and unsuitable for legal retention |

### Rationale

Classes make retention reviewable and let each collection follow the obligation that actually applies to it.

### Consequences and trade-offs

- **Positive:** clear policy surface; bounded hot data; audit and finance preserved.
- **Negative:** requires an operational archival process and legal input.
- **Mitigation:** no purge at launch, dry-run and manifest, legal hold flag.

### Review trigger

O-15 approval, or any statutory retention requirement.

---

## Rejected and Deferred Data-Model Options

| Option | Disposition | Reason |
|---|---|---|
| Separate `seat_reservations` collection | Rejected | Breaks the single-document atomic overlap guarantee |
| Unique index on origin/destination as the overlap defence | Rejected | Cannot prevent partial overlap |
| One trip document holding all seats | Rejected | Hot document and unbounded growth |
| Embedding tickets in bookings | Rejected | No independent lifecycle or uniqueness |
| Embedding payment attempts in bookings | Rejected | Unbounded history and weak duplicate detection |
| Mutable published routes, layouts, or fares | Rejected | Rewrites history |
| Shared counter with multiple open shifts | Deferred to O-09 | Requires dropping the partial unique index |
| `schedule_templates` | Deferred | Recurrence is out of confirmed scope |
| `ticket_validation_events` | Deferred to O-12 | Boarding validation is undecided |
| `report_snapshots` | Deferred to O-22 | Report catalogue and export format are undecided |
| Separate `cancellations` collection | Rejected | Duplicates booking state and refund records |
| `permissions` collection | Rejected | Capability catalogue must be code-defined |
| Client-calculated fares | Rejected | Trivially tampered and channel-inconsistent |
| Offline counter sale queue | Rejected | Violates D-06 and risks double sale |
| TTL as hold expiry | Rejected | Correctness cannot depend on deletion timing |
| Sharding at launch | Deferred | Not justified by expected scale; would constrain unique indexes |

---

## Decision Traceability

| DDR | Architecture decision | Open items |
|---|---|---|
| DDR-001, DDR-002, DDR-003, DDR-007 | ADR-007 | O-04 |
| DDR-004 | ADR-007, ADR-016 | O-20 |
| DDR-005 | ADR-007, A-15 | O-04 |
| DDR-006 | ADR-006, ADR-007 | A-01 |
| DDR-008 | ADR-011 | O-07, O-16, O-24 |
| DDR-009 | ADR-011 | O-10, O-12 |
| DDR-010 | ADR-008, ADR-009 | O-05, O-06 |
| DDR-011 | ADR-008 | - |
| DDR-012 | ADR-011 | O-11 |
| DDR-013 | ADR-011 | O-11 |
| DDR-014 | ADR-007 | O-02, O-20 |
| DDR-015 | ADR-011 | O-03, O-24 |
| DDR-016 | ADR-011 | O-19 |
| DDR-017 | ADR-005 | O-08 |
| DDR-018 | ADR-005, ADR-016 | O-09 |
| DDR-019 | ADR-015 | O-15 |
| DDR-020 | ADR-010, ADR-012 | O-17 |
| DDR-021 | ADR-007 | O-15 |
| DDR-022 | ADR-015 | O-15, AQ-10 |

---

## Approval Checklist

| # | Decision to approve | Related |
|---|---|---|
| 1 | One seat-inventory document per trip and seat | DDR-001 |
| 2 | Half-open integer intervals and the overlap predicate | DDR-002 |
| 3 | Embedded reservations | DDR-003 |
| 4 | Inventory seeded at publication and fail-closed on gaps | DDR-004 |
| 5 | Expiry inside guards; sweeper as hygiene | DDR-005 |
| 6 | Transaction boundaries for multi-seat and confirmation | DDR-006 |
| 7 | No unique origin/destination index as the overlap defence | DDR-007 |
| 8 | Embedded passengers and fare snapshot | DDR-008 |
| 9 | Separate tickets, payments, provider events, and refunds | DDR-009, DDR-010 |
| 10 | Durable idempotency records | DDR-011 |
| 11 | Integer minor-unit money | DDR-012 |
| 12 | Business date string plus UTC instants | DDR-013 |
| 13 | Versioned master data and immutability after sale | DDR-014 |
| 14 | Separate fare entries and persisted quotes | DDR-015, DDR-016 |
| 15 | Code permission catalogue with data roles and limits | DDR-017 |
| 16 | Partial unique open shift, subject to O-09 | DDR-018 |
| 17 | Append-only audit in the business transaction | DDR-019 |
| 18 | Outbox and leased jobs | DDR-020 |
| 19 | TTL only on transient collections | DDR-021 |
| 20 | Retention classes and inventory archival | DDR-022 |
| 21 | Every rejected or deferred option stays rejected or deferred | Rejected table |

Approval of this log does not approve any open business policy. O-01 to O-24, A-01 to A-16, and AQ-01 to AQ-18 remain in force.

