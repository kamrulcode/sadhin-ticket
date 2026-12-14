# Database Indexes and Query Strategy
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 04 - Database Indexes and Query Strategy |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Companion documents | `08-MongoDB-Database-Design.md`, `09-Database-Relationship-Diagrams.md` |
| Scope | Index specification, access paths, query patterns, multikey and TTL rules, operational guidance |

### Purpose

This document defines the indexes required by the access paths in the design, explains why each exists, and states the query patterns it must serve. It is a specification, not a migration script.

### Reading the tables

| Column | Meaning |
|---|---|
| **Index key** | Field order as declared. `1` ascending, `-1` descending. |
| **Unique** | Whether the index enforces uniqueness. |
| **Type** | `single`, `compound`, `multikey`, `partial`, `sparse`, `TTL`. |
| **Purpose** | The invariant or access path it supports. |
| **Query pattern** | The shape of the query it is designed for. |

An index is justified only if it supports a named access path or a constraint. "Might be useful later" is not a justification.

---

## 1. Indexing Principles

### 1.1 Correctness indexes versus performance indexes

Two different jobs are being done, and they must not be confused:

| Kind | Examples | If removed |
|---|---|---|
| **Correctness** | Unique `bookingRef`, unique `(tripId, seatId)`, unique `(provider, eventId)`, unique `(actorId, operation, key)`, partial unique open shift | Duplicate records and lost invariants |
| **Performance** | `(tripId, status)`, `(status, requestedAt)`, audit lookup indexes | Slower queries, but the system remains correct |

Correctness indexes are not optional and are not removed to save write cost. Performance indexes are reviewed against measured usage.

### 1.2 ESR ordering

Compound indexes follow **Equality, Sort, Range**:

1. Fields compared with equality first.
2. Then fields used for sorting.
3. Then fields used with a range predicate.

Applying this:

- `(tripId, status)`: equality on both, used for manifest and occupancy, with an optional sort on another field if needed.
- `(status, requestedAt)`: equality on `status`, range or sort on `requestedAt` — suitable for reconciliation and refund queues.
- `(serviceDate, salesStatus, departureAt)`: equality on date and sales status, then ordered departure for search results.
- `(counterId, openedAt desc)`: equality on counter, sort by recency.

An index that starts with a low-selectivity field used only in a range often serves nothing well. For example, `(status)` alone is rarely useful when statuses are few and queries also filter by time.

### 1.3 Selectivity and cardinality

| Field | Selectivity | Implication |
|---|---|---|
| `bookingRef` | Very high | Unique index is ideal for retrieval |
| `(tripId, seatId)` | Very high | Unique identity and single-seat lookup |
| `tripId` | High within a date range; moderate overall | Always combine with status or date where possible |
| `status` | Low alone | Never rely on a single-field status index for a hot path |
| `serviceDate` | Moderate | Combine with route or sales status |
| `contact.mobile` | High | Good for support lookup, but must be rate-limited publicly |

### 1.4 Index budget and write cost

Every index adds work to inserts and to updates of the indexed fields. The expensive cases in this system are:

- `seat_inventory` writes, because every hold and confirmation updates a document;
- `bookings` inserts, which carry several secondary indexes;
- `audit_events` and `outbox_events` inserts, which are append-heavy.

Rules:

- No index on a field that is never queried.
- No duplicate index: a compound index `(a, b)` already serves queries on `a` alone.
- No index on an unbounded array unless the access path is essential and measured.
- No index on `reservations.*` except the single expiry index described in §4.
- Performance indexes are reviewed quarterly against query statistics; unused indexes are removed deliberately, with a change record.

### 1.5 Query shapes that must be supported

| Area | Required access path |
|---|---|
| Booking lookup | By PNR; by contact mobile for support; by trip for manifests |
| Trip search | By service date, origin/destination route, and sales status |
| Seat availability | All inventory documents for one trip |
| Hold and confirm | Single seat document by `(tripId, seatId)` |
| Expiry | Seats with at least one stale hold |
| Payment reconciliation | Payments by status and age; by provider reference |
| Duplicate detection | Provider event by `(provider, eventId)` |
| Refund queue | Refunds by status and age; by booking and payment |
| Counter reporting | Bookings, payments, and exceptions by counter and shift |
| Audit | By entity, actor, action, and time |
| Worker | Outbox and job claim by status and availability |

---

## 2. Index Specification

### 2.1 Identity, access, and counter operations

