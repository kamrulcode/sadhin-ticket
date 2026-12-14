# MongoDB Database Design
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 04 - MongoDB Database Design |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Database | MongoDB replica set with transactions (D-07, A-01) |
| Business baseline | Stage 01 v0.4; Stage 02 PRD, user stories, open decisions |
| Architecture baseline | Stage 03 system architecture; ADR-001 to ADR-018 |
| Scope | Collections, fields, relationships, embedding, validation, indexes, unique constraints, lifecycle, state machines, integrity |
| Not in scope | Application code, API contracts, UI, deployment manifests, migration scripts |

### Source hierarchy

1. `Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx` - confirmed decisions D-01 to D-08.
2. `02-Product-Requirements-Document.md` - FR-001 to FR-054, NFR-01 to NFR-18, AC-01 to AC-28.
3. `03-User-Stories.md` - US-001 to US-058.
4. `04-Open-Decisions.md` - unresolved business policy O-01 to O-24.
5. `05-System-Architecture.md`, `06-Architecture-Diagrams.md`, `07-Architecture-Decision-Records.md` - architecture and ADR-001 to ADR-018.
6. `Bus_Ticket_System_Flow_Diagram.md` - booking, overlap, outage, and lifecycle flows.
7. `PRODUCT-DISCOVERY.md` v0.3 - historical only; superseded by v0.4.

### Design constraints that are not open for reversal

| Constraint | Source | Consequence for this design |
|---|---|---|
| MongoDB is the database | D-07 | No relational alternative is proposed |
| Segment-based fares and inventory | D-01 | Inventory records half-open journey intervals, not whole-trip flags |
| One pooled inventory for online and counter | D-03 | No channel-specific collection, quota, or reservation pool |
| No intentional overbooking | D-04 | The write predicate must reject every active overlapping interval |
| Hold, then pay, then confirm | D-05 | Hold and confirmation are separate, guarded transitions |
| No offline counter selling | D-06 | No local sale queue; server rejects mutations when inventory is unverifiable |
| Better Auth for authentication | D-08 | Auth collections are library-owned; domain profiles link by user identifier |
| Application-level RBAC | D-08 | Capabilities and limits are domain data, not auth-provider roles |
| Per-seat inventory aggregate with conditional atomic updates | ADR-007 | One document per trip and seat is the concurrency serialization point |

### How to read this document

- **[C]** - directly constrained by D-01 to D-08, a confirmed requirement, or an accepted ADR.
- **[P]** - proposed data-model choice requiring approval.
- **[O]** - shape is fixed but a value or policy is open; the O-item is named.
- **[A]** - design assumption requiring confirmation.
- **Illustrative** documents use fictional identifiers and are not seed data.

This document defines logical collections and field shapes. It deliberately does not define physical migration scripts, API payloads, or application code.

---

## 1. Design Principles

### 1.1 Model around transactional aggregates, not around screens

The schema follows the invariants, not the UI:

- The **seat-inventory aggregate** exists because it is the unit that must be updated atomically.
- The **booking aggregate** exists because passengers, fare snapshot, and lifecycle must be read and committed together.
- The **payment aggregate** exists because money state and provider events must be deduplicated and reconciled independently of the booking.
- Master data is versioned because trips and historical bookings must not change when a route, layout, or fare changes.

A screen that joins five collections is acceptable. A transaction that must keep five collections consistent without a boundary is not.

### 1.2 Embed versus reference

| Criterion | Embed | Reference |
|---|---|---|
| Read and written together as one invariant | Yes | No |
| Bounded, small, and predictable size | Yes | No |
| Changes independently of the parent | No | Yes |
| Needs its own unique constraint or index | No | Yes |
| Has an independent lifecycle, retention, or audit trail | No | Yes |
| Queried directly by many access paths | No | Yes |
| Historical snapshot that must never drift | Yes | No |
| Unbounded growth over time | Never | Yes |

Applied results:

- Route stop sequence is embedded because it is ordered, bounded by route length, and always read as a unit.
- Seat layout seats are embedded because they are bounded by physical capacity and versioned as a unit.
- Booking passengers and the fare snapshot are embedded because they are part of one commercial record and must remain immutable.
- Reservations are embedded in the per-seat aggregate because the overlap predicate must evaluate them atomically in one document.
- Tickets, payments, refunds, and audit events are referenced because each has its own lifecycle, constraints, and query paths.
- Fare entries are a separate collection because a fare table has many pairs and categories and is queried per pair.

### 1.3 What is deliberately not a separate collection

| Candidate | Decision | Reason |
|---|---|---|
| `seat_reservations` | Rejected | Splitting reservations out destroys the single-document overlap predicate from ADR-007; it would require a transaction and a scan per hold |
| `cancellations` | Rejected | Cancellation is a booking state plus a refund record; a third record would drift |
| `permissions` | Rejected | The capability catalogue is code-defined and version-controlled; only roles and their capability assignments are data |
| `schedule_templates` | Deferred | Recurring schedules are not in the confirmed scope; trips are dated records |
| `ticket_validation_events` | Deferred | Boarding validation is open (O-12); the ticket stores a QR hash so validation can be added later |
| `report_snapshots` | Deferred | Report catalogue and export format are open (O-22); reports read live data initially |
| `seat_inventory_history` | Deferred | Introduced only if measured document growth requires it (§8.9) |

### 1.4 Validation layers

| Layer | Enforces | Cannot enforce |
|---|---|---|
| MongoDB JSON Schema validator | Field presence, BSON type, enum membership, string/number bounds, simple array limits | Cross-document rules, conditional business policy, aggregate arithmetic |
| Unique indexes | Identity uniqueness: PNR, ticket number, provider event, idempotency key, fare pair, open shift | Interval overlap, multi-record balance |
| Conditional atomic writes | Interval non-overlap, ownership, expiry, guarded state transitions | Rules spanning several documents |
| Multi-document transactions | Multi-seat all-or-nothing, confirmation spanning booking/seat/payment/ticket/audit/outbox | External provider behaviour |
| Application domain layer | Fare arithmetic, policy evaluation, authorization, state-machine legality | Database durability |
| Database roles | Immutability of audit and financial originals, least privilege | Business semantics |

No single layer is treated as sufficient. In particular, the overlap invariant is enforced by the write predicate, not by a validator or a read-then-write check.

### 1.5 Identifiers, time, money, and enums

| Concern | Convention | Rationale |
|---|---|---|
| Internal primary key | BSON `ObjectId` (`_id`) | Compact, indexed, generated without coordination |
| Auth user identifier | String `_id` owned by Better Auth, referenced as `userId` | The library owns identity; domain records must not rewrite it |
| Public booking reference | Human-readable `bookingRef` (PNR), unique, random, non-sequential | Safe lookup and support without exposing counts |
| Ticket number | Human-readable `ticketNumber`, unique per ticket | Printed artifact and reprint reference |
| Business date | `serviceDate` as `"YYYY-MM-DD"` string | A trip belongs to a local operating day, not a UTC instant |
| Instants | BSON `Date`, UTC | Expiry, audit, and payment timing must be comparable across services |
| Time zone | Stored once in `company_settings`; rendered per locale (O-11) | Avoids per-record time-zone drift |
| Money | `{ amountMinor: <integer>, currency: "<ISO-4217>" }` | Integer minor units avoid floating-point drift (ADR-011) |
| Enums | Lowercase snake-case strings, validated by schema and code | Stable, readable, and index-friendly |
| Field names | `camelCase` | Consistent with the TypeScript domain |
| Optimistic concurrency | Integer `rev` on editable master records | Prevents last-write-wins on routes, layouts, trips, fares, roles |
| Soft deletion | `status` plus `deactivatedAt`; no hard delete of referenced records | Preserves historical references and audit |
| Personal data | Minimum necessary; masked in logs; hashed where lookup does not require the raw value | NFR-07, O-07, O-15 |

### 1.6 Retention classes

Each collection declares one retention class so that policy can be applied consistently once O-15 is approved:

| Class | Meaning | Typical collections |
|---|---|---|
| **R1 Financial** | Retained for the statutory financial period; never deleted early | `bookings`, `tickets`, `payments`, `payment_events`, `refunds`, `cash_exceptions`, `shifts` |
| **R2 Audit** | Retained per audit/legal policy; append-only | `audit_events` |
| **R3 Operational** | Retained while operationally useful, then archived or purged | `notifications`, `outbox_events`, `jobs`, `idempotency_records` |
| **R4 Reference** | Retained while referenced; retired rather than deleted | `stops`, `routes`, `buses`, `seat_layouts`, `fare_versions`, `roles` |
| **R5 Transient correctness** | Retained only as long as correctness or dispute needs require | `fare_quotes` |

Concrete durations are not invented here; they are driven by O-15.

---

## 2. Collection Catalogue

### 2.1 Authentication collections (library-owned)

Better Auth persists its own collections in the same MongoDB cluster. Exact names and fields depend on the Better Auth configuration and adapter version. They are **not redesigned here** and application code must not write them directly outside the Better Auth API.

| Collection (typical) | Owner | Responsibility |
|---|---|---|
| `user` | Better Auth | Identity anchor: email/phone, verification state, credential linkage |
| `session` | Better Auth | Server-side session, expiry, revocation |
| `account` | Better Auth | Credential and provider linkage |
| `verification` | Better Auth | Verification and reset tokens |

**Design rule [C]:** domain records reference the Better Auth user `_id` as a string `userId`. No foreign-key constraint is assumed; a missing or deactivated identity is handled by the application as deny.

### 2.2 Domain collections

| Collection | Owner module | Responsibility | Growth class |
|---|---|---|---|
| `staff_profiles` | Identity and Access | Staff identity extension, employment state, role assignment, primary counter | Bounded by staff count |
| `passenger_profiles` | Identity and Access | Optional passenger account profile (O-07) | Bounded by account count |
| `roles` | Identity and Access | Capability bundles, scopes, monetary limits | Bounded by role count |
| `counters` | Master Data | Physical or logical sales counter | Bounded |
| `counter_assignments` | Identity and Access | Which staff may operate which counter and when | Bounded, historical |
| `shifts` | Counter Operations | Opening float, closing declaration, expected cash, variance, verification | Daily per counter |
| `cash_exceptions` | Counter Operations | Cash variance, duplicate payment, correction, reversal records | Low volume, permanent |
| `stops` | Master Data | Canonical stop identity, display name, aliases, geography | Bounded |
| `routes` | Master Data | Versioned, direction-specific ordered stop sequence | Bounded, versioned |
| `buses` | Master Data | Physical vehicle and capacity | Bounded |
| `seat_layouts` | Master Data | Versioned seat map for a bus type | Bounded, versioned |
| `trips` | Trips | Dated departure pinning route version, bus, layout, and stop times | Daily per route |
| `company_settings` | Administration | Singleton company profile and approved policy values | Singleton |
| `reason_codes` | Administration | Controlled vocabulary for exceptions, cancellations, refunds, corrections | Bounded |
| `fare_versions` | Fares | Versioned fare table header, effective range, publish state | Per route and version |
| `fare_entries` | Fares | One amount per origin-destination pair and passenger category | Pairs x categories x versions |
| `fare_quotes` | Fares | Server-generated price offer with expiry and snapshot inputs | High, transient |
| `seat_inventory` | Inventory | **One document per trip and seat**; reservation intervals and overlap guard | Per trip and seat |
| `bookings` | Bookings | Commercial record, passengers, fare snapshot, lifecycle | Per booking, permanent |
| `tickets` | Bookings | Per-passenger travel artifact, QR hash, void and reprint state | Per passenger |
| `payments` | Payments | Payment attempt, amount, provider reference, normalized state | Per attempt |
| `payment_events` | Payments | Verified, deduplicated provider callback records | Per provider event |
| `refunds` | Payments | Refund request, approval, execution, failure | Per refund |
| `audit_events` | Audit | Append-only evidence of sensitive actions and denials | High, permanent |
| `notifications` | Notifications | Outbound message intent and delivery outcome | High, operational |
| `outbox_events` | Application infrastructure | Durable asynchronous side effects committed with the business change | High, operational |
| `jobs` | Application infrastructure | Leased background work: expiry, reconciliation, archival | High, operational |
| `idempotency_records` | Application infrastructure | Stored outcome per actor, operation, and idempotency key | Medium, operational |

### 2.3 Collection count justification

Thirty-two collections, of which four are library-owned, is proportionate to the domain:

- Each **financial** artifact (booking, ticket, payment, refund) has a different lifecycle and different immutability rules; collapsing them would weaken audit and reconciliation.
- Each **versioned reference** (route, layout, fare version) must be immutable once used, which is easier to guarantee in a dedicated collection than inside a mutable parent.
- Each **platform** collection (outbox, jobs, idempotency, audit, notifications) has its own retention and access pattern.
- No collection exists solely to mirror a UI screen, and no collection exists without a named query in `10-Database-Indexes-and-Query-Strategy.md` or an invariant in §11 and a lifecycle rule in §12.

---

## 3. Identity, Access, and Counter Operations

### 3.1 `staff_profiles`

**Responsibility.** Extends a Better Auth identity with employment state, role assignment, and counter affiliation. It is the authoritative source for "who is this staff member and what may they do", never the auth provider's role field.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `userId` | string | Better Auth user `_id`; unique; required |
| `employeeCode` | string | Unique; required; immutable after creation |
| `fullName` | string | Required, 1-120 characters |
| `mobile` | string | Required; normalized to E.164 where possible |
| `email` | string | Optional; lowercase; validated format |
| `status` | enum | `active`, `suspended`, `deactivated`; required |
| `roleCodes` | string[] | References `roles.code`; at least one for active staff |
| `primaryCounterId` | ObjectId | Optional reference to `counters` |
| `authzVersion` | int | Incremented on any role or status change; used to invalidate cached authority |
| `createdAt`, `updatedAt` | Date | Required |
| `deactivatedAt` | Date | Set only when status becomes `deactivated` |

**Relationships and embedding.** Roles are referenced by stable `code`, not embedded, because a role change must affect every holder at once and role definitions are edited independently. `primaryCounterId` is a reference; assignments are a separate collection because they are time-bounded and auditable.

**Validation and constraints.** `userId` and `employeeCode` are unique. `roleCodes` must be a subset of the code-defined capability catalogue's roles; validation of that subset is application-level because the catalogue is code, not data. Status transitions are `active ↔ suspended`, `active|suspended → deactivated`; reactivation from `deactivated` requires an administrator and an audit event.

**Indexes.** Unique `userId`, unique `employeeCode`, `(status)`, `(primaryCounterId)`, `(roleCodes)`.

**Lifecycle.** Created during staff onboarding, never hard-deleted. Deactivation sets `status`, `deactivatedAt`, increments `authzVersion`, and revokes sessions through Better Auth. Retention class R4.

### 3.2 `passenger_profiles`

**Responsibility.** Optional account profile for passengers who choose to register. Guest checkout remains possible until O-07 decides otherwise, so this collection must never be a prerequisite for booking.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `userId` | string | Unique; Better Auth user reference |
| `fullName` | string | Required |
| `mobile` | string | Required; normalized |
| `email` | string | Optional |
| `preferredLocale` | string | Optional; `bn` or `en` pending O-11 |
| `status` | enum | `active`, `deactivated` |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Bookings reference passengers by embedded value, not by profile, so a booking remains valid if the profile is later deactivated. No booking is stored inside the profile.