| Collection | Index key | Unique | Type | Purpose | Query pattern |
|---|---|---|---|---|---|
| `staff_profiles` | `{userId: 1}` | Yes | single | One profile per auth identity | `findOne({userId})` |
| `staff_profiles` | `{employeeCode: 1}` | Yes | single | Stable staff identifier | `findOne({employeeCode})` |
| `staff_profiles` | `{status: 1}` | No | single | Active staff lists and audits | `find({status: "active"})` |
| `staff_profiles` | `{primaryCounterId: 1}` | No | single | Staff by counter | `find({primaryCounterId})` |
| `staff_profiles` | `{roleCodes: 1}` | No | multikey | Staff holding a role | `find({roleCodes: "counter_agent"})` |
| `passenger_profiles` | `{userId: 1}` | Yes | single | One profile per account | `findOne({userId})` |
| `passenger_profiles` | `{mobile: 1}` | No | single | Account lookup and duplicate detection | `findOne({mobile})` |
| `passenger_profiles` | `{status: 1}` | No | single | Active account operations | `find({status: "active"})` |
| `roles` | `{code: 1}` | Yes | single | Permission resolution by stable code | `findOne({code})` |
| `roles` | `{status: 1}` | No | single | Role administration | `find({status: "active"})` |
| `counters` | `{code: 1}` | Yes | single | Counter identity | `findOne({code})` |
| `counters` | `{status: 1}` | No | single | Active counter lists | `find({status: "active"})` |
| `counter_assignments` | `{staffId: 1, status: 1}` | No | compound | Staff's active assignments | `find({staffId, status: "active"})` |
| `counter_assignments` | `{counterId: 1, status: 1}` | No | compound | Who may operate a counter | `find({counterId, status: "active"})` |
| `counter_assignments` | `{validFrom: 1, validTo: 1}` | No | compound | Effective-window checks and audits | `find({validFrom: {$lte: now}, validTo: {$gt: now}})` |
| `shifts` | `{counterId: 1}` partial `{status: "open"}` | Yes | partial | **One open shift per counter** | `insertOne` / `updateOne` guard |
| `shifts` | `{counterId: 1, openedAt: -1}` | No | compound | Counter shift history | `find({counterId}).sort({openedAt: -1})` |
| `shifts` | `{agentId: 1, openedAt: -1}` | No | compound | Agent shift history | `find({agentId}).sort({openedAt: -1})` |
| `shifts` | `{status: 1, openedAt: 1}` | No | compound | Open-shift monitoring and stale-shift alerts | `find({status: "open", openedAt: {$lt: cutoff}})` |
| `cash_exceptions` | `{status: 1, requestedAt: 1}` | No | compound | Approval queue | `find({status: "pending"}).sort({requestedAt: 1})` |
| `cash_exceptions` | `{shiftId: 1}` | No | single | Shift reconciliation | `find({shiftId})` |
| `cash_exceptions` | `{bookingId: 1}` | No | single | Booking dispute lookup | `find({bookingId})` |
| `cash_exceptions` | `{counterId: 1, createdAt: -1}` | No | compound | Counter exception history | `find({counterId}).sort({createdAt: -1})` |

**Notes**

- The partial unique index on `shifts` is the database expression of "one open shift per counter". It is [P] pending O-09; a shared-counter model would require dropping it and enforcing a different rule.
- `roleCodes` is multikey but bounded by the number of roles, so write cost is acceptable.
- The `shifts` partial index uses a filter on `status`; documents with other statuses are excluded from the index entirely, which keeps it small.

### 2.2 Master data, trips, and fares

| Collection | Index key | Unique | Type | Purpose | Query pattern |
|---|---|---|---|---|---|
| `stops` | `{code: 1}` | Yes | single | Canonical identity | `findOne({code})` |
| `stops` | `{status: 1}` | No | single | Active stop lists | `find({status: "active"})` |
| `stops` | `{aliases: 1}` | No | multikey | Search by alternate spelling | `find({aliases: "Bhanga"})` |
| `stops` | `{canonicalName: 1}` | No | single | Administrative search | `find({canonicalName})` |
| `routes` | `{code: 1, direction: 1, version: 1}` | Yes | compound | Version identity | `findOne({code, direction, version})` |
| `routes` | `{code: 1, direction: 1, status: 1}` | No | compound | Current published route | `find({code, direction, status: "published"})` |
| `routes` | `{status: 1, effectiveFrom: 1}` | No | compound | Effective-route administration | `find({status: "published", effectiveFrom: {$lte: now}})` |
| `buses` | `{registrationNo: 1}` | Yes | single | Vehicle identity | `findOne({registrationNo})` |
| `buses` | `{code: 1}` | Yes | single | Fleet code | `findOne({code})` |
| `buses` | `{status: 1}` | No | single | Available vehicles | `find({status: "active"})` |
| `seat_layouts` | `{layoutCode: 1, version: 1}` | Yes | compound | Layout identity | `findOne({layoutCode, version})` |
| `seat_layouts` | `{status: 1}` | No | single | Published layout list | `find({status: "published"})` |
| `seat_layouts` | `{busType: 1}` | No | single | Layout by bus type | `find({busType})` |
| `trips` | `{tripCode: 1}` | Yes | single | Human-readable identity | `findOne({tripCode})` |
| `trips` | `{routeId: 1, direction: 1, serviceDate: 1, departureAt: 1}` | Yes | compound | Prevent duplicate departures | `insertOne` guard |
| `trips` | `{serviceDate: 1, salesStatus: 1, departureAt: 1}` | No | compound | Segment search by date | `find({serviceDate, salesStatus: "open"}).sort({departureAt: 1})` |
| `trips` | `{routeId: 1, serviceDate: 1}` | No | compound | Trips on a route for a date | `find({routeId, serviceDate})` |
| `trips` | `{busId: 1, serviceDate: 1}` | No | compound | Vehicle schedule and conflict check | `find({busId, serviceDate})` |
| `trips` | `{status: 1, departureAt: 1}` | No | compound | Operational status transitions | `find({status: "scheduled", departureAt: {$lte: now}})` |
| `trips` | `{salesStatus: 1, departureAt: 1}` | No | compound | All open or suspended sales by departure | `find({salesStatus: "open"}).sort({departureAt: 1})` |
| `fare_versions` | `{routeId: 1, direction: 1, version: 1}` | Yes | compound | Fare version identity | `findOne({routeId, direction, version})` |
| `fare_versions` | `{routeId: 1, direction: 1, status: 1}` | No | compound | Active fare table | `find({routeId, direction, status: "published"})` |
| `fare_versions` | `{status: 1, effectiveFrom: 1}` | No | compound | Publish and expiry monitoring | `find({status: "published", effectiveFrom: {$lte: now}})` |
| `fare_entries` | `{fareVersionId: 1, originIndex: 1, destinationIndex: 1, categoryCode: 1}` | Yes | compound | One amount per pair and category | `findOne({fareVersionId, originIndex, destinationIndex, categoryCode})` |
| `fare_entries` | `{routeId: 1, direction: 1, originIndex: 1, destinationIndex: 1}` | No | compound | Pair fare lookup across versions | `find({routeId, direction, originIndex, destinationIndex})` |
| `fare_entries` | `{fareVersionId: 1, categoryCode: 1}` | No | compound | Category coverage validation | `find({fareVersionId, categoryCode})` |
| `fare_quotes` | `{quoteRef: 1}` | Yes | single | Opaque quote retrieval | `findOne({quoteRef})` |
| `fare_quotes` | `{tripId: 1, createdAt: -1}` | No | compound | Quote volume and abuse review | `find({tripId}).sort({createdAt: -1})` |
| `fare_quotes` | `{status: 1, expiresAt: 1}` | No | compound | Expiry and consumption checks | `find({status: "active", expiresAt: {$lte: now}})` |
| `fare_quotes` | `{expiresAt: 1}` | No | TTL | Housekeeping of old quotes | TTL monitor |

**Notes**

- The unique departure tuple on `trips` is [P]. If operations need two departures at the same clock time on the same route, the constraint must be revisited, not silently violated.
- The TTL index on `fare_quotes` deletes old quotes as housekeeping. Correctness never depends on the quote being present or absent; consumption checks `status` and `expiresAt` inside the transaction.

### 2.3 Inventory, bookings, tickets, payments, refunds