**Validation and constraints.** Unique `userId`; unique `mobile` where an account is phone-based. Profile deletion is a privacy operation, not a financial one: financial booking records remain and are governed by O-15.

**Indexes.** Unique `userId`, `(mobile)`, `(status)`.

**Lifecycle.** R1/R3 hybrid: the profile itself follows privacy retention; linked bookings follow financial retention. No cascade delete.

### 3.3 `roles`

**Responsibility.** Holds the data-driven part of RBAC: which capability bundle a role carries, its resource scope, and its monetary or time limits. The capability **catalogue** itself is code-defined; this collection assigns capabilities to roles.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `code` | string | Unique; stable; for example `counter_agent` |
| `name` | string | Display name |
| `description` | string | Optional |
| `capabilities` | string[] | Subset of the code-defined catalogue |
| `scope` | enum | `own`, `counter`, `company` |
| `limits` | object | `refundMaxMinor`, `discountMaxMinor`, `cashCorrectionMaxMinor`, `voidWindowMinutes`; `null` means no authority, not unlimited |
| `status` | enum | `active`, `retired` |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Capabilities are embedded because a role is always read whole and the array is bounded by the catalogue. `staff_profiles.roleCodes` references this collection.

**Validation and constraints.** Unique `code`. Every capability string must exist in the code catalogue; this is enforced at write time by the application and re-checked at startup. A role with an unknown capability is rejected rather than silently degraded. Limits are integers in minor units; `0` and `null` are distinct (zero authority vs. no limit is never assumed).

**Indexes.** Unique `code`, `(status)`.

**Lifecycle.** Roles are retired, never deleted while assigned. Retiring a role requires reassigning holders first. R4.

### 3.4 `counters`

**Responsibility.** Represents a physical or logical sales point. It is the anchor for shifts, cash accountability, and attribution.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `code` | string | Unique; stable |
| `name` | string | Display name |
| `location` | string | Optional physical location description |
| `status` | enum | `active`, `inactive` |
| `devicePolicy` | enum | `session_only`, `registered_device`; default `session_only` pending AQ-18 |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Shifts, cash exceptions, and counter-attributed bookings reference `counterId`. Nothing about a counter's history is embedded, because history is unbounded.

**Validation and constraints.** Unique `code`. A counter cannot be deactivated while it has an open shift. Counter identity is always derived server-side from the staff assignment and shift; it is never accepted from a sale request.

**Indexes.** Unique `code`, `(status)`.

**Lifecycle.** Created by an administrator, deactivated rather than deleted. R4.

### 3.5 `counter_assignments`

**Responsibility.** Time-bounded authorization for a staff member to operate a counter. This is the join that prevents a valid session from selling at an arbitrary counter.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `staffId` | ObjectId | Reference `staff_profiles._id`; required |
| `counterId` | ObjectId | Reference `counters._id`; required |
| `validFrom` | Date | Required |
| `validTo` | Date | Optional; `null` means open-ended |
| `status` | enum | `active`, `ended`, `revoked` |
| `assignedBy` | ObjectId | Staff reference; required |
| `reason` | string | Optional; required for revocation |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** A pure reference collection. Embedding assignments in either staff or counter would make "who may operate this counter now" expensive and would duplicate history.

**Validation and constraints.** `validFrom < validTo` when `validTo` is present. Only one active assignment per staff member by default; multiple concurrent assignments are permitted only if O-09 chooses shared counters. Application-level check plus index-based lookup.

**Indexes.** `(staffId, status)`, `(counterId, status)`, `(validFrom, validTo)`.

**Lifecycle.** Ended or revoked, never deleted. Assignment changes are audited. R2/R4.

### 3.6 `shifts`

**Responsibility.** Records a counter operating session, its opening float, its closing declaration, expected cash, variance, and supervisor verification. It is the accounting boundary for counter sales.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `counterId` | ObjectId | Required reference |
| `agentId` | ObjectId | Required reference to `staff_profiles._id` |
| `status` | enum | `open`, `closed`, `verified` |
| `openedAt` | Date | Required |
| `openingFloat` | money | `{amountMinor, currency}`; required |
| `closedAt` | Date | Set on close |
| `declaredClosing` | money | Agent's declaration; set on close |
| `expectedCash` | money | **Computed** from recorded transactions; stored as a snapshot at close |
| `variance` | money | `declaredClosing - expectedCash`; stored at close |
| `summary` | object | Counts and totals by payment method, ticket count, refunds, voids, corrections |
| `varianceReasonCode` | string | Reference `reason_codes.code`; required when variance is non-zero |
| `verifiedBy` | ObjectId | Supervisor reference |
| `verifiedAt` | Date | Set on verification |
| `deviceId` | string | Optional; only when AQ-18 enables device binding |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** The `summary` is embedded because it is a bounded, point-in-time snapshot. Bookings and payments remain in their own collections and reference `shiftId`; the shift does not embed them, because that array would grow without bound and would duplicate financial records.

**Validation and constraints.**
- **Partial unique index on `counterId` where `status = "open"`** enforces one open shift per counter. This is the default per O-09 option (a); if shared-counter or multi-drawer operation is approved, the index must be revisited. Marked **[P] pending O-09**.
- `closedAt >= openedAt`; `verifiedAt >= closedAt`.
- A shift cannot close while unresolved cash exceptions exist, unless policy explicitly permits a flagged close (O-09).
- `expectedCash` is derived from immutable payment and refund records, never from agent-entered totals.
- Only the owning agent or an authorized supervisor may close; only a supervisor or finance role may verify.

**Indexes.** Partial unique `{counterId: 1}` with `{status: "open"}`; `(counterId, openedAt desc)`; `(agentId, openedAt desc)`; `(status, openedAt)`.

**Lifecycle.** Opened, closed, verified. A verified shift is immutable; corrections are new `cash_exceptions` records. R1.

### 3.7 `cash_exceptions`

**Responsibility.** Records cash variance, duplicate payment, correction, reversal, and cash-collected-but-unconfirmed cases without altering the original financial record.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `type` | enum | `cash_variance`, `duplicate_payment`, `correction`, `reversal`, `unconfirmed_sale` |
| `shiftId` | ObjectId | Required reference |
| `counterId` | ObjectId | Required reference |
| `agentId` | ObjectId | Required reference |
| `bookingId` | ObjectId | Optional reference |
| `paymentId` | ObjectId | Optional reference |
| `amount` | money | Required; signed only for corrections |
| `status` | enum | `pending`, `approved`, `rejected` |
| `reasonCode` | string | Required reference to `reason_codes.code` |
| `note` | string | Required when the reason code requires a note |
| `requestedBy`, `requestedAt` | ObjectId, Date | Required |
| `approvedBy`, `approvedAt` | ObjectId, Date | Required for approval or rejection |
| `resolution` | object | `{method, providerReference, amountMinor, resolvedAt}` |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** References only. A correction must point at the original record so the audit trail is reconstructible.

**Validation and constraints.** The requester cannot be the sole approver (separation of duties, configurable under O-08). Approval amounts are checked against the approver's role limits. An approved exception cannot be edited; a reversal is a new exception of type `reversal`.

**Indexes.** `(status, requestedAt)`, `(shiftId)`, `(bookingId)`, `(counterId, createdAt desc)`.

**Lifecycle.** Pending until approved or rejected, then immutable. R1.

---

## 4. Master Data

### 4.1 `stops`

**Responsibility.** Canonical stop identity used by routes, trips, fares, and searches. Display naming is deliberately separate from identity so that O-01 can be resolved without changing keys.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `code` | string | Unique; stable; uppercase slug |
| `canonicalName` | string | Required; official name |
| `displayName` | string | Required; passenger-facing; O-01 |
| `aliases` | string[] | Optional alternate spellings for search, for example `Vagga`, `Bhanga` |
| `district` | string | Optional |
| `geo` | GeoJSON Point | Optional; `[longitude, latitude]` |
| `status` | enum | `active`, `retired` |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Routes embed ordered stop references and a display-name snapshot. Bookings embed origin/destination names as part of their snapshot. Stops themselves are never embedded because they are shared by many routes and versions.

**Validation and constraints.** Unique `code`. `aliases` must not contain the code of another stop after normalization. Retiring a stop is blocked while a published route references it.

**Indexes.** Unique `code`, `(status)`, `(aliases)`, `(canonicalName)`.

**Lifecycle.** Retired, never deleted. R4.

### 4.2 `routes`

**Responsibility.** A versioned, direction-specific ordered sequence of stops. Direction is explicit: a return route is a separate document, never an inferred reversal (O-02).

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `code` | string | Route code, for example `MIR-VAG` |
| `name` | string | Display name |
| `direction` | enum | `forward`, `return` |
| `version` | int | Starts at 1; increments on published change |
| `stopSequence` | array | Ordered: `{stopId, index, displayNameSnapshot, offsetKm?}` |
| `status` | enum | `draft`, `published`, `retired` |
| `effectiveFrom` | Date | Required for published |
| `effectiveTo` | Date | Optional |
| `checksum` | string | Hash of the canonical stop sequence; detects accidental edits |
| `publishedBy`, `publishedAt` | ObjectId, Date | Required for published |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Stops are embedded as ordered references plus a label snapshot. The sequence is bounded by the route length, is always read whole, and must be versioned as a unit. Trips reference a specific `routeId` plus `routeVersion`; they never resolve "the latest route" at sale time.

**Validation and constraints.**
- `stopSequence.length >= 2`.
- `index` values are contiguous from `0` to `n-1` and unique.
- The same `stopId` may not appear twice in one direction (a loop route would need a separate design).
- A published route version is immutable except for `status` and `effectiveTo`. Any change creates a new version.
- `(code, direction, version)` is unique.
- Only one version of a route may be `published` for a given effective window; overlap is rejected at publish.

**Indexes.** Unique `(code, direction, version)`; `(status, effectiveFrom)`; `(code, direction, status)`.

**Lifecycle.** Draft, published, retired. A published version is never edited. R4.

### 4.3 `buses`

**Responsibility.** Physical vehicle identity and capacity. It does not own the seat map used for sale; trips pin a layout version explicitly.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `registrationNo` | string | Unique; normalized uppercase |
| `code` | string | Unique internal fleet code |
| `busType` | string | For example `ac_coach`, `non_ac_coach` |
| `seatCapacity` | int | Must equal the pinned layout's sellable seat count |
| `amenities` | string[] | Optional |
| `defaultLayoutId` | ObjectId | Optional reference to `seat_layouts` |
| `status` | enum | `active`, `maintenance`, `retired` |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** No layout is embedded. A bus may operate with different layouts over time, and trips must pin the exact layout used.

**Validation and constraints.** Unique `registrationNo` and `code`. A bus cannot be retired while future published trips reference it. `seatCapacity` mismatch with `defaultLayoutId` is rejected at write time.

**Indexes.** Unique `registrationNo`, unique `code`, `(status)`.

**Lifecycle.** Retired, never deleted. R4.

### 4.4 `seat_layouts`

**Responsibility.** A versioned seat map for a bus type. The layout defines the stable `seatId` values used by inventory.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `layoutCode` | string | For example `COACH-40-A` |
| `version` | int | Starts at 1 |
| `busType` | string | Required |
| `deckCount` | int | Usually 1 |
| `totalSeats` | int | Number of `seats` entries with `sellable = true` |
| `seats` | array | `{seatId, label, row, column, deck, seatType, sellable}` |
| `status` | enum | `draft`, `published`, `retired` |
| `effectiveFrom` | Date | Required for published |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Seats are embedded: a layout is always read whole, is bounded by physical capacity, and is versioned as a unit. Trips reference `layoutId` + `layoutVersion`, and inventory references the layout's `seatId`.

**Validation and constraints.**
- Unique `(layoutCode, version)`.
- `seatId` unique within a layout, stable across the version's life, and never reused for a different physical position.
- `label` unique within a layout.
- `totalSeats` equals the count of sellable seats.
- A published layout is immutable. Seat addition or removal requires a new version.
- Layout changes after sales are governed by O-20; the database never silently re-points a trip.

**Indexes.** Unique `(layoutCode, version)`; `(status)`; `(busType)`.

**Lifecycle.** Draft, published, retired. R4.

---

## 5. Trips

### 5.1 `trips`

**Responsibility.** A dated, sellable departure. It pins the route version, direction, ordered stop times, bus, and seat-layout version used for sale. It is the parent of seat inventory.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `tripCode` | string | Unique; human-readable, for example `2026-12-15-MIR-VAG-0600` |
| `routeId` | ObjectId | Required reference |
| `routeCode` | string | Snapshot for display and support |
| `routeVersion` | int | Required; pins the exact published route version |
| `direction` | enum | `forward`, `return` |
| `serviceDate` | string | `YYYY-MM-DD`; operating day |
| `departureAt` | Date | UTC instant of departure from the first stop |
| `arrivalEstimateAt` | Date | Optional UTC estimate at the last stop |
| `stopTimes` | array | Ordered `{stopId, stopIndex, displayNameSnapshot, scheduledAt, actualAt?}` |
| `busId` | ObjectId | Required reference |
| `busRegistrationSnapshot` | string | Snapshot; avoids a join on historical tickets |
| `layoutId` | ObjectId | Required reference |
| `layoutVersion` | int | Required; pins the seat map |
| `seatCount` | int | Sellable seats at publication; must match layout |
| `status` | enum | `scheduled`, `boarding`, `departed`, `completed`, `cancelled` |
| `salesStatus` | enum | `open`, `suspended`, `closed` |
| `statusHistory` | array | Bounded `{status, at, by, reasonCode?, note?}` |
| `cancellation` | object | `{cancelledAt, reasonCode, note, initiatedBy, remediationState}` when cancelled (O-21) |
| `publishedBy`, `publishedAt` | ObjectId, Date | Required when sales open |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.**
- `stopTimes` is embedded because the trip's schedule is fixed at publication and is always read as a unit. `stopIndex` here is the **authoritative source of interval indexes** for that trip.
- The route and layout are referenced by identifier plus version, with display snapshots. A later route or layout edit must never change an existing trip.
- Seat inventory, bookings, and tickets reference `tripId`.

**Validation and constraints.**
- Unique `tripCode`; proposed unique `(routeId, direction, serviceDate, departureAt)` to prevent duplicate departures.
- `stopTimes.length` equals the pinned route version's stop count, and `stopIndex` is contiguous from `0`.
- `departureAt` must fall on `serviceDate` in the configured business time zone; the comparison is application-level.
- A trip cannot be published unless the route version and layout version are published, the bus is active, and no seat-inventory gap exists.
- `salesStatus = open` requires `status in (scheduled, boarding)` and no active cancellation.
- Once a trip has any confirmed booking, `routeVersion`, `layoutVersion`, `busId`, and `stopTimes` are immutable. A change requires the controlled workflow in O-20.
- Cancellation blocks new holds and confirmations; it does not delete bookings or inventory records.
- Status transitions are guarded: `scheduled → boarding → departed → completed`, with `cancelled` reachable from `scheduled` or `boarding` under authority. No transition out of `completed` or `cancelled`.

**Inventory seeding [P].** When a trip is published, one `seat_inventory` document is created per sellable seat using `insertMany` with `ordered: false` on the unique `(tripId, seatId)` index. The operation is idempotent and re-runnable. Sales open only after a count check confirms `seatCount` inventory documents exist; a gap is a fail-closed condition, not an invitation to create a seat lazily.