| Collection | Index key | Unique | Type | Purpose | Query pattern |
|---|---|---|---|---|---|
| `seat_inventory` | `{tripId: 1, seatId: 1}` | Yes | compound | Aggregate identity, idempotent seeding, and seat-map prefix | `findOne({tripId, seatId})`; `find({tripId})` |
| `seat_inventory` | `{"reservations.expiresAt": 1}` | No | multikey | Expiry sweeper candidate selection | `find({"reservations": {$elemMatch: {status: "held", expiresAt: {$lte: now}}}})` |
| `bookings` | `{bookingRef: 1}` | Yes | single | PNR retrieval | `findOne({bookingRef})` |
| `bookings` | `{tripId: 1, status: 1}` | No | compound | Manifest and occupancy | `find({tripId, status: {$in: [...]}})` |
| `bookings` | `{contact.mobile: 1, createdAt: -1}` | No | compound | Support lookup by contact | `find({"contact.mobile": mobile}).sort({createdAt: -1})` |
| `bookings` | `{serviceDate: 1, status: 1}` | No | compound | Daily operations and reports | `find({serviceDate, status})` |
| `bookings` | `{createdBy.counterId: 1, createdAt: -1}` | No | compound | Counter sales history | `find({"createdBy.counterId": id}).sort({createdAt: -1})` |
| `bookings` | `{createdBy.shiftId: 1}` | No | single | Shift sales | `find({"createdBy.shiftId": id})` |
| `bookings` | `{status: 1, "hold.latestExpiresAt": 1}` | No | compound | Hold expiry worker | `find({status: "HoldCreated", "hold.latestExpiresAt": {$lte: now}})` |
| `bookings` | `{status: 1, updatedAt: 1}` | No | compound | Reconciliation queue | `find({status: "ConfirmationPending"}).sort({updatedAt: 1})` |
| `tickets` | `{ticketNumber: 1}` | Yes | single | Printed identifier | `findOne({ticketNumber})` |
| `tickets` | `{bookingId: 1, passengerId: 1}` | Yes | compound | One ticket per passenger | `findOne({bookingId, passengerId})` |
| `tickets` | `{qrTokenHash: 1}` | Yes | sparse | Future validation lookup | `findOne({qrTokenHash})` |
| `tickets` | `{tripId: 1, status: 1}` | No | compound | Trip ticket list and voids | `find({tripId, status: "issued"})` |
| `payments` | `{paymentRef: 1}` | Yes | single | Payment reference | `findOne({paymentRef})` |
| `payments` | `{bookingId: 1, attemptNo: 1}` | Yes | compound | Attempt identity | `findOne({bookingId, attemptNo})` |
| `payments` | `{provider: 1, providerPaymentId: 1}` partial `{providerPaymentId: {$exists: true}}` | Yes | partial | Provider payment uniqueness | `findOne({provider, providerPaymentId})` |
| `payments` | `{provider: 1, providerIntentId: 1}` partial `{providerIntentId: {$exists: true}}` | Yes | partial | Provider intent uniqueness | `findOne({provider, providerIntentId})` |
| `payments` | `{bookingId: 1}` partial `{status: "succeeded"}` | Yes | partial | **At most one successful capture per booking** | `insertOne` / state guard |
| `payments` | `{status: 1, requestedAt: 1}` | No | compound | Reconciliation of pending attempts | `find({status: "pending", requestedAt: {$lt: cutoff}})` |
| `payments` | `{collectedBy.shiftId: 1, method: 1}` | No | compound | Shift cash and method totals | `find({"collectedBy.shiftId": id})` |
| `payments` | `{reconciliation.state: 1, "reconciliation.lastCheckedAt": 1}` | No | compound | Reconciliation work queue | `find({"reconciliation.state": "pending"})` |
| `payment_events` | `{provider: 1, eventId: 1}` | Yes | compound | **Duplicate provider event defence** | `insertOne` / `findOne` |
| `payment_events` | `{paymentId: 1}` | No | single | Events for a payment | `find({paymentId})` |
| `payment_events` | `{processingStatus: 1, receivedAt: 1}` | No | compound | Unprocessed event queue | `find({processingStatus: "received"}).sort({receivedAt: 1})` |
| `payment_events` | `{receivedAt: 1}` | No | single | Time-range investigation | `find({receivedAt: {$gte, $lte}})` |
| `refunds` | `{refundRef: 1}` | Yes | single | Refund identity | `findOne({refundRef})` |
| `refunds` | `{provider: 1, providerRefundId: 1}` partial `{providerRefundId: {$exists: true}}` | Yes | partial | Provider refund uniqueness | `findOne({provider, providerRefundId})` |
| `refunds` | `{bookingId: 1}` | No | single | Refunds for a booking | `find({bookingId})` |
| `refunds` | `{paymentId: 1}` | No | single | Refund balance by payment | `find({paymentId})` |
| `refunds` | `{status: 1, requestedAt: 1}` | No | compound | Approval and execution queue | `find({status: "requested"}).sort({requestedAt: 1})` |
| `refunds` | `{requestedBy: 1, requestedAt: -1}` | No | compound | Requester history | `find({requestedBy}).sort({requestedAt: -1})` |
| `refunds` | `{approvedBy: 1, approvedAt: -1}` | No | compound | Approver history and limit review | `find({approvedBy}).sort({approvedAt: -1})` |
| `refunds` | `{processedAt: 1}` | No | single | Completed-refund reporting and settlement windows | `find({processedAt: {$gte, $lte}})` |

**Notes**

- The `seat_inventory` expiry index is **single-field multikey**. A compound index containing both `reservations.status` and `reservations.expiresAt` would index two fields of the same array on one document and is not valid. The sweeper uses the expiry index and filters status in the predicate.
- The partial unique index on `payments` is the strongest available database guard against double capture. Its interaction with refunds is deliberate: a second success is not stored as a second successful payment; it becomes a duplicate-payment exception and a refund.
- Sparse and partial indexes are different. A **partial** index with an explicit filter is preferred for provider identifiers because it documents intent; a **sparse** index is acceptable for the optional QR hash.

### 2.4 Platform collections