**Indexes.** Unique `tripCode`; unique `(routeId, direction, serviceDate, departureAt)`; `(serviceDate, salesStatus, departureAt)`; `(routeId, serviceDate)`; `(busId, serviceDate)`; `(status, departureAt)`; `(salesStatus, departureAt)`.

**Lifecycle.** Created as draft, published, operated, completed or cancelled, then archived with its inventory after the retention window. R1/R3.

---

## 6. Fares

### 6.1 `fare_versions`

**Responsibility.** Header for a versioned fare table for one route and direction. It controls effective dates, publication state, and pricing method.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `routeId` | ObjectId | Required reference |
| `routeCode` | string | Snapshot |
| `direction` | enum | `forward`, `return` |
| `version` | int | Starts at 1 per route and direction |
| `method` | enum | `pair_matrix`, `distance_based`, `formula`; default `pair_matrix` pending O-03 |
| `currency` | string | ISO-4217; `BDT` expected (O-11) |
| `roundingRule` | enum | `none`, `nearest_1`, `nearest_5`, `nearest_10` (minor units) |
| `status` | enum | `draft`, `pending_approval`, `published`, `retired` |
| `effectiveFrom` | Date | Required when published |
| `effectiveTo` | Date | Optional |
| `entryCount` | int | Number of fare entries; verified at publish |
| `checksum` | string | Hash of the effective entry set |
| `approvedBy`, `approvedAt` | ObjectId, Date | Required under O-19 approval workflow |
| `publishedBy`, `publishedAt` | ObjectId, Date | Required for published |
| `notes` | string | Optional change note |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Entries are a separate collection. A table has `n(n-1)/2` pairs multiplied by categories; embedding would create a large, frequently rewritten document and would prevent per-pair index lookups by origin/destination. Fare versions are referenced by quotes and booking snapshots.

**Validation and constraints.**
- Unique `(routeId, direction, version)`.
- Only one published version per route and direction may cover a given effective instant; overlap is rejected at publish.
- Publishing requires: published route version, complete coverage of every valid ordered pair for every active category, positive amounts, and a valid rounding rule.
- A published version is immutable except `status` and `effectiveTo`. Correction requires a new version.
- Applicability (booking time vs. travel date) is a configuration value, not a per-row field; the resolved `fareVersionId` is stored on every quote and booking so the decision is reproducible. O-19.

**Indexes.** Unique `(routeId, direction, version)`; `(routeId, direction, status)`; `(status, effectiveFrom)`.

**Lifecycle.** Draft, approval, published, retired. Never deleted while referenced. R4.

### 6.2 `fare_entries`

**Responsibility.** One fare amount for one ordered origin-destination pair, one passenger category, and one fare version.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `fareVersionId` | ObjectId | Required reference |
| `routeId` | ObjectId | Denormalized for query efficiency; must match the version |
| `direction` | enum | `forward`, `return` |
| `originIndex` | int | `>= 0` |
| `destinationIndex` | int | `> originIndex` |
| `categoryCode` | string | References `reason_codes`-style controlled vocabulary; default `adult` pending O-24 |
| `amountMinor` | int | `>= 0`; integer minor units |
| `currency` | string | Must equal the version currency |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Referenced by `fareVersionId`. Denormalized `routeId` and `direction` support direct pair lookups without joining the version.

**Validation and constraints.**
- Unique `(fareVersionId, originIndex, destinationIndex, categoryCode)`.
- `originIndex < destinationIndex`; reverse pairs are not inferred.
- `amountMinor` is an integer, never a floating-point value.
- Entries are immutable once the parent version is published.
- Coverage is validated at publish: every ordered pair of the pinned route version and every active category must have exactly one entry.

**Indexes.** Unique `(fareVersionId, originIndex, destinationIndex, categoryCode)`; `(routeId, direction, originIndex, destinationIndex)`; `(fareVersionId, categoryCode)`.

**Lifecycle.** Follows the fare version. R4.

### 6.3 `fare_quotes`

**Responsibility.** A server-generated, time-limited price offer. It is the only accepted basis for the amount charged and it records exactly which fare version, segment, seats, and breakdown were used.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `quoteRef` | string | Unique opaque reference returned to the client |
| `tripId` | ObjectId | Required reference |
| `routeId`, `routeVersion` | ObjectId, int | Snapshot of the priced route |
| `fareVersionId` | ObjectId | Required reference |
| `originIndex`, `destinationIndex` | int | Half-open interval used for pricing |
| `originStopId`, `destinationStopId` | ObjectId | Snapshot for display and dispute |
| `seats` | array | `[{seatId, seatLabel}]`; may be empty before seat selection |
| `passengers` | array | `[{categoryCode, count}]` |
| `currency` | string | Required |
| `breakdown` | array | `[{code, label, amountMinor, kind}]` where kind is `base`, `discount`, `fee`, `tax` |
| `subtotalMinor`, `discountMinor`, `feeMinor`, `totalMinor` | int | Arithmetic must reconcile exactly |
| `status` | enum | `active`, `consumed`, `expired`, `void` |
| `expiresAt` | Date | Required; server time |
| `consumedByBookingId` | ObjectId | Set once, atomically, when the quote is used |
| `channel`, `actorType`, `actorId` | string, enum, ObjectId | Request context for abuse review |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** The breakdown and seat list are embedded because the quote is an immutable snapshot read whole at hold and confirmation. The booking stores its own copy, so quote retention can be short.

**Validation and constraints.**
- Unique `quoteRef`.
- `totalMinor = subtotalMinor - discountMinor + feeMinor`, with all components integers.
- `expiresAt > createdAt`.
- A quote can be consumed once. Consumption is a conditional update `{quoteRef, status: "active", expiresAt: {$gt: now}}` with `consumedByBookingId` set; zero matches means the quote is expired or already used.
- Quote amounts are never updated. Repricing creates a new quote.
- `passengers`, `seats`, `breakdown`, and `totalMinor` must match the booking snapshot at confirmation.

**Indexes.** Unique `quoteRef`; `(tripId, createdAt)`; `(status, expiresAt)`; optional TTL on `expiresAt` for hygiene only.

**Lifecycle.** Short-lived. TTL deletion is permitted as housekeeping because correctness is enforced by the status/expiry check in the consuming transaction, never by the absence of the document. R5.

---

## 7. Seat Inventory: The Critical Aggregate

### 7.1 Why one document per trip and seat

Every rule about availability, holds, confirmation, cancellation, and expiry reduces to one question:

> On this trip, for this seat, is there any active reservation whose journey interval overlaps the requested interval?

That question must be answered and acted on **atomically**. MongoDB gives atomicity at the single-document level. Therefore the document boundary must contain every reservation that could overlap: all reservations for one seat on one trip.

The aggregate is:

- **one** document per `(tripId, seatId)`;
- **bounded** in active intervals by the number of travel legs;
- **the serialization point** for online and counter sales;
- **seeded** at trip publication, so a missing document is an integrity failure.

This implements ADR-007 directly and does not redesign it.

### 7.2 Document shape

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `tripId` | ObjectId | Required; part of unique identity |
| `seatId` | string | Required; the layout's stable seat identifier |
| `seatLabel` | string | Snapshot for display, for example `12A` |
| `seatType` | string | Optional; for example `window`, `aisle` |
| `routeVersion` | int | Snapshot of the trip's pinned route version |
| `stopCount` | int | Number of stops; bounds valid indexes |
| `reservations` | array | Reservation intervals; see §7.3 |
| `activeCount` | int | Maintained count of active intervals; diagnostic only |
| `reservationCount` | int | Total entries, including closed; growth guard |
| `rev` | int | Incremented on every write |
| `createdAt`, `updatedAt` | Date | Required |

Reservation element:

| Field | Type | Rule |
|---|---|---|
| `reservationId` | ObjectId | Unique within the document; generated per hold |
| `bookingId` | ObjectId | Required; owner |
| `bookingRef` | string | Snapshot for support and diagnostics |
| `bookingPassengerId` | ObjectId | Optional; identifies the passenger within a multi-passenger booking |
| `originIndex`, `destinationIndex` | int | Half-open interval; `0 <= origin < destination <= stopCount` |
| `status` | enum | `held`, `confirmed`, `expired`, `released` |
| `channel` | enum | `online`, `counter`; metadata only, never a quota |
| `actorType`, `actorId` | enum, ObjectId | Passenger or staff, for attribution |
| `counterId`, `shiftId` | ObjectId | Present for counter sales; server-derived |
| `heldAt` | Date | Required |
| `expiresAt` | Date | Required for `held`; cleared on confirmation |
| `confirmedAt` | Date | Set on confirmation |
| `expiredAt`, `releasedAt` | Date | Set on the corresponding transition |
| `releaseReason` | string | Reason code for cancellation or void |
| `fareQuoteId` | ObjectId | Snapshot reference for dispute |
| `amountMinor`, `currency` | int, string | What was charged for this seat-segment |

No `seatId` inside each reservation is needed: the parent document already fixes the seat, which keeps entries small.

### 7.3 Interval semantics

Stops on the example route:

| Index | Stop |
|---|---|
| 0 | Mirpur-12 |
| 1 | Mawa |
| 2 | Nowdoba |
| 3 | Pachchar |
| 4 | Vagga (Bhanga) |

A journey from index `i` to index `j` is `[i, j)`. It covers travel legs `i → i+1` through `j-1 → j`.

| Journey | Interval | Legs covered |
|---|---|---|
| Mirpur-12 → Mawa | `[0,1)` | 0 |
| Mawa → Vagga | `[1,4)` | 1, 2, 3 |
| Mirpur-12 → Nowdoba | `[0,2)` | 0, 1 |
| Mawa → Pachchar | `[1,3)` | 1, 2 |
| Pachchar → Vagga | `[3,4)` | 3 |
| Mirpur-12 → Vagga | `[0,4)` | 0, 1, 2, 3 |

Two intervals `A = [a₁, a₂)` and `B = [b₁, b₂)` overlap when:

```
max(a₁, b₁) < min(a₂, b₂)
```

which is equivalently expressed as:

```
a₁ < b₂  AND  a₂ > b₁
```

Consequences:

- `[0,1)` and `[1,4)` are adjacent, not overlapping. Allowed.
- `[0,2)` and `[1,3)` overlap on leg 1. Rejected.
- `[3,4)` and `[1,4)` overlap on leg 3. Rejected.
- A full-route `[0,4)` conflicts with every other interval.

The domain package owns this predicate and is exhaustively tested. The database predicate mirrors it exactly; the two must never diverge, and a change to one requires a change to the other with concurrency tests.

### 7.4 Active versus inactive reservations

| Status | Active? | Blocks a new overlapping hold? |
|---|---|---|
| `confirmed` | Yes, always | Yes |
| `held` with `expiresAt > now` | Yes | Yes |
| `held` with `expiresAt <= now` | **No** | No — treated as expired even before the sweeper runs |
| `expired` | No | No |
| `released` | No | No |

This is the core correctness rule. Expiry is evaluated **inside every guard** against server time. It is never inferred from the presence or absence of a document, and never delegated to TTL deletion.

A `held` entry that has passed its expiry remains in the array as evidence until the sweeper marks it `expired`. Until then, every predicate that says `expiresAt > now` correctly ignores it. A late payment therefore cannot confirm it, and a new passenger can hold the seat immediately after expiry.

### 7.5 Availability read path

For a requested trip and segment:

1. Validate `0 <= originIndex < destinationIndex <= stopCount` against the trip's own `stopTimes`.
2. Query `seat_inventory` by `tripId`, projecting only what the seat map needs.
3. For each seat, the seat is available when **no** reservation satisfies:

```
originIndex < requestedDestination
AND destinationIndex > requestedOrigin
AND (status = "confirmed" OR (status = "held" AND expiresAt > now))
```

4. Return a per-seat state: `available`, `held_other`, `held_self`, `sold_conflict`, `not_sellable`.

The read is advisory. It informs the UI and the agent, but it never authorizes a write. Between the read and the write, another actor may take the seat; the write predicate is the only authority.

### 7.6 Hold acquisition: the atomic conditional write

A hold is one conditional update on the seat document. It succeeds only if the document currently contains **no active overlapping reservation**.

```js
// Illustrative. Values are parameterized; never string-concatenated.
const now = new Date();
const expiresAt = new Date(now.getTime() + holdSeconds * 1000);

const result = await db.collection("seat_inventory").updateOne(
  {
    tripId: tripId,
    seatId: seatId,
    reservations: {
      $not: {
        $elemMatch: {
          originIndex: { $lt: destinationIndex },   // existing.start < requested.end
          destinationIndex: { $gt: originIndex },   // existing.end   > requested.start
          $or: [
            { status: "confirmed" },
            { status: "held", expiresAt: { $gt: now } }
          ]
        }
      }
    }
  },
  {
    $push: {
      reservations: {
        reservationId: reservationId,
        bookingId: bookingId,
        bookingRef: bookingRef,
        originIndex: originIndex,
        destinationIndex: destinationIndex,
        status: "held",
        channel: channel,
        actorType: actorType,
        actorId: actorId,
        counterId: counterId ?? null,
        shiftId: shiftId ?? null,
        heldAt: now,
        expiresAt: expiresAt,
        fareQuoteId: fareQuoteId,
        amountMinor: amountMinor,
        currency: currency
      }
    },
    $inc: { rev: 1, activeCount: 1, reservationCount: 1 },
    $set: { updatedAt: now }
  }
);

if (result.matchedCount === 0) {
  // Either an active overlap exists, or the seat document is missing.
  // Both are fail-closed. Distinguish only to choose the error code.
  throw new SeatConflictOrMissingInventory();
}
```

Why this is correct:

- MongoDB evaluates the predicate and applies the update atomically on one document.
- A concurrent hold on an overlapping interval either commits first (making the predicate false for the second) or commits second (making it false for the first). Exactly one matches.
- The check is not a separate read, so there is no time-of-check/time-of-use window.
- It works across web instances, workers, and both sales channels, because the arbiter is the document, not process memory.
- A hold that has expired but has not been swept is ignored by `expiresAt > now`, so it cannot block a legitimate new sale.

The `$not: { $elemMatch: ... }` form is deliberate. It expresses "no element matches this overlap-and-active condition" in one predicate and also matches an empty array.

### 7.7 Confirmation: a guarded transition on the same aggregate

Confirmation must prove four things at once: the reservation exists, this booking owns it, it is still an unexpired hold, and no **other** active reservation overlaps it.

```js
const result = await db.collection("seat_inventory").updateOne(
  {
    _id: inventoryId,
    $and: [
      {
        reservations: {
          $elemMatch: {
            reservationId: reservationId,
            bookingId: bookingId,
            status: "held",
            expiresAt: { $gt: now }
          }
        }
      },
      {
        reservations: {
          $not: {
            $elemMatch: {
              reservationId: { $ne: reservationId },  // ignore the reservation being confirmed
              originIndex: { $lt: destinationIndex },
              destinationIndex: { $gt: originIndex },
              $or: [
                { status: "confirmed" },
                { status: "held", expiresAt: { $gt: now } }
              ]
            }
          }
        }
      }
    ]
  },
  {
    $set: {
      "reservations.$[target].status": "confirmed",
      "reservations.$[target].confirmedAt": now,
      "reservations.$[target].expiresAt": null
    },
    $inc: { rev: 1 }
  },
  {
    arrayFilters: [
      {
        "target.reservationId": reservationId,
        "target.bookingId": bookingId,
        "target.status": "held"
      }
    ]
  }
);
```