| Collection | Index key | Unique | Type | Purpose | Query pattern |
|---|---|---|---|---|---|
| `company_settings` | `{_id: 1}` (built in) | Yes | default | Singleton lookup | `findOne({_id: "company"})` |
| `reason_codes` | `{code: 1}` | Yes | single | Controlled-vocabulary identity | `findOne({code})` |
| `reason_codes` | `{domain: 1, status: 1, sortOrder: 1}` | No | compound | Active codes by domain, in display order | `find({domain, status: "active"}).sort({sortOrder: 1})` |
| `audit_events` | `{eventId: 1}` | Yes | single | Idempotent audit write | `insertOne` |
| `audit_events` | `{entityType: 1, entityId: 1, occurredAt: -1}` | No | compound | Record history | `find({entityType, entityId}).sort({occurredAt: -1})` |
| `audit_events` | `{actor.id: 1, occurredAt: -1}` | No | compound | Actor activity | `find({"actor.id": id}).sort({occurredAt: -1})` |
| `audit_events` | `{action: 1, occurredAt: -1}` | No | compound | Capability audit | `find({action: "refund.approve"})` |
| `audit_events` | `{occurredAt: -1}` | No | single | Time-range investigation | `find({occurredAt: {$gte, $lte}})` |
| `audit_events` | `{bookingId: 1, occurredAt: -1}` | No | compound | Booking dispute trail | `find({bookingId}).sort({occurredAt: -1})` |
| `audit_events` | `{outcome: 1, action: 1, occurredAt: -1}` | No | compound | Denied-attempt review | `find({outcome: "denied"})` |
| `notifications` | `{notificationId: 1}` | Yes | single | Message identity | `findOne({notificationId})` |
| `notifications` | `{outboxEventId: 1, channel: 1}` | Yes | compound | One intent per event and channel | `insertOne` |
| `notifications` | `{status: 1, createdAt: 1}` | No | compound | Retry and delivery monitoring | `find({status: "failed"})` |
| `notifications` | `{bookingId: 1}` | No | single | Support resend | `find({bookingId})` |
| `outbox_events` | `{eventId: 1}` | Yes | single | Event identity | `insertOne` |
| `outbox_events` | `{status: 1, availableAt: 1}` | No | compound | Claim next dispatch | `findOneAndUpdate({status: "pending", availableAt: {$lte: now}}).sort({availableAt: 1})` |
| `outbox_events` | `{leaseExpiresAt: 1}` | No | single | Reclaim abandoned leases | `updateMany({leaseExpiresAt: {$lt: now}})` |
| `outbox_events` | `{aggregateType: 1, aggregateId: 1}` | No | compound | Event history for an aggregate | `find({aggregateType, aggregateId})` |
| `jobs` | `{status: 1, runAt: 1}` | No | compound | Claim due jobs | `findOneAndUpdate({status: "pending", runAt: {$lte: now}})` |
| `jobs` | `{leaseExpiresAt: 1}` | No | single | Reclaim abandoned leases | `updateMany({leaseExpiresAt: {$lt: now}})` |
| `jobs` | `{dedupeKey: 1}` partial `{status: {$in: ["pending", "leased"]}}` | Yes | partial | Prevent duplicate scheduled jobs | `insertOne` |
| `jobs` | `{jobType: 1, status: 1}` | No | compound | Queue inspection by type | `find({jobType, status})` |
| `idempotency_records` | `{actorId: 1, operation: 1, key: 1}` | Yes | compound | **Retry safety** | `findOne` / `insertOne` |
| `idempotency_records` | `{expiresAt: 1}` | No | TTL | Housekeeping after replay window | TTL monitor |
| `idempotency_records` | `{status: 1, lockedUntil: 1}` | No | compound | Stale in-progress takeover | `find({status: "in_progress", lockedUntil: {$lt: now}})` |

**Notes**

- The audit indexes support the four required review dimensions: entity, actor, action, time. Additional combinations can be added only if a real report needs them.
- The outbox and job claim indexes are the most write-sensitive performance indexes because those collections are append-heavy. They are still required; without them the worker degrades to a collection scan on every poll.
- The TTL indexes on `idempotency_records` and `fare_quotes` are housekeeping. Removing them causes storage growth, not incorrect behaviour.
- `company_settings` is a singleton addressed by a fixed `_id`; the default index is sufficient and no secondary index is justified.
- `reason_codes` is small and read-mostly. Its compound index serves both the administrative picker and application-level vocabulary validation.

---

## 3. Query Patterns and Index Usage

### 3.1 Trip search for a segment

Segment search is a two-step read, deliberately:

1. Resolve eligible **published route versions** that contain both stops in the correct order.
2. Query `trips` by `routeId`, `serviceDate`, and `salesStatus`.

```js
// Step 1: candidate routes (small, cached)
const routes = await db.collection("routes").find({
  status: "published",
  "stopSequence.stopId": { $all: [originStopId, destinationStopId] }
}).toArray();

// Step 2: trips for those routes on the date
const trips = await db.collection("trips").find({
  routeId: { $in: routeIds },
  serviceDate: "2026-12-15",
  salesStatus: "open"
}).sort({ departureAt: 1 }).toArray();
```

Index used: `{serviceDate: 1, salesStatus: 1, departureAt: 1}` when the route set is broad, or `{routeId: 1, serviceDate: 1}` when it is narrow. The planner chooses; both are available.

Order of stops is validated in the application against the pinned `stopTimes`, not by the query. A query cannot express "origin appears before destination" without an aggregation that would be harder to index.

### 3.2 Seat map for a segment

```js
const seats = await db.collection("seat_inventory")
  .find({ tripId: tripId })
  .project({ seatId: 1, seatLabel: 1, seatType: 1, stopCount: 1, reservations: 1 })
  .toArray();
```

Index used: `{tripId: 1}`. The result set equals the physical seat count, so the read is bounded. Availability for the requested interval is computed in the application with the same predicate used by the write path; the read never authorizes a sale.

### 3.3 Hold and confirmation

Both target exactly one document through the unique identity index `{tripId: 1, seatId: 1}`. The conditional predicate is evaluated during the update, so there is no separate lookup to index. See `08` §7.6 and §7.7 for the exact commands.

Expected explain output for a hold:

```
IXSCAN { tripId: 1, seatId: 1 }
FETCH
UPDATE
```

Any plan that shows a collection scan (`COLLSCAN`) or an in-memory sort on this path is a defect.