Notes:

- `arrayFilters` is used instead of the positional `$` operator because the query has two separate array predicates; `$` would be ambiguous.
- The second predicate excludes the target by `reservationId`, otherwise the reservation would conflict with itself.
- Clearing `expiresAt` on confirmation removes any later ambiguity: a confirmed interval is active because of its status, not because of a timestamp.
- `matchedCount === 1` but `modifiedCount === 0` is treated as a failed transition, not success; a concurrent state change must surface as a conflict.

The confirmation is executed inside a transaction together with the booking state change, payment validation, ticket issuance, audit, and outbox write. See §9.4.

### 7.8 Release and cancellation

Cancellation releases only the booking's own interval on each of its seats. It must never touch another booking's reservation, and it must be idempotent.

```js
const result = await db.collection("seat_inventory").updateOne(
  {
    tripId: tripId,
    seatId: seatId,
    reservations: {
      $elemMatch: {
        reservationId: reservationId,
        bookingId: bookingId,
        status: { $in: ["held", "confirmed"] }
      }
    }
  },
  {
    $set: {
      "reservations.$[target].status": "released",
      "reservations.$[target].releasedAt": now,
      "reservations.$[target].releaseReason": reasonCode
    },
    $inc: { rev: 1, activeCount: -1 }
  },
  {
    arrayFilters: [
      { "target.reservationId": reservationId, "target.bookingId": bookingId }
    ]
  }
);
```

- Ownership is part of the predicate, so a request cannot release someone else's interval even if it guesses a `reservationId`.
- `matchedCount === 0` is not automatically an error: the reservation may already be `released` or `expired`. The caller reads the element to distinguish "already released" (idempotent success) from "not found or not owned" (error).
- Released entries remain as history. They no longer block anything because the predicate requires `confirmed` or unexpired `held`.
- If policy forbids releasing after departure (O-06), the release is simply not executed; the interval stays confirmed and capacity remains consumed.

### 7.9 Expiry sweeping

A worker periodically marks stale holds as expired:

```js
await db.collection("seat_inventory").updateMany(
  { reservations: { $elemMatch: { status: "held", expiresAt: { $lte: now } } } },
  {
    $set: {
      "reservations.$[stale].status": "expired",
      "reservations.$[stale].expiredAt": now
    },
    $inc: { rev: 1, activeCount: -1 }
  },
  {
    arrayFilters: [{ "stale.status": "held", "stale.expiresAt": { $lte: now } }]
  }
);
```

This job is **hygiene, not correctness**. Every availability, hold, and confirmation predicate already ignores expired holds. The sweeper exists to keep `activeCount` meaningful, to support reporting, and to let booking state move to `HoldExpired`. If the worker is down, sales remain correct.

The sweeper must be idempotent and safe to run concurrently with user traffic. `$lte now` plus the array filter ensures a hold extended by an approved policy is not expired accidentally. Hold extension, if approved under O-04, is itself a conditional update that must not create an overlap and must be audited.

### 7.10 Multi-seat bookings: transaction boundaries

A booking may contain several seats. The booking must hold **all** of them or **none**.

1. Resolve and authorize the actor.
2. Validate the segment, quote, trip sellability, and party size.
3. Open a session and start a transaction.
4. Insert the booking attempt with status `HoldCreated` (or `PaymentPending` after a payment intent exists).
5. Sort the seat identities deterministically, for example by `seatId` ascending.
6. For each seat, run the conditional hold update with the session.
7. If any update does not match exactly one document, abort the transaction.
8. Write the audit event and any outbox event in the same transaction.
9. Commit.

```js
await session.withTransaction(async () => {
  await bookings.insertOne(bookingDoc, { session });

  for (const seat of seatsSorted) {
    const r = await seatInventory.updateOne(
      holdPredicate(seat, requestedInterval, now),
      holdUpdate(seat, requestedInterval, bookingDoc, now),
      { session }
    );
    if (r.matchedCount !== 1) throw new SeatConflict(seat.seatId);
  }

  await auditEvents.insertOne(auditDoc, { session });
  await outboxEvents.insertOne(outboxDoc, { session });
}, {
  readConcern: { level: "snapshot" },
  writeConcern: { w: "majority" }
});
```

Because each per-seat write is individually conditional, the transaction does not need to lock the whole trip. It only guarantees that the set of per-seat decisions commits together. A conflict on seat 5 of 6 rolls back seats 1-4 as well; no partial hold is ever visible.

Deterministic ordering reduces deadlocks and retry churn when two multi-seat bookings overlap on several seats.

### 7.11 Conflict handling and retries

| Situation | Behaviour |
|---|---|
| Predicate matches zero documents | Return `SEAT_CONFLICT`; refresh availability in the UI; no retry with a different seat unless the user chooses |
| Seat document missing | Fail closed with `INVENTORY_UNAVAILABLE`; alert operations; do not create inventory |
| Transient transaction error, write conflict | Retry the whole transaction with bounded exponential backoff and jitter |
| Unknown transaction commit result | Retry commit; the operation is idempotent because the booking and audit carry stable identities |
| Retry budget exhausted | Return a conflict or unavailable error; never report success |
| Long-running transaction | Abort and redesign the use case; transactions must stay short and must not call external services |

Proposed retry policy **[P]**: at most 3 attempts, base delay 25 ms, exponential factor 2, full jitter, and a per-request deadline. Values are technical and adjustable; they are not business policy.

The application must also distinguish "conflict because someone else holds the seat" from "conflict because our own earlier retry already succeeded". Booking and reservation identities make the second case resolvable by reading the booking, not by holding twice.

### 7.12 Why a unique index on origin and destination cannot prevent partial overlap

A common but incorrect proposal is:

```js
db.seat_inventory.createIndex(
  { tripId: 1, seatId: 1, originIndex: 1, destinationIndex: 1 },
  { unique: true }
);
```

This prevents only an **identical** interval from being inserted twice. It does not prevent overlap:

| Existing | Requested | Same key? | Overlap? | Unique index blocks? |
|---|---|---|---|---|
| `[0,2)` | `[0,2)` | Yes | Yes | Yes |
| `[0,2)` | `[1,3)` | No | Yes, on leg 1 | **No** |
| `[0,4)` | `[2,3)` | No | Yes, on leg 2 | **No** |
| `[1,3)` | `[0,2)` | No | Yes, on leg 1 | **No** |
| `[0,1)` | `[1,2)` | No | No, adjacent | No (correct) |

The reason is structural. A BSON index enforces uniqueness on **scalar key tuples**. Interval intersection is a **range relationship**, not an equality relationship. MongoDB has no constraint that says "no two ranges may intersect". Any attempt to express overlap through uniqueness must first flatten each interval into the legs it covers and enforce one document per seat per leg, which is a different data model.

Additional problems with the naive index:

- **Cancellation and re-sale.** After a cancellation, the same interval must be sellable again. A plain unique index would forbid it. A partial unique index conditioned on status helps, but then the index no longer represents the historical record and must be maintained alongside state transitions.
- **Expiry.** An expired hold must free the interval immediately at expiry time. An index cannot know about time-based validity without the status being updated first, which reintroduces the sweeper dependency that §7.9 deliberately avoids.
- **Multi-seat atomicity.** A unique index does not make a six-seat booking all-or-nothing; that still requires a transaction.
- **Embedded arrays.** Once reservations are embedded in one seat document, a unique index cannot compare array elements **within** the same document at all. Uniqueness is enforced across documents, not within one.
- **False confidence.** A passing unique index creates the impression that overlap is solved while the real race remains open.

The conditional predicate in §7.6 expresses the actual rule:

```
no element where (existing.start < requested.end) and (existing.end > requested.start)
and (confirmed or unexpired held)
```

That is a predicate over the document being modified, evaluated atomically by the database. It is the only mechanism in this design that both expresses interval intersection and enforces it at write time.

The per-leg-document alternative documented in ADR-007 remains a legitimate option: one document per seat per leg with a unique index, at the cost of more documents per booking and an explicit expiry update before re-sale. It was not chosen because it multiplies write operations and makes the all-or-nothing hold span many more records. If the data stage later prefers index-enforced uniqueness, the external invariant and the concurrency test suite must remain identical.

### 7.13 Document growth and the 16 MB limit

MongoDB enforces a **16 MB maximum BSON document size**. Index keys are also limited, and very large arrays make every update rewrite more data.

**What is bounded by design**

- Active reservations per seat: at most one per travel leg. A five-stop route has four legs, so at most **4** concurrently active intervals.
- Route stops: small and fixed per version.
- Layout seats: bounded by physical capacity (typically 30-50).
- Booking passengers: bounded by the party-size policy (O-16).

**What can grow**

The `reservations` array accumulates closed entries for the life of the trip: confirmed, released, expired, and re-sold intervals. Growth therefore depends on **cancellation and expiry churn**, not on route length.

**Size estimate**

| Component | Approximate BSON size |
|---|---|
| Reservation element with all fields | 250-450 bytes |
| Seat document overhead and metadata | ~200 bytes |
| 20 closed entries plus 2 active | ~7-9 KB |
| 500 closed entries | ~180-220 KB |
| 10,000 closed entries | ~4 MB |

A single trip realistically produces tens, not thousands, of reservation entries per seat. 16 MB is not reachable through normal operation. The design still treats growth as a controlled risk:

1. `reservationCount` is maintained so growth is observable.
2. A threshold (proposed: 500 entries) raises an operational alert.
3. After trip completion and the dispute-retention window, inventory documents are archived with the trip rather than kept live indefinitely.
4. Released and expired entries can be compacted to the minimal evidentiary fields, because the booking and payment records remain the authoritative financial evidence.
5. The reservations array is **never indexed as a whole**; only targeted multikey fields are indexed, and those indexes grow with entry count.

**Other 16 MB exposure**

| Document | Risk | Control |
|---|---|---|
| `seat_inventory` | Reservation churn | Bounded active set, growth alert, archival |
| `bookings` | Passenger array | Party size is bounded (O-16) and validated |
| `seat_layouts` | Seat array | Bounded by physical capacity |
| `routes` | Stop array | Bounded by route length |
| `trips` | `statusHistory` | Bounded transitions; archival |
| `audit_events` | One event per document | Never embeds history in the target document |
| `outbox_events` | One event per document | Payload is a reference, not a full document dump |

The design never places an unbounded append-only history inside a hot document. That is why audit and payments are separate collections.

### 7.14 Indexes for the inventory aggregate

| Index | Type | Purpose |
|---|---|---|
| `{tripId: 1, seatId: 1}` | Unique | Identity, idempotent seeding, single-seat lookup, and trip seat-map prefix |
| `{"reservations.expiresAt": 1}` | Multikey, non-unique | Expiry sweeper candidate selection |

Cautions:

- The sweeper index is multikey and grows with reservation count. It is justified because expiry sweeps run frequently. If write cost becomes measurable, the sweeper can scan by `tripId` for trips in an active window instead, and the multikey index can be dropped.
- Do **not** add an index on `reservations.bookingId` unless cancellation lookup by booking becomes a measured problem; the booking already stores the seat and reservation identifiers.
- Unique indexes must never include `reservations.*`; see §7.12.

### 7.15 Edge cases and expected behaviour

| Case | Expected behaviour |
|---|---|
| Origin equals destination | Rejected before any write |
| Reverse direction | Rejected unless a return route exists (O-02) |
| Adjacent segments | Both allowed; shared boundary stop is not a shared leg |
| Nested segment | Rejected; overlaps |
| Full-route booking after partial sales | Rejected; overlaps every sold segment |
| Partial sale after full-route booking | Rejected; overlaps |
| Duplicate hold retry | A retry with the same idempotency key returns the stored outcome; a duplicate hold without a key conflicts with its own first interval and is rejected |
| Hold expires while payment is in flight | Confirmation predicate fails; booking moves to refund/reconciliation |
| Late payment after a newer hold | Cannot confirm; the newer active hold wins; refund path |
| Trip cancelled between hold and confirm | Confirmation fails on trip sellability; refund path |
| Inventory database unavailable | No hold, no sale, counters read-only |
| Seat document missing | Fail closed; alert; never synthesize |
| Cancellation of one seat in a multi-seat booking | Only that seat's interval is released, as one transaction across booking and seat |
| Two cancellations of the same booking | Idempotent; second is a no-op |

---

## 8. Bookings and Tickets

### 8.1 `bookings`

**Responsibility.** The commercial record of a purchase: who travelled, on which trip, for which segment, on which seats, at what price, paid how, and in what lifecycle state. It is the parent of tickets and payments and the anchor for retrieval, cancellation, and reporting.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `bookingRef` | string | Unique PNR; random, non-sequential, immutable |
| `status` | enum | Booking state machine (§13.1) |
| `channel` | enum | `online`, `counter`; metadata only |
| `tripId` | ObjectId | Required reference |
| `tripSnapshot` | object | `{tripCode, routeCode, routeVersion, direction, serviceDate, departureAt, busRegistration, layoutVersion}` |
| `segment` | object | `{originIndex, destinationIndex, originStopId, destinationStopId, originName, destinationName}` |
| `passengerCount` | int | `>= 1`; must equal `passengers.length` |
| `contact` | object | `{name, mobile, email?}`; the booking contact, not necessarily a passenger |
| `passengers` | array | See §8.2 |
| `fareSnapshot` | object | See §8.3 |
| `paymentSummary` | object | `{requiredMinor, paidMinor, refundedMinor, currency, status}` |
| `hold` | object | `{earliestExpiresAt, latestExpiresAt}` for operational visibility |
| `reservationRefs` | array | `[{seatId, reservationId, passengerId}]`; enables confirmation and release without scanning inventory |
| `cancellation` | object | `{requestedAt, reasonCode, policyCode, releasedAt, approvedBy}` when cancelled (O-06) |
| `createdBy` | object | `{actorType, actorId, counterId?, shiftId?}`; server-derived |
| `statusHistory` | array | Bounded `{from, to, at, by, reasonCode?}` |
| `rev` | int | Optimistic concurrency |
| `createdAt`, `updatedAt` | Date | Required |
| `confirmedAt`, `cancelledAt`, `completedAt`, `expiredAt` | Date | Set by the corresponding transition |

**Passenger element**

| Field | Type | Rule |
|---|---|---|
| `passengerId` | ObjectId | Unique within the booking |
| `name` | string | Required; length-bounded |
| `mobile` | string | Optional per O-07; normalized |
| `age` | int | Optional; bounds validated |
| `gender` | enum | Optional; controlled vocabulary |
| `categoryCode` | string | Optional; default `adult` pending O-24 |
| `seatId` | string | Required; must exist in the trip's pinned layout |
| `seatLabel` | string | Snapshot |
| `reservationId` | ObjectId | Mirrors `reservationRefs` |
| `ticketId` | ObjectId | Set when the ticket is issued |
| `fareAmountMinor` | int | This passenger's share of the priced total |

**Fare snapshot object**