### 3.4 Booking retrieval and support lookup

| Access | Query | Index |
|---|---|---|
| Passenger retrieval | `findOne({bookingRef})` | Unique `{bookingRef: 1}` |
| Support by phone | `find({"contact.mobile": mobile}).sort({createdAt: -1}).limit(20)` | `{contact.mobile: 1, createdAt: -1}` |
| Trip manifest | `find({tripId, status: "confirmed"})` | `{tripId: 1, status: 1}` |
| Daily operations | `find({serviceDate, status})` | `{serviceDate: 1, status: 1}` |
| Counter history | `find({"createdBy.counterId": id}).sort({createdAt: -1})` | `{createdBy.counterId: 1, createdAt: -1}` |

Public retrieval must add a verification factor and rate limiting. The index makes lookup fast; it does not make enumeration acceptable.

### 3.5 Payment reconciliation

```js
const pending = await db.collection("payments").find({
  status: "pending",
  requestedAt: { $lt: cutoff }
}).sort({ requestedAt: 1 }).limit(100).toArray();
```

Index used: `{status: 1, requestedAt: 1}`. Equality on `status`, then range and sort on `requestedAt` — the correct ESR order.

For a paid-but-unconfirmed case:

```js
db.bookings.aggregate([
  { $match: { status: "ConfirmationPending", updatedAt: { $lt: cutoff } } },
  { $lookup: {
      from: "payments",
      let: { bookingId: "$_id" },
      pipeline: [
        { $match: { $expr: { $and: [
          { $eq: ["$bookingId", "$$bookingId"] },
          { $eq: ["$status", "succeeded"] }
        ] } } },
        { $limit: 1 },
        { $project: { paymentRef: 1, amountMinor: 1, currency: 1 } }
      ],
      as: "successfulPayment"
  } },
  { $match: { "successfulPayment.0": { $exists: true } } },
  { $limit: 100 }
])
```

The `$lookup` runs only for the bounded candidate set selected by `{status: 1, updatedAt: 1}`. It is a batch reconciliation query, not a per-request join.

### 3.6 Refund queue

```js
db.refunds.find({ status: "requested" })
  .sort({ requestedAt: 1 })
  .limit(100);
```

Index used: `{status: 1, requestedAt: 1}`. Approval limits are evaluated from the role document and the payment's remaining balance, not from the index.

### 3.7 Counter shift summary

```js
const byMethod = await db.collection("payments").aggregate([
  { $match: { "collectedBy.shiftId": shiftId, status: "succeeded" } },
  { $group: { _id: "$method", count: { $sum: 1 }, totalMinor: { $sum: "$amountMinor" } } }
]).toArray();
```

Index used: `{collectedBy.shiftId: 1, method: 1}`. The same pattern reads `bookings` by `{createdBy.shiftId: 1}` and `refunds` by shift context or payment identifiers. Expected cash is derived from these sums, never from a client-submitted total.

### 3.8 Audit search

```js
db.audit_events.find({
  entityType: "refund",
  entityId: refundId
}).sort({ occurredAt: -1 }).limit(50);
```

Index used: `{entityType: 1, entityId: 1, occurredAt: -1}`. Actor, action, and time searches use their corresponding compound indexes. Deep export is bounded by time range and permission.

### 3.9 Outbox and job claim

```js
const job = await db.collection("jobs").findOneAndUpdate(
  { status: "pending", runAt: { $lte: now } },
  { $set: { status: "leased", leaseOwner: workerId, leaseExpiresAt: leaseEnd },
    $inc: { attempts: 1 } },
  { sort: { runAt: 1 }, returnDocument: "after" }
);
```

Index used: `{status: 1, runAt: 1}`. The claim is atomic and safe across workers. Expired leases are reclaimed by `{leaseExpiresAt: 1}`.

### 3.10 Expiry sweep

```js
const stale = await db.collection("seat_inventory").find({
  reservations: { $elemMatch: { status: "held", expiresAt: { $lte: now } } }
}).limit(500).toArray();
```

Index used: `{"reservations.expiresAt": 1}`. The `$elemMatch` restricts matches to the same array element. Batching keeps the sweep from holding a long lock or producing a huge write burst.

### 3.11 Pagination

Offset pagination with large `skip` values degrades linearly. Operational lists use cursor pagination:

```js
db.bookings.find({
  "createdBy.counterId": counterId,
  $or: [
    { createdAt: { $lt: cursor.createdAt } },
    { createdAt: cursor.createdAt, _id: { $lt: cursor.id } }
  ]
}).sort({ createdAt: -1, _id: -1 }).limit(50);
```

Where this pattern is used on a hot list, append `_id` to the supporting index so the sort is fully indexed. Reports and exports are time-bounded and, where large, generated by the worker rather than in a request.

---

## 4. Multikey Index Rules and Warnings

| Multikey index | Array field | Why it is acceptable | Risk |
|---|---|---|---|
| `staff_profiles.roleCodes` | Role codes | Bounded by role count | Low |
| `stops.aliases` | Aliases | Bounded by alias count | Low |
| `seat_inventory.reservations.expiresAt` | Reservations | Needed for expiry sweeps | Grows with reservation history; every reservation adds an index entry |