| Field | Type | Rule |
|---|---|---|
| `fareVersionId` | ObjectId | The exact version priced |
| `currency` | string | Must equal `paymentSummary.currency` |
| `lines` | array | `[{code, label, kind, amountMinor}]`; immutable |
| `subtotalMinor` | int | Sum of base lines |
| `discountMinor` | int | `>= 0` |
| `feeMinor` | int | `>= 0` |
| `totalMinor` | int | Must equal `subtotal - discount + fee` |
| `snapshotAt` | Date | When the snapshot was taken |

**Relationships and embedding.**

- Passengers, fare snapshot, segment, and trip snapshot are **embedded** because they form one immutable commercial record, are read together on every retrieval and manifest, and are bounded by the party-size policy (O-16).
- Tickets, payments, and refunds are **referenced** because each has an independent lifecycle, unique identifiers, and financial retention.
- `tripSnapshot` and the stop-name snapshots exist so that a later route, stop, bus, or layout edit never rewrites history.
- `reservationRefs` duplicates a small amount of inventory identity intentionally. It lets confirmation and cancellation address the exact reservation without scanning seat documents, and it is validated against inventory during those transactions.

**Validation and constraints.**
- Unique `bookingRef`.
- `passengerCount === passengers.length`; `passengers.seatId` values are unique within the booking.
- `segment.originIndex < segment.destinationIndex`; both within the trip's stop count.
- `fareSnapshot.totalMinor` must equal the sum of lines and must equal the quote total at the moment of hold.
- A booking cannot become `confirmed` without a succeeded payment and a confirmed inventory interval for every seat.
- A booking cannot become `cancelled` unless every seat interval is released or policy explicitly forbids release.
- `scoped` transitions only: see §13.1. Direct writes to `status` outside the use case are prohibited.
- PII fields are length-bounded and never used as free-form query expressions.

**Indexes.**
- Unique `bookingRef`.
- `(tripId, status)` for manifests and occupancy.
- `(contact.mobile, createdAt desc)` for support lookup and retrieval verification.
- `(serviceDate, status)` for daily operations.
- `(createdBy.counterId, createdAt desc)` and `(createdBy.shiftId)` for counter reporting.
- `(status, hold.latestExpiresAt)` for the expiry worker.
- `(status, updatedAt)` for reconciliation queues.

**Lifecycle.** R1. Confirmed and completed bookings are permanent. Personal data is minimized and masked; deletion of the whole record is not permitted while financial retention applies (O-15). Cancellation changes state and adds a refund record; it never deletes the booking.

### 8.2 Why passengers are embedded but tickets are not

A booking's passengers are a bounded list that belongs to one purchase and must be read as a unit. Embedding them gives:

- one read for ticket retrieval and manifest generation;
- immutability of the passenger list as sold;
- no orphaned passenger records.

Tickets are separate because:

- each passenger has an independent ticket lifecycle (issued, voided, reprinted);
- ticket numbers and QR hashes need their own unique constraints;
- ticket validation (O-12) will later attach events to a ticket without growing the booking;
- a voided ticket must remain queryable and auditable independently.

### 8.3 `tickets`

**Responsibility.** The per-passenger travel artifact. It is what is printed, scanned, voided, or reprinted. It is not the financial record; the booking and payment remain authoritative for money.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `ticketNumber` | string | Unique; printed identifier |
| `bookingId` | ObjectId | Required reference |
| `bookingRef` | string | Snapshot |
| `passengerId` | ObjectId | Required; references the embedded passenger |
| `tripId` | ObjectId | Required reference |
| `seatId`, `seatLabel` | string | Snapshot |
| `segment` | object | Half-open interval and stop names snapshot |
| `status` | enum | `issued`, `voided` |
| `bookingRefOnTicket` | string | Denormalized print value; must equal the booking |
| `qrTokenHash` | string | SHA-256 (or HMAC with a server pepper) of the raw token |
| `qrTokenPrefix` | string | Short non-secret prefix for support and logs |
| `qrVersion` | int | Payload format version |
| `issuedAt` | Date | Required |
| `issuedBy` | object | `{actorType, actorId, counterId?, shiftId?}` |
| `reprintCount` | int | Starts at 0; incremented on each reprint |
| `lastReprintAt`, `lastReprintBy` | Date, ObjectId | Set on reprint |
| `voidedAt`, `voidedBy` | Date, ObjectId | Set on void |
| `voidReasonCode` | string | Required when voided |
| `snapshot` | object | Passenger name, origin/destination names, departure, fare; immutable |

**Relationships and embedding.** The printable snapshot is embedded because a reprint must reproduce the original even if master data changes. The QR raw token is **never stored**; only its hash and a non-secret prefix. Validation events are deferred until O-12 decides whether boarding validation exists.

**Validation and constraints.**
- Unique `ticketNumber`.
- Unique `(bookingId, passengerId)` so one passenger cannot receive two tickets.
- Unique `qrTokenHash` (sparse, for tickets with QR enabled).
- `ticketNumber` and `qrTokenHash` are immutable once issued.
- `status` transitions: `issued → voided`. A voided ticket is never reactivated; a correction issues a new ticket under a new number and records the link in audit.
- A reprint never changes `ticketNumber`, never creates a booking, and never changes inventory. It only increments `reprintCount` and records the actor.
- QR rotation, if approved, issues a new token version and invalidates the old hash; this is deferred.

**Indexes.** Unique `ticketNumber`; unique `(bookingId, passengerId)`; unique sparse `qrTokenHash`; `(tripId, status)`. Queries for all tickets of a booking use the `(bookingId, passengerId)` prefix; no separate `(bookingId)` index is needed.

**Lifecycle.** R1. Voided tickets remain. Reprint history is represented by counters plus audit events, not by duplicating the ticket document. If O-10 requires a printable reprint log, `audit_events` supplies it.

### 8.4 Retrieval and privacy

Booking retrieval is a read path with its own abuse risk.

- The public lookup is by `bookingRef` plus an approved verification factor (O-07). The database supports mobile match or a time-limited retrieval token.
- Responses never include full payment instrument data; only masked references and status.
- Support lookup is permission-scoped and audited.
- Indexes on `contact.mobile` exist for support and verification, but public endpoints must be rate-limited per IP and per PNR to prevent enumeration.

---

## 9. Payments, Provider Events, and Refunds

Money is modeled in three separate collections because the three concerns have different lifecycles:

- `payments` — the attempt and its normalized state;
- `payment_events` — the immutable record of what the provider told us;
- `refunds` — a separate obligation and execution trail.

Collapsing them would make duplicate detection, reconciliation, and audit ambiguous.

### 9.1 `payments`

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `paymentRef` | string | Unique; internal and provider-facing reference |
| `bookingId` | ObjectId | Required reference |
| `bookingRef` | string | Snapshot |
| `attemptNo` | int | Starts at 1 per booking; monotonic |
| `channel` | enum | `online`, `counter` |
| `method` | enum | `gateway`, `card`, `cash`, `bkash`, `nagad`, `rocket`, `other`; final list pending O-05 |
| `provider` | string | Adapter name; `null` for cash |
| `amountMinor`, `currency` | int, string | Must equal the quote total and currency |
| `status` | enum | `initiated`, `pending`, `succeeded`, `failed`, `cancelled`, `expired` |
| `providerIntentId` | string | Unique per provider when present |
| `providerPaymentId` | string | Unique per provider when present |
| `quoteId` | ObjectId | The quote being paid |
| `fareVersionId` | ObjectId | Snapshot for dispute |
| `idempotencyKey` | string | Client/operation key used to create the attempt |
| `requestedAt`, `expiresAt` | Date | `expiresAt` from quote/hold policy (O-04) |
| `completedAt` | Date | Set on terminal state |
| `failureCode`, `failureMessage` | string | Safe, non-sensitive |
| `collectedBy` | object | `{staffId, counterId, shiftId}` for cash and counter card |
| `refundedAmountMinor` | int | Monotonic; guarded by the refund transaction |
| `reconciliation` | object | `{state, attempts, lastCheckedAt, note}` |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Bookings, shifts, and refunds reference payments. Nothing about the booking is embedded beyond snapshots needed for reconciliation.

**Validation and constraints.**
- Unique `(bookingId, attemptNo)`.
- Unique partial `(provider, providerPaymentId)` where `providerPaymentId` exists.
- Unique partial `(provider, providerIntentId)` where `providerIntentId` exists.
- **Proposed unique partial `(bookingId)` where `status = "succeeded"`** — at most one successful capture per booking. A second capture becomes an exception and a refund obligation rather than a second success. Marked **[P]** because it is a financial-policy assertion; it is recommended because it makes double capture impossible at the database level.
- `amountMinor > 0`; integer only.
- State transitions are guarded: `initiated → pending → succeeded | failed | cancelled | expired`. A terminal state does not move backward. `succeeded` is never reset by a duplicate event.
- `refundedAmountMinor <= amountMinor`, enforced in the refund transaction.
- A cash payment is created only with a server-derived counter, shift, and agent, and only after inventory is held.

**Indexes.** Unique `paymentRef`; unique `(bookingId, attemptNo)`; unique partial provider identifiers; `(status, requestedAt)` for reconciliation; `(collectedBy.shiftId, method)` for shift reconciliation; `(reconciliation.state, reconciliation.lastCheckedAt)`. Queries for all attempts of a booking use the `(bookingId, attemptNo)` prefix; no separate `(bookingId)` index is needed.

**Lifecycle.** R1. The original attempt is never deleted or overwritten. Corrections are new records.

### 9.2 `payment_events`

**Responsibility.** An immutable, deduplicated record of each provider callback or polled status transition. It is the evidence that a webhook was received and how it was handled.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `provider` | string | Required |
| `eventId` | string | Provider's unique event identifier |
| `eventType` | string | Normalized type: `payment_succeeded`, `payment_failed`, `refund_succeeded`, `refund_failed`, `unknown` |
| `receivedAt` | Date | Required |
| `signatureVerified` | boolean | Must be `true` before processing |
| `payloadHash` | string | Hash of the raw body for tamper evidence |
| `normalized` | object | Minimal fields: amount, currency, provider references, status |
| `paymentId`, `bookingId` | ObjectId | Resolved when possible |
| `processingStatus` | enum | `received`, `processed`, `ignored`, `rejected` |
| `processingAttempts` | int | Incremented on each attempt |
| `processedAt` | Date | Set on terminal handling |
| `lastError` | string | Safe, truncated |

**Relationships and embedding.** A separate collection with one document per event. The full raw payload is **not** stored by default: it may contain personal or instrument data, and the normalized fields plus hash are sufficient for reconciliation. If dispute policy later requires raw retention, it must be encrypted and access-controlled (O-15).

**Validation and constraints.**
- Unique `(provider, eventId)`. This is the primary duplicate defence.
- Duplicate insert raises a duplicate-key error, which the handler treats as "already received" and acknowledges without reprocessing.
- `signatureVerified = false` events are stored as `rejected` for security review but are never processed.
- Processing is a guarded transition `received → processed | ignored | rejected`, conditional on the current status, so two workers cannot both apply the same event.
- An event whose amount or currency does not match the payment is recorded but not applied; it raises a reconciliation case.

**Indexes.** Unique `(provider, eventId)`; `(paymentId)`; `(processingStatus, receivedAt)`; `(receivedAt)`.

**Lifecycle.** R1. Retention is financial evidence dependent (O-15); never TTL-deleted.

### 9.3 `refunds`

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `refundRef` | string | Unique |
| `bookingId` | ObjectId | Required reference |
| `paymentId` | ObjectId | Required reference |
| `ticketIds` | ObjectId[] | Tickets voided or refunded |
| `amountMinor`, `currency` | int, string | Must not exceed the refundable balance |
| `method` | enum | `provider_reversal`, `cash`, `credit`, `manual`; O-06 |
| `reasonCode`, `policyCode` | string | Required; references controlled vocabulary |
| `status` | enum | `requested`, `approved`, `rejected`, `pending`, `succeeded`, `failed`, `cancelled` |
| `requestedBy`, `requestedAt` | ObjectId, Date | Required |
| `approvedBy`, `approvedAt` | ObjectId, Date | Required for approval; separation of duties |
| `providerRefundId` | string | Unique per provider when present |
| `processedAt` | Date | Set on success |
| `failureCode`, `failureMessage` | string | Safe |
| `notes` | string | Optional; required for manual methods |
| `evidence` | object | `{method, reference, receiptNumber, recordedBy}` for manual refunds |
| `idempotencyKey` | string | Operation key |
| `createdAt`, `updatedAt` | Date | Required |

**Relationships and embedding.** Tickets are referenced by identifier, not embedded, because a refund may cover several passenger tickets and each ticket retains its own state. The refund is a separate financial record from the payment so that partial and multiple refunds are representable.

**Validation and constraints.**
- Unique `refundRef`; unique sparse `(provider, providerRefundId)`.
- `amountMinor > 0` and integer.
- Sum of non-rejected refunds must not exceed the payment's `amountMinor`. Enforced inside the refund transaction with a guarded update on `payments.refundedAmountMinor`, for example an update pipeline that increments only while the new total stays within the captured amount, or a conditional update using `$expr`.
- Approval cannot be performed by the requester when separation of duties is enabled (O-08).
- Approval amount must be within the approver's role limit.
- `succeeded` requires `processedAt` and either a provider reference or manual evidence.
- A failed refund remains visible and retryable; retries reuse the same `refundRef` and provider idempotency key.

**Indexes.** Unique `refundRef`; `(bookingId)`; `(paymentId)`; `(status, requestedAt)`; `(requestedBy, requestedAt desc)`; `(approvedBy, approvedAt desc)`; `(processedAt)`.

**Lifecycle.** R1. Never deleted. A rejected refund is retained as evidence of the decision.

### 9.4 Booking and payment consistency: transaction boundaries

| Operation | Records written | Atomicity mechanism | External call |
|---|---|---|---|
| Create quote | `fare_quotes` | Single insert; totals validated | None |
| Hold one seat | `seat_inventory`, `bookings` (attempt) | Conditional update + booking write; transaction recommended for the pair | None |
| Hold multiple seats | `bookings`, N x `seat_inventory`, `audit_events`, `outbox_events` | **Transaction** | None |
| Start payment | `payments` (attempt row), `bookings.paymentSummary` | Transaction or guarded sequential writes; unique `(bookingId, attemptNo)` | Provider intent created **before** commit or reconciled after; never inside the transaction |
| Receive webhook | `payment_events`, `payments`, possibly `bookings` | Unique event insert, then guarded transition | Signature verification before any write |
| Confirm booking | `bookings`, N x `seat_inventory`, `payments`, `tickets`, `audit_events`, `outbox_events` | **One transaction** | None |
| Issue ticket | Same transaction as confirmation | Unique `(bookingId, passengerId)` | None |
| Cancel booking | `bookings`, N x `seat_inventory`, `refunds` (if owed), `audit_events`, `outbox_events` | **Transaction** | None |
| Execute refund | `refunds`, `payments.refundedAmountMinor`, `audit_events` | **Transaction** with guarded balance update | Provider call before or after commit, never inside |
| Fail/expire booking | `bookings`, `seat_inventory` (release), `audit_events` | Conditional writes; transaction when both change | None |

**Rules that apply to every row:**

1. The transaction is opened only after authorization and input validation.
2. No provider or messaging call occurs inside a transaction. If a provider call must happen first, its result is persisted and reconciled; if it happens after commit, the outbox drives it.
3. Audit and outbox are written **inside** the same transaction as the business change, so evidence and side effects cannot be lost independently.
4. A transaction that cannot prove all its preconditions aborts; no partial ticket, partial hold, or partial refund is left behind.
5. Retries use stable identifiers, so a repeated commit is idempotent.

### 9.5 Confirmation: payment success never issues a ticket

The confirmation use case is the only code path allowed to set `bookings.status = "confirmed"` and create tickets. It runs in one transaction and asserts, in order:

1. The booking exists and is in `PaymentReceived` or `ConfirmationPending`.
2. A `payments` record for this booking is `succeeded`, its amount and currency equal the booking's fare snapshot, and it is not already consumed by another booking.
3. For every `reservationRef`:
   - the seat document exists;
   - the reservation exists, is owned by this booking, is `held`, and has `expiresAt > now`;
   - no other active reservation overlaps it;
   - the trip is still sellable and the layout version matches.
4. The quote referenced by the booking has not been consumed by a different booking.
5. Only then:
   - each reservation transitions `held → confirmed`;
   - the booking transitions to `confirmed`;
   - one ticket per passenger is inserted with unique numbers and QR hashes;
   - `paymentSummary` is reconciled;
   - audit events and outbox events are inserted.

If any assertion fails, the transaction aborts. The booking then moves to `ConfirmationFailed` and a refund obligation is created. The provider event is still marked processed, because the provider did its job; the failure is ours and must be compensated.

### 9.6 Duplicate payment events and duplicate confirmations

| Scenario | Database behaviour |
|---|---|
| Same provider event delivered twice | Second insert fails on unique `(provider, eventId)`; handler acknowledges; no state change |
| Two different events both claim success for the same payment | First guarded transition to `succeeded` wins; second sees a terminal state and is `ignored` |
| Two payment attempts both succeed | Partial unique `(bookingId)` where `status = "succeeded"` allows only one; the second capture becomes a duplicate-payment exception and refund |
| Confirmation called twice | Second call sees `status = "confirmed"` and returns the existing ticket set; unique `(bookingId, passengerId)` blocks duplicate tickets |
| Webhook arrives after hold expiry | Payment is recorded as succeeded, confirmation fails, refund obligation created; the seat is not taken from a newer passenger |
| Webhook arrives for an unknown booking | Stored as `received`/`rejected` for reconciliation; never confirms anything |

### 9.7 Failed, expired, and abandoned bookings

- A hold that expires without payment moves to `HoldExpired`; its reservations are marked `expired` by the sweeper or ignored by the guard; no ticket exists; no refund is owed.
- A payment attempt that fails moves to `failed`; the booking may return to a retry state only if policy allows and the hold is still valid. Otherwise a new booking attempt is required.
- A booking whose payment succeeded but whose confirmation guard failed is never silently cancelled. It becomes `ConfirmationFailed` and a `refunds` record is created with status `requested`, awaiting the approved policy and authority.
- A booking cancelled before payment leaves no refund; the payment intent is cancelled or allowed to expire, and the reservations are released.
- Every terminal state keeps the full trail: booking, payment attempts, events, tickets (if any), refunds, and audit.

---

## 10. Platform and Configuration Collections

### 10.1 `company_settings`

**Responsibility.** A singleton document holding company identity and the **approved** values of configurable policy, so the application never hard-codes an unapproved business rule.

| Field | Type | Rule |
|---|---|---|
| `_id` | string | Fixed value `"company"`; enforces the singleton |
| `legalName`, `displayName` | string | Required |
| `registrationNo` | string | Optional; tax/company registration (O-10) |
| `address`, `contact` | object | Optional; operational and receipt details |
| `currency` | string | ISO-4217; `BDT` expected (O-11) |
| `timeZone` | string | IANA zone; `Asia/Dhaka` expected (O-11) |
| `defaultLocale` | string | `bn` or `en`; O-11 |
| `policies` | object | Named policy values with approval metadata; see below |
| `featureFlags` | object | Technical toggles, not business policy |
| `rev` | int | Optimistic concurrency |
| `updatedBy`, `updatedAt` | Date | Required |

Each policy entry has the shape:

```js
{
  value: 600,                       // the approved value, or null
  unit: "seconds",
  status: "approved",               // "unset" | "proposed" | "approved"
  source: "O-04",
  approvedBy: ObjectId,
  approvedAt: Date,
  effectiveFrom: Date
}
```

Policy keys are the configuration seams for the open decisions, for example `hold.onlineSeconds`, `hold.counterSeconds`, `payment.graceSeconds`, `refund.policyCode`, `party.maxSize`, `fare.applicability`, `shift.singleOpenPerCounter`, `retention.bookingDays`. A policy with `status: "unset"` is not a default; the feature that depends on it must refuse to operate until it is approved. This prevents an assumption from silently becoming behaviour.

**Validation and constraints.** Singleton by fixed `_id`. `currency` cannot change once any booking exists. A policy value must be written through a use case that requires `policy.manage` authority and produces an audit event.

**Indexes.** None beyond `_id`.

**Lifecycle.** One document for the company lifetime. Every policy change is audited; history lives in `audit_events`, not in an unbounded embedded array.

### 10.2 `reason_codes`

**Responsibility.** A controlled vocabulary for cancellations, refunds, voids, cash corrections, discounts, disruptions, and reprints. Free-text reasons are not accepted for sensitive actions.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `code` | string | Unique; stable |
| `domain` | enum | `booking`, `payment`, `refund`, `cash`, `trip`, `inventory`, `discount` |
| `label` | string | Display text |
| `requiresNote` | boolean | Whether a free-text note is mandatory |
| `status` | enum | `active`, `retired` |
| `sortOrder` | int | Optional display order |

**Validation and constraints.** Unique `code`. `domain` is immutable. A code referenced by any record cannot be deleted, only retired.

**Indexes.** Unique `code`; `(domain, status, sortOrder)`.

**Lifecycle.** R4.

### 10.3 `audit_events`

**Responsibility.** Append-only evidence of every sensitive action and every denied attempt on a sensitive capability. It is the authoritative answer to who did what, to which record, when, from where, and why.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `eventId` | string | Unique; stable idempotency key for the audit write |
| `occurredAt` | Date | Server time; required |
| `actor` | object | `{type, id, displayName?, roleCodes[]}` snapshot |
| `context` | object | `{counterId?, shiftId?, deviceId?, requestId, ipHash?}` |
| `action` | string | Capability name, for example `refund.approve` |
| `entityType`, `entityId` | string, string | Target |
| `bookingId`, `paymentId`, `ticketId`, `tripId` | ObjectId | Optional cross-references |
| `outcome` | enum | `allowed`, `denied`, `failed` |
| `reasonCode` | string | Required where policy demands a reason |
| `changes` | object | Bounded `{before, after}` containing only changed fields |
| `correlationId` | string | Request trace identifier |
| `hash`, `prevHash` | string | Optional tamper-evidence chain (AQ-16) |

**Relationships and embedding.** One event per document. It never embeds the full target document; a bounded before/after of changed fields is sufficient and avoids turning audit into a PII store.

**Validation and constraints.**
- `eventId` unique, which makes an audit write idempotent.
- No update or delete operations are permitted. This is enforced by database role, not only by application code.
- String fields are length-capped; `changes` is size-capped.
- The audit write participates in the same transaction as the sensitive change; if it fails, the change fails.
- Audit is separate from application logs, which are operational and retention-limited.

**Indexes.** `(entityType, entityId, occurredAt desc)`; `(actor.id, occurredAt desc)`; `(action, occurredAt desc)`; `(occurredAt desc)`; `(bookingId, occurredAt desc)`; `(outcome, action, occurredAt desc)`.

**Lifecycle.** R2. Never TTL-deleted. Archival, if approved, preserves queryability or moves to cold storage with an integrity check.

### 10.4 `notifications`

**Responsibility.** A durable intent and delivery outcome for each outbound message. It is not the message provider's log.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `notificationId` | string | Unique |
| `outboxEventId` | ObjectId | Required; idempotency anchor |
| `bookingId` | ObjectId | Optional reference |
| `channel` | enum | `sms`, `email`, `whatsapp`; final list pending O-10/O-17 |
| `templateCode`, `templateVersion` | string, int | Required |
| `recipient` | object | Masked value plus a hash; raw value only if policy permits |
| `status` | enum | `queued`, `sending`, `sent`, `delivered`, `failed`, `suppressed` |
| `attempts` | int | Starts at 0 |
| `providerMessageId` | string | Optional |
| `lastError` | string | Safe, truncated |
| `contentHash` | string | Hash of the rendered content |
| `sentAt`, `deliveredAt` | Date | Optional |
| `createdAt`, `updatedAt` | Date | Required |

**Validation and constraints.** Unique `(outboxEventId, channel)` prevents two intents for the same event and channel. The message body is not stored in full by default; template code, version, parameters hash, and delivery status are enough for support and retry, while avoiding a second PII store.

**Indexes.** Unique `notificationId`; unique `(outboxEventId, channel)`; `(status, createdAt)`; `(bookingId)`.

**Lifecycle.** R3. Retained briefly for support and retry, then archived or purged per O-15.

### 10.5 `outbox_events`

**Responsibility.** Guarantees that a side effect (notification, reconciliation trigger, report refresh) is not lost after a committed business change, without calling an external service inside the transaction.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `eventId` | string | Unique |
| `type` | string | For example `booking.confirmed`, `payment.succeeded`, `refund.failed` |
| `aggregateType`, `aggregateId` | string, ObjectId | What changed |
| `payload` | object | Minimal references and safe fields only; no full document, no PII beyond identifiers |
| `occurredAt` | Date | Required |
| `status` | enum | `pending`, `processing`, `dispatched`, `failed`, `dead` |
| `availableAt` | Date | Earliest dispatch time; supports backoff |
| `attempts`, `maxAttempts` | int | Bounded retry |
| `leaseOwner` | string | Worker identity |
| `leaseExpiresAt` | Date | Lease expiry |
| `lastError` | string | Safe |
| `dispatchedAt` | Date | Set on success |

**Claim pattern.**

```js
const event = await outbox.findOneAndUpdate(
  { status: "pending", availableAt: { $lte: now } },
  {
    $set: {
      status: "processing",
      leaseOwner: workerId,
      leaseExpiresAt: new Date(now.getTime() + leaseMs)
    },
    $inc: { attempts: 1 }
  },
  { sort: { availableAt: 1 }, returnDocument: "after" }
);
```

A crashed worker leaves a lease that expires and becomes claimable again. Handlers are idempotent; at-least-once delivery is assumed.

**Indexes.** Unique `eventId`; `(status, availableAt)`; `(leaseExpiresAt)`; `(aggregateType, aggregateId)`.

**Lifecycle.** R3. Dispatched events are archived or purged after the retention window; dead events are surfaced for operations and never silently dropped.

### 10.6 `jobs`

**Responsibility.** Durable scheduled and background work: hold expiry, payment reconciliation, refund polling, report refresh, archival.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `jobType` | string | Required |
| `dedupeKey` | string | Optional; prevents duplicate scheduled instances |
| `runAt` | Date | Required |
| `status` | enum | `pending`, `leased`, `completed`, `failed`, `dead` |
| `attempts`, `maxAttempts` | int | Bounded |
| `leaseOwner`, `leaseExpiresAt` | string, Date | Lease |
| `payload` | object | Bounded; references rather than documents |
| `lastError` | string | Safe |
| `completedAt` | Date | Optional |
| `createdAt`, `updatedAt` | Date | Required |

**Validation and constraints.** Unique partial `dedupeKey` where `dedupeKey` exists and `status in ("pending", "leased")`, so a schedule cannot enqueue the same logical job twice. Claim uses the same atomic lease pattern as the outbox. Handlers are idempotent.

**Indexes.** `(status, runAt)`; `(leaseExpiresAt)`; unique partial `(dedupeKey)`; `(jobType, status)`.

**Lifecycle.** R3. Completed jobs are pruned on a schedule; failures are inspectable.

### 10.7 `idempotency_records`

**Responsibility.** Stores the outcome of a state-changing request so that a retry with the same key returns the same result instead of repeating the effect.

| Field | Type | Rule |
|---|---|---|
| `_id` | ObjectId | Internal key |
| `actorId` | string | Authenticated user or trusted channel identity |
| `operation` | string | For example `booking.create`, `payment.start`, `refund.create` |
| `key` | string | Client-supplied idempotency key |
| `requestHash` | string | Hash of the canonicalized request |
| `status` | enum | `in_progress`, `completed`, `failed` |
| `lockedUntil` | Date | Prevents a permanently stuck `in_progress` record |
| `responseStatus` | int | Stored HTTP-equivalent status |
| `responseBody` | object | Bounded, redacted response |
| `resourceType`, `resourceId` | string, ObjectId | Created or affected resource |
| `createdAt`, `completedAt`, `expiresAt` | Date | Required |

**Validation and constraints.** Unique `(actorId, operation, key)`. A replay with the same `requestHash` returns the stored outcome. A replay with a different hash is rejected as `IDEMPOTENCY_CONFLICT` and never executes. If a record is `in_progress` past `lockedUntil`, a retry may take over, but only after confirming the underlying operation's state.

**Indexes.** Unique `(actorId, operation, key)`; `(expiresAt)` as a TTL hygiene index; `(status, lockedUntil)`.

**Lifecycle.** R3. Expiry is housekeeping only: correctness during the replay window relies on the unique key and stored outcome, not on the record still existing after the window. The retention window must exceed the maximum plausible client retry interval.

---

## 11. Validation and Integrity Rules

### 11.1 Validation matrix

| Collection | MongoDB validator enforces | Application must enforce | Database constraint |
|---|---|---|---|
| `seat_inventory` | `tripId`, `seatId` required; reservation status enum; integer indexes; `originIndex < destinationIndex`; array bounded | Segment validity against trip; ownership; expiry; trip sellability; quote match | Unique `(tripId, seatId)`; conditional predicate for overlap |
| `bookings` | Required fields; status enum; integer money; passenger array bounds | Totals reconcile; seats belong to trip layout; status transitions; payment match | Unique `bookingRef`; unique partial succeeded payment per booking |
| `tickets` | Required fields; status enum; hash format | One per passenger; void only by authority; reprint limits | Unique `ticketNumber`; unique `(bookingId, passengerId)`; unique sparse `qrTokenHash` |
| `payments` | Required fields; status enum; positive integer amount | Amount equals quote; provider identifiers match; transition legality | Unique `(bookingId, attemptNo)`; unique partial provider ids; proposed one success per booking |
| `payment_events` | Provider/event required; status enum | Signature verification before processing; amount match | Unique `(provider, eventId)` |
| `refunds` | Required fields; status enum; positive amount | Approval authority; refundable balance; evidence for manual methods | Unique `refundRef`; unique sparse provider id; guarded balance update |
| `shifts` | Counter/agent required; status enum; money integers | Variance reason; pending exceptions; authority | Partial unique open shift per counter |
| `fare_versions` | Version positive; method/status enums; currency | Complete pair coverage; no effective-range overlap; approval | Unique `(routeId, direction, version)` |
| `fare_entries` | Integer indexes; `origin < destination`; positive amount | Currency match; category validity | Unique `(fareVersionId, originIndex, destinationIndex, categoryCode)` |
| `trips` | Required fields; status enums; contiguous stop times | Route/layout version match; immutability after sales | Unique `tripCode`; unique departure tuple |
| `routes` | Ordered stops; status enum | Contiguity; no duplicate stop; immutability once published | Unique `(code, direction, version)` |
| `seat_layouts` | Seats array; status enum | Unique labels and seat ids; capacity match | Unique `(layoutCode, version)` |
| `outbox_events`, `jobs` | Status enums; dates | Lease claim; idempotent handler | Unique `eventId`; unique partial `dedupeKey` |
| `idempotency_records` | Required actor/operation/key; status enum | Request hash comparison; takeover rule | Unique `(actorId, operation, key)` |
| `audit_events` | Required actor/action/entity/outcome | Reason requirement; redaction; size caps | Append-only database role; unique `eventId` |