Rules applied in this design:

1. **One array field per compound index.** MongoDB rejects compound indexes that index two fields from the same array on one document (parallel arrays). This is why the expiry index is single-field and the status filter is applied in the predicate.
2. **Never index the whole `reservations` array.** It is unbounded relative to active state and would multiply index size.
3. **`$elemMatch` for same-element conditions.** A query like `{"reservations.status": "held", "reservations.expiresAt": {$lte: now}}` without `$elemMatch` can match different array elements and produce false positives.
4. **Multikey indexes cannot cover queries that return the array.** A projection containing `reservations` forces a fetch, which is expected on the seat-map path.
5. **Sorting on a multikey field has restrictions.** No hot query sorts by `reservations.*`; expiry is a range filter, not a sort.
6. **Monitor index size.** The expiry index is the one multikey index whose growth is directly tied to reservation churn. If it becomes a meaningful share of memory, switch the sweeper to a per-trip scan over active trips and drop it.

---

## 5. Partial, Sparse, and TTL Indexes

### 5.1 Partial indexes

| Index | Filter | Why partial |
|---|---|---|
| `shifts` open-shift uniqueness | `{status: "open"}` | Closed and verified shifts must be allowed to repeat per counter |
| `payments` one success per booking | `{status: "succeeded"}` | Failed and pending attempts are expected to repeat |
| `payments` provider payment id | `{providerPaymentId: {$exists: true}}` | Cash payments have no provider identifier |
| `payments` provider intent id | `{providerIntentId: {$exists: true}}` | Not every attempt creates an intent |
| `refunds` provider refund id | `{providerRefundId: {$exists: true}}` | Manual and cash refunds have no provider reference |
| `jobs` dedupe key | `{status: {$in: ["pending", "leased"]}}` | Completed jobs may share a historical key |
| `tickets` QR hash | `{qrTokenHash: {$exists: true}}` | A ticket may exist without a QR if O-10 changes the format |

Partial indexes are preferred over sparse indexes when the condition is about **state**, because the filter is explicit and self-documenting. Sparse is used only for "field may be absent" cases where a filter would be redundant.

### 5.2 TTL indexes

| Collection | Field | Purpose | Correctness impact |
|---|---|---|---|
| `fare_quotes` | `expiresAt` | Remove old quotes | None; consumption checks status and time |
| `idempotency_records` | `expiresAt` | Remove records outside the replay window | None inside the window; the window must be longer than plausible retries |

TTL rules:

- The TTL monitor runs approximately every 60 seconds and deletion is not immediate or guaranteed at a precise instant.
- A TTL index must never be the only mechanism that frees a seat, expires a hold, expires a payment, or preserves a financial record.
- No TTL index is placed on `bookings`, `payments`, `payment_events`, `refunds`, `audit_events`, `shifts`, or `cash_exceptions`.
- TTL deletion does not fire change streams or audit events. If deletion must be evidenced, use an explicit archival job instead.

### 5.3 Unique constraints that are not indexes on `_id`

All uniqueness in this design is explicit:

- `bookingRef`, `ticketNumber`, `paymentRef`, `refundRef`, `quoteRef`, `eventId`, and business codes.
- Composite identities: `(tripId, seatId)`, `(bookingId, passengerId)`, `(bookingId, attemptNo)`, `(provider, eventId)`, `(fareVersionId, originIndex, destinationIndex, categoryCode)`, `(actorId, operation, key)`.
- Conditional identities: open shift per counter, succeeded payment per booking, provider identifiers when present.

If a unique index build fails, the data already contains duplicates. The response is to investigate and reconcile, never to drop the constraint.

---

## 6. Index Build and Operational Guidance

### 6.1 Build procedure

1. Create the index in staging against a production-like dataset and capture build time and size.
2. Confirm no duplicate values exist before building a unique index.
3. Build during a low-traffic window; MongoDB index builds are resource-intensive even when online.
4. On a replica set, build on secondaries first, then step down and build on the primary, so the primary is not the long pole.
5. Verify with `db.collection.getIndexes()` and `$indexStats`.
6. Record the index in this specification and in the migration history.

### 6.2 Verifying a query plan

For every hot path:

```js
db.bookings.find({ tripId: tripId, status: "confirmed" })
  .explain("executionStats");
```

Accept when:

- the winning plan uses `IXSCAN` on the intended index;
- `totalKeysExamined` is close to `nReturned`;
- there is no `SORT` stage that spills;
- `totalDocsExamined` is bounded by the result set.

Reject when the plan shows `COLLSCAN`, a blocking sort, or an order-of-magnitude gap between keys examined and documents returned.

### 6.3 Removing an index

- Confirm no query depends on it using `$indexStats` and query logs.
- Hide it first (`db.collection.hideIndex(...)`) and observe for a full business cycle.
- Drop it in a separate release from the code change that stopped using it.
- Never drop a correctness index as a performance experiment.

### 6.4 Index and write-load monitoring