### 11.2 Cross-document invariants and where they are enforced

| Invariant | Enforcement |
|---|---|
| No overlapping active reservation on one seat and trip | Conditional atomic write on `seat_inventory` (§7.6) |
| A multi-seat booking holds all seats or none | Transaction over booking and all seat documents (§7.10) |
| Confirmed booking has one confirmed interval per seat | Confirmation transaction (§9.5) |
| Confirmed booking has exactly one succeeded payment of the quoted amount | Booking/payment check in the confirmation transaction; partial unique index as a backstop |
| A ticket exists for every confirmed passenger and only then | Tickets inserted in the confirmation transaction; unique `(bookingId, passengerId)` |
| Sum of refunds never exceeds captured amount | Guarded update on `payments.refundedAmountMinor` inside the refund transaction |
| One open shift per counter | Partial unique index; policy seam if O-09 changes |
| A trip's inventory covers every sellable seat | Publish-time count check; missing document fails closed |
| Audit exists for every sensitive change | Same-transaction audit write; change aborts if audit cannot commit |
| A provider event is processed at most once | Unique `(provider, eventId)` plus guarded event status transition |
| A client retry cannot repeat a mutation | Unique idempotency key plus stored outcome |
| A published route, layout, or fare version is immutable | Application forbids edits; new version required; audit records the change |

### 11.3 Normalization and data-quality rules

- **Money.** Always `{amountMinor: int, currency: string}`. No floats anywhere, including derived fields. Arithmetic is done in integer minor units.
- **Names.** Store display text as provided, but trim and collapse whitespace; do not case-fold the stored value. Search uses normalized fields or aliases.
- **Mobile numbers.** Normalize to E.164 where country is known; retain the original only if policy requires it. Duplicate detection uses the normalized form.
- **Dates.** Instants are UTC `Date`. `serviceDate` is a business-date string and is never derived from a UTC timestamp at read time.
- **Enums.** Lowercase snake case. Unknown values are rejected, not passed through.
- **Identifiers from clients.** Treated as untrusted. A client-supplied `counterId`, `shiftId`, `amountMinor`, `fareVersionId`, `expiry`, or `status` is ignored or rejected; the server re-derives it.
- **Free text.** Length-bounded; never interpolated into a query or a rendered template without escaping.
- **Unknown fields.** Rejected at the transport and application boundary; validators use `additionalProperties: false` on critical collections where practical.

### 11.4 Schema evolution

- Documents may carry an optional `schemaVersion` integer where a shape change is expected; readers tolerate its absence.
- Changes follow expand-contract: add optional field, dual-write, backfill, switch reads, then remove the old field in a later release.
- A published version record (`routes`, `seat_layouts`, `fare_versions`) is never migrated in place if that would change its meaning; a new version is created.
- Index builds are explicit, monitored operations, not an implicit side effect of deploy.
- Validators are loosened before a backfill and tightened after it, never the reverse.

---

## 12. Lifecycle and Retention

### 12.1 Per-collection lifecycle

| Collection | Created | Active period | Terminal state | Archive or purge |
|---|---|---|---|---|
| `staff_profiles` | Onboarding | Employment | `deactivated` | Never purge while referenced; R4 |
| `passenger_profiles` | Registration | Account life | `deactivated` | Privacy-driven purge of profile only; bookings remain; O-15 |
| `roles` | Configuration | In use | `retired` | Retain; R4 |
| `counters` | Configuration | Operation | `inactive` | Retain; R4 |
| `counter_assignments` | Assignment | Until `validTo` or revocation | `ended`/`revoked` | Retain with audit; R4 |
| `shifts` | Shift open | Until verification | `verified` | Retain financial period; R1 |
| `cash_exceptions` | Exception | Until decision | `approved`/`rejected` | Retain; R1 |
| `stops`, `routes`, `buses`, `seat_layouts` | Configuration | Published use | `retired` | Retain versions; R4 |
| `trips` | Schedule | Until completion/cancellation | `completed`/`cancelled` | Archive after retention; R1/R3 |
| `fare_versions`, `fare_entries` | Pricing change | Effective window | `retired` | Retain while referenced by any booking; R4 |
| `fare_quotes` | Quote request | Until expiry or consumption | `expired`/`consumed`/`void` | Short TTL permitted; R5 |
| `seat_inventory` | Trip publish | Until trip archival | Archived with trip | Remove only after trip retention; R1/R3 |
| `bookings` | Purchase | Until travel and refund closure | `completed`/`cancelled`/`refunded` | Financial retention; R1 |
| `tickets` | Confirmation | Travel life | `voided` or retained issued | Financial retention; R1 |
| `payments` | Payment start | Until terminal + refund window | `succeeded`/`failed`/`expired` | Financial retention; R1 |
| `payment_events` | Provider callback | Processing | `processed`/`ignored`/`rejected` | Financial retention; R1 |
| `refunds` | Refund request | Until success/failure closure | `succeeded`/`failed`/`rejected` | Financial retention; R1 |
| `audit_events` | Sensitive action | Permanent | Append-only | Archive only with integrity proof; R2 |
| `notifications` | Outbox dispatch | Delivery attempts | `delivered`/`failed`/`suppressed` | Purge or archive after support window; R3 |
| `outbox_events` | Business transaction | Dispatch | `dispatched`/`dead` | Purge after retention; R3 |
| `jobs` | Schedule or trigger | Execution | `completed`/`dead` | Prune completed; R3 |
| `idempotency_records` | State-changing request | Replay window | `completed`/`failed` | TTL after window; R3 |

### 12.2 Archival and purge principles

1. **Financial and audit records are never deleted by a routine job.** They are archived only under an approved retention schedule (O-15) with verifiable integrity.
2. **Archive is not mutation.** Archiving a trip moves or marks its inventory and derived read data; it does not rewrite booking, payment, or audit records.
3. **PII minimization precedes deletion.** If a passenger profile must be removed, the booking retains only what financial and legal obligations require, with direct identifiers minimized or pseudonymized.
4. **Purge is a privileged, audited job.** It runs with a separate database role, has a dry-run mode, and emits counts and a manifest.
5. **Legal hold overrides retention.** A hold flag prevents purge of affected records.
6. **TTL is housekeeping only.** TTL indexes may exist on `fare_quotes`, `idempotency_records`, and similar transient collections. No TTL index may be the sole mechanism for a correctness rule, and no TTL index is placed on financial or audit collections.

### 12.3 Trip archival

When a trip is completed and its retention window is reached:

1. Confirm no open refund, dispute, or cash exception references the trip.
2. Export or mark the trip's `seat_inventory` documents and the trip record as archived.
3. Keep bookings, tickets, payments, refunds, and audit events under their own retention classes.
4. Remove the live inventory documents only after the booking retention period no longer requires them for dispute reconstruction.

This keeps the hot `seat_inventory` collection bounded by active and recent trips rather than by company history.

---

## 13. State Machines

Every state field is a guarded transition, not a free assignment. The application layer is the only writer, and each transition records actor, time, and reason where required. The diagrams below are the authoritative enumeration of allowed states; a transition not shown is rejected.

### 13.1 Booking

```mermaid
stateDiagram-v2
    [*] --> Searching
    Searching --> HoldCreated
    HoldCreated --> PaymentPending
    HoldCreated --> HoldExpired
    PaymentPending --> PaymentFailed
    PaymentPending --> PaymentReceived
    PaymentPending --> HoldExpired
    PaymentReceived --> ConfirmationPending
    ConfirmationPending --> Confirmed
    ConfirmationPending --> ConfirmationFailed
    ConfirmationFailed --> RefundPending
    Confirmed --> Cancelled
    Confirmed --> Completed
    Confirmed --> NoShow
    Cancelled --> RefundPending
    RefundPending --> Refunded
    HoldExpired --> [*]
    PaymentFailed --> [*]
    Refunded --> [*]
    Completed --> [*]
    NoShow --> [*]
```

| Transition | Guard |
|---|---|
| `Searching → HoldCreated` | Segment valid, trip sellable, all seats held atomically |
| `HoldCreated → PaymentPending` | Payment intent created for the quoted amount |
| `PaymentPending → PaymentReceived` | Verified provider success for this payment and amount |
| `PaymentReceived → ConfirmationPending` | Confirmation use case accepted |
| `ConfirmationPending → Confirmed` | Ownership, unexpired hold, trip sellable, no overlap, payment match, tickets issued |
| `ConfirmationPending → ConfirmationFailed` | Any guard fails or retry budget exhausted |
| `PaymentPending → HoldExpired` | Server time past hold expiry and no successful payment |
| `Confirmed → Cancelled` | Cancellation policy permits and actor authorized (O-06) |
| `Confirmed → Completed` | Trip completion rule |
| `Confirmed → NoShow` | Approved no-show rule (O-06) |
| `Cancelled/ConfirmationFailed → RefundPending` | Refund owed under policy |
| `RefundPending → Refunded` | Refund succeeded or manual evidence recorded |

`Searching` is a UI and quote state and may not always be persisted as a booking document. When a booking record is created, it starts at `HoldCreated`. This does not change the state semantics.

### 13.2 Seat reservation

```mermaid
stateDiagram-v2
    [*] --> held
    held --> confirmed: payment verified and guards pass
    held --> expired: expiresAt reached
    held --> released: booking cancelled or hold abandoned
    confirmed --> released: cancellation approved
    expired --> [*]
    released --> [*]
```

| Transition | Guard |
|---|---|
| `held → confirmed` | Reservation exists, owned by the booking, `expiresAt > now`, no other active overlap, trip sellable |
| `held → expired` | `expiresAt <= now`; set by sweeper or booking expiry use case |
| `held → released` | Booking cancelled or hold abandoned; ownership required |
| `confirmed → released` | Cancellation policy allows release; ownership required |

Notes:

- `confirmed` is terminal for inventory purposes unless a cancellation releases it.
- `expired` and `released` are terminal and never reactivated. A re-sale creates a **new** `reservationId`.
- An extension under O-04 moves `expiresAt` forward without changing state, and must be a conditional update that introduces no overlap and is audited.
- The sweeper only performs `held → expired`; it never releases a confirmed interval.

### 13.3 Payment

```mermaid
stateDiagram-v2
    [*] --> initiated
    initiated --> pending
    initiated --> cancelled
    pending --> succeeded
    pending --> failed
    pending --> expired
    pending --> cancelled
    succeeded --> partially_refunded
    succeeded --> refunded
    partially_refunded --> refunded
    failed --> [*]
    expired --> [*]
    cancelled --> [*]
    refunded --> [*]
```

`succeeded`, `failed`, `expired`, `cancelled`, and `refunded` are terminal for the attempt. `partially_refunded` and `refunded` are derived from the sum of succeeded refunds and are updated only inside the refund transaction.

| Transition | Guard |
|---|---|
| `initiated → pending` | Provider intent accepted |
| `pending → succeeded` | Verified provider success; amount and currency match |
| `pending → failed` | Verified failure or definitive provider error |
| `pending → expired` | Attempt expiry reached without success |
| `pending → cancelled` | Booking cancelled before payment or intent cancelled by provider |
| `succeeded → partially_refunded` | At least one succeeded refund, remaining balance greater than zero |
| `succeeded/partially_refunded → refunded` | Succeeded refunds equal the captured amount |

A `failed`, `expired`, or `cancelled` payment never moves to `succeeded`. A duplicate success event for an already terminal payment is ignored, not reapplied.

### 13.4 Ticket

```mermaid
stateDiagram-v2
    [*] --> issued
    issued --> voided: authorized void with reason
    voided --> [*]
```

| Transition | Guard |
|---|---|
| `issued → voided` | Authorized actor, reason code, and refund/void policy satisfied; booking state consistent |

Reprint is **not** a ticket state. It is an audited event that increments `reprintCount` and never changes `status`, `ticketNumber`, or inventory.

Boarding validation is intentionally absent. If O-12 approves it, a separate state or event collection will be added rather than overloading `issued`.

### 13.5 Refund

```mermaid
stateDiagram-v2
    [*] --> requested
    requested --> approved
    requested --> rejected
    approved --> pending
    pending --> succeeded
    pending --> failed
    failed --> pending: retry within policy
    succeeded --> [*]
    rejected --> [*]
```

| Transition | Guard |
|---|---|
| `requested → approved` | Authorized approver, within limit, separation of duties satisfied, refundable balance sufficient |
| `requested → rejected` | Policy or authority denies; reason recorded |
| `approved → pending` | Execution started |
| `pending → succeeded` | Provider or manual evidence recorded |
| `pending → failed` | Definitive failure; balance is not consumed |
| `failed → pending` | Retry allowed; same `refundRef` and provider idempotency key |

A refund never moves from `rejected` to `approved`; a new request is required. A succeeded refund is immutable; a correction is a new refund or cash exception.

### 13.6 Counter shift

```mermaid
stateDiagram-v2
    [*] --> open
    open --> closed: agent closes with declaration
    closed --> verified: supervisor verification
    closed --> open: reopening approved and audited
    verified --> [*]
```

| Transition | Guard |
|---|---|
| `open → closed` | Closing declaration provided; unresolved exceptions either resolved or explicitly flagged under O-09 |
| `closed → verified` | Supervisor or finance authority; variance reason present when non-zero |
| `closed → open` | Only by an authorized administrator, with reason and audit; not permitted after verification |

`verified` is terminal. Corrections after verification are `cash_exceptions` records, never edits to the shift.

### 13.7 State storage rules

- The state value is a single enum field on the owning document.
- A transition is performed by a conditional update whose predicate includes the expected current state, so two concurrent transitions cannot both succeed.
- The transition and its audit event commit together.
- A transition that requires multiple documents runs in a transaction with every guard re-checked inside it.
- No client request names the target state directly; it names an intent (`confirm`, `cancel`, `approve`), and the server derives the allowed transition.

---

## 14. Database Security and Integrity

### 14.1 Authorization boundaries

- The database is not the authorization layer, but it is a boundary that must not be bypassable.
- The application uses a least-privilege database user: read/write on domain collections, no ability to bypass validators, no ability to modify audit records.
- A separate migration user owns index and validator changes.
- A separate read-only user serves analytics and reporting.
- No end-user credential can reach the database. All access is through the application or the worker.
- Counter and administrative authority is checked in the application before any query; queries are additionally scoped by counter, owner, or company as appropriate.

### 14.2 Sensitive information protection