| Signal | Why it matters |
|---|---|
| Index size per collection | Multikey and audit indexes can dominate memory |
| Write latency on `seat_inventory` | Every extra index taxes the hot hold path |
| Oplog throughput during index builds | Large builds can starve replication |
| Query plans with `COLLSCAN` | Missing or unusable index |
| `$indexStats` accesses | Unused indexes are write cost without benefit |
| TTL deletion rate | Housekeeping health, not correctness |

---

## 7. Query Anti-Patterns

| Anti-pattern | Why it is prohibited | Correct approach |
|---|---|---|
| `$where` or JavaScript predicates | Slow, unbounded, and injection-prone | Express the predicate in the query or the domain layer |
| Unanchored `$regex` from user input | Cannot use an index efficiently and enables abuse | Normalize, bound length, anchor, or use an exact alias lookup |
| `skip` for deep pagination | Linear cost and unstable pages | Cursor pagination |
| `find({})` on a business collection | Unbounded memory and latency | Always bound by trip, date, status, or cursor |
| Sorting without an index | In-memory sort limit and latency | Add the sort fields to the supporting index |
| Querying `reservations` fields without `$elemMatch` | Cross-element false matches | `$elemMatch` with all conditions |
| `$ne` or `$nin` as the primary filter | Poor selectivity | Invert to an inclusive predicate |
| Storing amounts as strings or doubles | Rounding drift and broken comparisons | Integer minor units |
| Client-side filtering of a large result | Wastes network and memory | Filter in the database with an indexed predicate |
| `$lookup` inside a per-row loop | N+1 query behaviour | Batch with a bounded aggregation |
| Trusting `_id` order as business sequence | ObjectId order is not a business guarantee | Use explicit timestamps and sequence fields |
| Using TTL as a business rule | Timing is not guaranteed | Guard in the write predicate |
| `hint()` to mask a bad schema | Hides a design problem | Fix the index or the query |

---

## 8. Capacity, Sharding, and Read Preference

### 8.1 Read preference

| Workload | Read preference | Reason |
|---|---|---|
| Availability check before hold | Primary | A stale read must never inform a sale |
| Hold and confirmation | Primary | Read-your-write and conflict evaluation |
| Booking retrieval | Primary preferred | Immediate consistency after confirmation |
| Reporting and exports | Secondary preferred | Tolerates bounded staleness |
| Audit review | Primary or secondary | Prefer primary for recent disputes; secondary acceptable for historical review |
| Financial reconciliation | Primary | Staleness can misstate money |

### 8.2 Sharding

Sharding is **not** required for the expected scale and is documented only as a future option.

If it becomes necessary, the key decision is the `seat_inventory` shard key:

| Option | Effect |
|---|---|
| `{tripId: "hashed"}` | Distributes a trip's seats across shards; a multi-seat transaction becomes cross-shard and slower |
| `{tripId: 1}` | Keeps a trip's seats together, so multi-seat transactions stay local; a hot trip concentrates on one shard |
| `{seatId: "hashed"}` | Distributes evenly but may separate seats of one booking |

A range key on `tripId` is the better first option because it preserves local multi-seat transactions. The trade-off is a hot shard for a very popular trip, which is acceptable at this scale and can be mitigated by splitting trips across route instances.

Sharding would also require re-evaluating the unique indexes: MongoDB requires a unique index to include the shard key prefix. That is a material migration, not a configuration toggle.

### 8.3 Working set and memory

- Active trips, their inventory documents, and recent bookings should fit in memory.
- Audit and payment history grow indefinitely; they are queried by indexed ranges, not scanned.
- Archiving completed trips is the primary lever for keeping the hot set bounded.
- Index size is part of the memory budget; the audit indexes are the largest after inventory.

### 8.4 Connection and transaction limits

- Use a bounded connection pool per process.
- Keep transactions short; the default transaction lifetime limit is 60 seconds, and this design targets well under one second.
- Do not hold a transaction open while waiting for a provider or a human.
- Retry transient errors with jitter, and cap concurrent transaction retries per request.

---

## 9. Index Review Checklist

| # | Check | Status |
|---|---|---|
| 1 | Every collection has a primary access path and a supporting index | Required |
| 2 | Every uniqueness rule from `08` is represented by a unique or partial unique index | Required |
| 3 | No compound index mixes two fields from the same array | Required |
| 4 | The hot inventory path adds no unnecessary index | Required |
| 5 | Expiry sweep uses the single-field multikey index and `$elemMatch` | Required |
| 6 | Reconciliation, refund, outbox, and job queues all have status-plus-time indexes | Required |
| 7 | Audit supports entity, actor, action, and time review | Required |
| 8 | TTL exists only on transient collections | Required |
| 9 | No TTL is the sole correctness mechanism | Required |
| 10 | Cursor pagination is used for unbounded lists | Required |
| 11 | Query plans for hot paths are verified with `explain` | Required before release |
| 12 | Index builds are rehearsed and scheduled away from peak | Required |
| 13 | Unused indexes are reviewed and removed deliberately | Ongoing |
| 14 | Sharding remains a documented option, not an assumption | Acknowledged |

<!-- Index review complete -->