| Data | Handling |
|---|---|
| Passenger name, mobile, email | Minimum necessary; masked in logs and support views; access audited |
| National ID or document number, if ever collected (O-07) | Avoid by default; if required, field-level encryption or tokenization plus restricted access |
| Payment instrument data | Never stored; provider-hosted entry only |
| Provider references | Stored; not secret, but access-controlled |
| QR token | Raw token never stored; hash plus non-secret prefix only |
| Session data | Owned by Better Auth; not duplicated in domain collections |
| Audit before/after | Bounded to changed fields; no full payload dumps |
| Backups | Encrypted at rest; access restricted; restore tested |
| Logs | Redacted; no tokens, card data, or full PII |

### 14.3 Financial record immutability

- `payments`, `payment_events`, `refunds`, `cash_exceptions`, and `shifts` are append-only in effect: state may move forward through guarded transitions, but amounts, references, and completed outcomes are never rewritten.
- A correction is a new record that references the original.
- `bookings.fareSnapshot` and `tickets.snapshot` are immutable after confirmation.
- Database role permissions deny `delete` on financial collections. A privileged purge requires an approved, audited maintenance procedure (O-15).

### 14.4 Audit integrity

- Audit records are written in the same transaction as the change they describe.
- The audit collection is append-only; the application role has `insert` and `find` but not `update` or `delete`.
- Denied attempts on sensitive capabilities are recorded with `outcome: "denied"`.
- Optional hash chaining (`prevHash`, `hash`) provides tamper evidence if AQ-16 approves it. Without a chain, immutability relies on access control and backups.
- Audit access and export are themselves audited.

### 14.5 Transaction consistency

- All multi-document invariants use a session with `readConcern: "snapshot"` and `writeConcern: {w: "majority"}`.
- Transactions are short, contain no network calls, and touch a bounded number of documents.
- Write conflicts and transient errors are retried within a budget; exhausted retries fail closed.
- Inventory reads used to make a write decision are served by the primary; secondary reads are reserved for tolerant reporting.
- The system never reports success for an operation whose commit outcome is unknown.

### 14.6 Backup and recovery considerations

- Continuous backup or point-in-time recovery is required for a production-like deployment.
- Restore drills must verify: referential integrity of bookings to trips, tickets to bookings, payments to bookings, inventory to trips, and audit continuity.
- RPO and RTO are open (O-15, AQ-10) and must be approved before launch.
- Backups must include Better Auth collections; restoring domain data without identity data would break attribution.
- A restore must never merge a stale inventory snapshot over newer live sales without an explicit reconciliation decision.

### 14.7 Integrity checks (operational)

Scheduled integrity jobs should detect, not silently repair:

| Check | Expected |
|---|---|
| Trip inventory completeness | `seat_inventory` count equals sellable seats for every published trip |
| Confirmed-without-ticket | Zero rows for confirmed bookings past a grace period |
| Ticket-without-confirmed-booking | Zero rows |
| Succeeded-payment-without-booking-state | Zero unexplained rows; reconciliation queue otherwise |
| Overlapping confirmed intervals per seat | Zero |
| Refunded total above captured amount | Zero |
| Orphaned references | Zero for trips, bookings, payments, tickets |
| Open shift duplicates per counter | Zero |
| Audit gap for sensitive actions | Zero |

Any non-zero result raises an operational incident. Repairs require approval and audit; the check must never auto-delete financial or inventory evidence.

---

## 15. Open Decisions, Assumptions, and Database Impact

No unresolved item is silently converted into a requirement. The table states what the schema already supports, what would need a change, and whether a recommended default exists. **Every row requires approval before it becomes behaviour.**

### 15.1 Business decisions O-01 to O-24

| ID | Decision | Database impact | Configurable without schema change? | Recommended default | Status |
|---|---|---|---|---|---|
| O-01 | Stop spelling and Vagga/Bhanga display | `stops.displayName`, `stops.aliases`, route and booking name snapshots | Yes, data only | Display `Vagga (Bhanga)`; index both `Vagga` and `Bhanga` as aliases | Requires approval |
| O-02 | Return direction | `routes.direction` and a separate return route; no schema change | Yes, data only | Forward route at launch; add return as a separate published route when confirmed | Requires approval |
| O-03 | Fare matrix method | `fare_versions.method`; `fare_entries` supports explicit pairs | Yes, per version | `pair_matrix`, because every sellable pair has an explicit auditable amount | Requires approval |
| O-04 | Hold duration, grace, extension | `reservations.expiresAt`, `company_settings.policies`, audit on extension | Yes | 10 min online, 5 min counter, no grace, supervisor-only extension (Stage 01 signal, not approved) | Requires approval |
| O-05 | Payment providers and counter methods | `payments.method`, `payments.provider`, `payment_events`, `refunds.method` | Partly; new methods may need enum and adapter registration | One online gateway plus cash at counter; add MFS methods after selection | Requires approval |
| O-06 | Cancellation and refund policy | `bookings.cancellation`, `refunds.policyCode`, `amountMinor`, approval fields | Yes, policy values and codes | No default is safe; policy must be approved before cancellation is enabled | Requires approval |
| O-07 | Guest checkout and minimum passenger fields | `passenger_profiles` optional; `bookings.passengers` optional fields; retrieval verification | Partly; required-field policy is configuration, new fields are additive | Guest checkout; name and mobile required, email optional, no national ID at launch | Requires approval |
| O-08 | Role matrix and authority limits | `roles.capabilities`, `roles.limits`, approval fields, `audit_events` | Yes | PRD baseline matrix; monetary limits unset means deny until approved | Requires approval |
| O-09 | Counter ownership, shifts, cash | `counters`, `counter_assignments`, `shifts`; partial unique open-shift index | Partly; changing to shared counters requires index and validation change | One agent per counter per shift; opening float and variance reason required | Requires approval |
| O-10 | Ticket format, QR, print, channels, VAT | `tickets` QR and snapshot fields, `notifications.channel`, `company_settings.registrationNo` | Partly; channel enum extension | Digital QR plus browser/PDF print; SMS and email | Requires approval |
| O-11 | Language, numerals, currency, time zone | `company_settings.currency`, `timeZone`, `defaultLocale`; money fields | Yes; currency immutable after first booking | BDT, `Asia/Dhaka`, Bangla and English | Requires approval |
| O-12 | Boarding/alighting validation | No collection yet; `tickets.qrTokenHash` and `qrVersion` prepare for it | Feature flag only until a validation collection is added | Not in MVP | Requires approval |
| O-13 | Expected scale | Index capacity, sharding readiness, archival frequency; no logical schema change | Operational | Unknown; design assumes a single-company, multi-counter operation | Requires approval |
| O-14 | Outage procedure and unconfirmed cash | `cash_exceptions.type = unconfirmed_sale`; no offline sales collection | Procedure only; D-06 fixes the technical behaviour | Read-only counters during outage, exception queue, reconciliation before resuming | Requires approval |
| O-15 | Retention, privacy, backups, audit retention | Retention class per collection; TTL and archival jobs; encryption; audit immutability | Yes, per collection | Retain financial and audit data indefinitely until a legal schedule is approved; no destructive purge at launch | Requires approval |
| O-16 | Multi-passenger policy and party size | `bookings.passengers` bound; transaction size; seat-map UX | Yes, policy value | Maximum 6 passengers per booking; no partial fulfilment | Requires approval |
| O-17 | Notification failure fallback | `notifications` retry and status; no schema change | Yes | On-screen ticket plus PNR retrieval with verification; retry outbox | Requires approval |
| O-18 | Counter lookup and reprint scope | Authorization only; `tickets.reprintCount` and audit | Yes, capability and scope | Own-counter lookup only; supervisor may search wider | Requires approval |
| O-19 | Fare effective dates and approval workflow | `fare_versions.effectiveFrom/To`, `approvedBy`, `status`; `fare.applicability` policy | Yes | Applicability at booking time; fare publish requires a second approver | Requires approval |
| O-20 | Bus replacement and layout change | `trips` pins `busId`, `layoutId`, `layoutVersion`; immutable after sales | Workflow only; no schema change | No in-place change after the first sale; cancel and create a new trip, or an approved controlled migration | Requires approval |
| O-21 | Trip cancellation and disruption policy | `trips.cancellation`, booking and refund records, remediation state | Yes, policy and reason codes | Full refund for company-caused cancellation; details require approval | Requires approval |
| O-22 | Report catalogue, filters, exports | Read-only queries now; report snapshots are deferred | Yes; snapshots would add a collection | Launch with sales, occupancy, refund, shift, and exception reports | Requires approval |
| O-23 | Performance targets | Index tuning, read preference, load testing; no logical schema change | Operational | Defer numeric targets until scale (O-13) is known | Requires approval |
| O-24 | Passenger categories, concessions, discounts, fees | `fare_entries.categoryCode`, `bookings.fareSnapshot.lines`, quote breakdown | Partly; new categories are data, new fee rules may need code | Adult fare only at launch; no discount or channel fee until approved | Requires approval |

### 15.2 Architecture assumptions A-01 to A-16

| ID | Assumption | Database impact | Status |
|---|---|---|---|
| A-01 | Transaction-capable MongoDB replica set in every environment | Required for multi-seat holds, confirmation, refunds | Must be confirmed |
| A-02 | TypeScript, Node.js, Next.js App Router | Drives ObjectId and schema validation conventions; no logical impact | Confirm |
| A-03 | One web and one worker process sharing packages | Shared repository and transaction patterns | Confirm |
| A-04 | Single-region deployment | No cross-region consistency design; backup region only | Confirm |
| A-05 | Provider supports signed webhooks and status queries | Enables `payment_events` deduplication and reconciliation | Confirm |
| A-06 | Party size is small and bounded | Keeps `bookings.passengers` and multi-seat transactions bounded | Confirm with O-16 |
| A-07 | Fare applicability is configurable | `fare.applicability` policy and `fareVersionId` snapshots support either rule | Confirm with O-19 |
| A-08 | Browser/PDF printing, no native device integration | No print-device collection or local queue | Confirm with O-10 |
| A-09 | No offline counter selling | No offline queue, no deferred confirmation records | Confirm (D-06) |
| A-10 | Notification channels are interchangeable adapters | Single `notifications` shape with channel enum | Confirm |
| A-11 | English-first copy until O-11 | Locale fields exist but are optional | Confirm |
| A-12 | No public partner API or mobile app in MVP | No partner credentials or external client collections | Confirm |
| A-13 | Non-financial reports may read secondaries | Read preference design; financial reads stay on primary | Confirm |
| A-14 | Managed observability acceptable | No in-database log or metric collections | Confirm |
| A-15 | Expiry sweep is hygiene, not correctness | Guards use `expiresAt > now`; no correctness dependency on TTL | Confirm |
| A-16 | Currency modeled generically; BDT expected | Money shape supports any ISO currency; no conversion | Confirm |

### 15.3 Architecture questions AQ-01 to AQ-18

| ID | Question | Database impact | Status |
|---|---|---|---|
| AQ-01 | Which managed MongoDB tier and backup policy? | Transaction support, oplog size, backup/restore, index build capacity | Requires answer |
| AQ-02 | Which payment provider, and does it support automated refunds? | `payments.provider`, `refunds.method`, reconciliation and provider-id fields | Requires answer |
| AQ-03 | Which notification channels and providers at launch? | `notifications.channel` enum and adapter mapping | Requires answer |
| AQ-04 | Deployment target, region, and budget | Latency, backup region, retention cost | Requires answer |
| AQ-05 | Fare by booking time or travel date? | `fare.applicability` policy; both already supported by snapshots | Requires answer |
| AQ-06 | Maximum party size and partial fulfilment? | `bookings.passengers` bound and seat-map transaction size | Requires answer |
| AQ-07 | Native counter printing required? | No schema impact; would add a device integration outside the database | Requires answer |
| AQ-08 | Boarding validation in MVP, offline conductor tooling? | Deferred ticket-validation collection and possible sync model | Requires answer |
| AQ-09 | Return-direction route required in MVP? | Number of route and fare-version documents only | Requires answer |
| AQ-10 | Retention, audit immutability, restore targets? | Retention classes, archival, hash chain, backup design | Requires answer |
| AQ-11 | Measurable performance and scale targets? | Index and sharding decisions, load-test thresholds | Requires answer |
| AQ-12 | MFA or step-up for admin and finance? | Better Auth configuration; audit records authentication context | Requires answer |
| AQ-13 | Which reports and exports at launch, external BI? | Read-only queries; may add report snapshot collection later | Requires answer |
| AQ-14 | Must financial reports read from primary? | Read preference for financial queries and reconciliation | Requires answer |
| AQ-15 | Public or mobile API within the next phase? | Idempotency and client identity model for external callers | Requires answer |
| AQ-16 | Hash-chained audit required? | `audit_events.prevHash` and `hash`; anchoring process | Requires answer |
| AQ-17 | How are cash-collected-but-unconfirmed cases remediated? | `cash_exceptions` workflow and approval fields | Requires answer |
| AQ-18 | Are counter devices registered or trusted? | `counters.devicePolicy`, `shifts.deviceId`, audit context | Requires answer |

### 15.4 What the schema does not decide

The following are explicitly **not** decided by this design and must not be inferred from field presence:

- Hold durations, grace, and extension authority (O-04).
- Refund percentages, cutoffs, and no-show treatment (O-06).
- Role limits and separation-of-duties thresholds (O-08).
- Shift and cash variance tolerance (O-09).
- Ticket legal format, QR payload semantics, and VAT fields (O-10).
- Retention durations and legal hold rules (O-15).
- Party size and partial fulfilment (O-16).
- Report catalogue and export formats (O-22).
- Passenger categories, concessions, and fees (O-24).

A field existing in the schema means the system **can** represent the decision. It does not mean the decision has been made.

---

## 16. Approval Checklist

The data model is ready for implementation when the following are accepted:

| # | Item to approve | Reference |
|---|---|---|
| 1 | Collection catalogue and the rejection of unnecessary collections | §2 |
| 2 | Embedding of passengers, fare snapshot, route stops, layout seats, and reservations | §1.2, §4, §7, §8 |
| 3 | One `seat_inventory` document per trip and seat as the concurrency arbiter | §7, ADR-007 |
| 4 | Half-open interval rule and the exact overlap predicate | §7.3, §7.6 |
| 5 | Expiry evaluated inside guards; sweeper is hygiene only | §7.4, §7.9 |
| 6 | Multi-seat holds and confirmation use transactions | §7.10, §9.4 |
| 7 | Why a unique origin/destination index cannot prevent partial overlap | §7.12 |
| 8 | Document growth controls and archival of inventory with the trip | §7.13, §12.3 |
| 9 | Payment, event, and refund separation with uniqueness and guarded transitions | §9 |
| 10 | Proposed one-successful-payment-per-booking constraint | §9.1 |
| 11 | Index specification and query strategy | `10-Database-Indexes-and-Query-Strategy.md` |
| 12 | Six state machines and their guards | §13 |
| 13 | Security, immutability, audit, and backup rules | §14 |
| 14 | Every O-item, A-item, and AQ-item disposition | §15 |
| 15 | Retention classes and the prohibition on TTL as correctness | §12 |
| 16 | No purge of financial or audit records before O-15 approval | §12, §14 |

Approval of this document does not approve any open business policy. O-01 to O-24, A-01 to A-16, and AQ-01 to AQ-18 remain in force until explicitly decided.

