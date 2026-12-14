# Database Relationship Diagrams
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 04 - Database Relationship Diagrams |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Companion document | `08-MongoDB-Database-Design.md` |
| Scope | Conceptual relationships, cardinalities, illustrative document structures |

### Purpose and scope

This document visualizes the relationships in `08-MongoDB-Database-Design.md` and shows **illustrative** document shapes.

- The diagrams are conceptual. MongoDB does not enforce foreign keys, so an arrow means "the application treats this as a reference", not a database constraint.
- The JSON examples are fictional and abbreviated. They are not seed data and must not be used as fixtures without review.
- Field lists are selective; the authoritative field list is in `08`.
- Nothing here defines an API contract.

### How to read the notation

| Notation | Meaning |
|---|---|
| `1 : 0..N` | One to zero-or-many |
| `1 : 1` | One to exactly one |
| `N : 0..1` | Zero-or-many to zero-or-one |

The Mermaid ER diagrams use the equivalent crow's-foot symbols; the table above is only a reading aid.

`PK`, `FK`, and `UK` mark primary identifiers, logical references, and fields participating in a unique index. An attribute typed `array` is an embedded array, not a separate entity.

### Important modelling note

Three relationships are **embedded, not referenced**, and therefore do not appear as separate entities in the ER diagrams:

1. Route stop sequences live inside `routes.stopSequence`.
2. Seat definitions live inside `seat_layouts.seats`.
3. Reservation intervals live inside `seat_inventory.reservations`.

That is deliberate: each is the atomic unit of its aggregate. Drawing them as separate entities would misrepresent the transaction boundaries.

---

## 1. Domain Map

```mermaid
flowchart TB
    subgraph IAM["Identity and access"]
        BA["Better Auth<br/>user, session, account"]
        SP["staff_profiles"]
        PP["passenger_profiles"]
        RL["roles"]
        CA["counter_assignments"]
    end

    subgraph MASTER["Master data"]
        ST["stops"]
        RT["routes"]
        BS["buses"]
        SL["seat_layouts"]
        CN["counters"]
    end

    subgraph OPS["Trips and fares"]
        TR["trips"]
        FV["fare_versions"]
        FE["fare_entries"]
        FQ["fare_quotes"]
    end

    subgraph CORE["Inventory and sales"]
        SI["seat_inventory"]
        BK["bookings"]
        TK["tickets"]
        PM["payments"]
        PE["payment_events"]
        RF["refunds"]
    end

    subgraph COUNTER["Counter operations"]
        SH["shifts"]
        CE["cash_exceptions"]
    end

    subgraph PLATFORM["Platform"]
        AU["audit_events"]
        OB["outbox_events"]
        NT["notifications"]
        JB["jobs"]
        ID["idempotency_records"]
        CS["company_settings"]
        RC["reason_codes"]
    end

    BA --> SP
    BA --> PP
    RL --> SP
    SP --> CA
    CN --> CA
    CN --> SH
    SP --> SH
    SH --> CE

    ST --> RT
    BS --> SL
    RT --> TR
    SL --> TR
    RT --> FV
    FV --> FE
    TR --> FQ
    TR --> SI
    TR --> BK
    FQ --> BK
    BK --> TK
    BK --> PM
    PM --> PE
    PM --> RF

    BK --> AU
    PM --> AU
    SH --> AU
    BK --> OB
    OB --> NT
    ID --> BK
    CS -.-> TR
    RC -.-> CE
```

---

## 2. Identity, Access, and Counter Relationships

```mermaid
erDiagram
    AUTH_USER ||--o| STAFF_PROFILES : "staff identity"
    AUTH_USER ||--o| PASSENGER_PROFILES : "passenger identity"
    ROLES ||--o{ STAFF_PROFILES : "role codes"
    STAFF_PROFILES ||--o{ COUNTER_ASSIGNMENTS : "is assigned"
    COUNTERS ||--o{ COUNTER_ASSIGNMENTS : "receives staff"
    COUNTERS ||--o{ SHIFTS : "operates"
    STAFF_PROFILES ||--o{ SHIFTS : "works"
    SHIFTS ||--o{ CASH_EXCEPTIONS : "raises"
    BOOKINGS }o--o| SHIFTS : "sold during"
    PAYMENTS }o--o| SHIFTS : "collected during"

    AUTH_USER {
        string id PK
        string email
        string phone
        boolean emailVerified
    }

    STAFF_PROFILES {
        ObjectId id PK
        string userId FK,UK
        string employeeCode UK
        string fullName
        string status
        array roleCodes FK
        ObjectId primaryCounterId FK
        int authzVersion
    }

    PASSENGER_PROFILES {
        ObjectId id PK
        string userId FK,UK
        string mobile
        string status
    }

    ROLES {
        ObjectId id PK
        string code UK
        array capabilities
        string scope
        object limits
    }

    COUNTERS {
        ObjectId id PK
        string code UK
        string name
        string status
    }

    COUNTER_ASSIGNMENTS {
        ObjectId id PK
        ObjectId staffId FK
        ObjectId counterId FK
        date validFrom
        date validTo
        string status
    }

    SHIFTS {
        ObjectId id PK
        ObjectId counterId FK
        ObjectId agentId FK
        string status
        date openedAt
        money openingFloat
        money declaredClosing
        money expectedCash
        money variance
    }

    CASH_EXCEPTIONS {
        ObjectId id PK
        ObjectId shiftId FK
        string type
        money amount
        string status
        string reasonCode
        ObjectId approvedBy FK
    }

    %% Reference-only entities. Their full attributes are declared in sections 3 and 4.
    BOOKINGS {
        ObjectId id PK
    }

    PAYMENTS {
        ObjectId id PK
    }
```

**Relationship notes**

- `BOOKINGS` and `PAYMENTS` appear here only as reference targets for shift attribution; their attributes are declared in §4.
- `AUTH_USER` is owned by Better Auth. The domain never writes it directly, and there is no database-level foreign key.
- A staff profile exists only for staff; a passenger profile is optional. The same person could theoretically hold both, and the application keeps the concerns separate.
- Role assignment is an array of stable codes, so a role change is one document edit plus cache invalidation by `authzVersion`.
- A shift is the accounting join between a counter and an agent. It is also the attribution target for counter sales and payments.
- A cash exception always belongs to a shift, even when it references a booking or payment.

---

## 3. Master Data, Trips, and Fares

```mermaid
erDiagram
    STOPS ||--o{ ROUTES : "ordered in"
    ROUTES ||--o{ TRIPS : "instantiated as"
    BUSES ||--o{ TRIPS : "operates"
    SEAT_LAYOUTS ||--o{ TRIPS : "lays out"
    ROUTES ||--o{ FARE_VERSIONS : "priced by"
    FARE_VERSIONS ||--o{ FARE_ENTRIES : "contains"
    TRIPS ||--o{ FARE_QUOTES : "quoted for"
    FARE_VERSIONS ||--o{ FARE_QUOTES : "resolves"
    TRIPS ||--o{ SEAT_INVENTORY : "has seats"
    TRIPS ||--o{ BOOKINGS : "sold on"

    STOPS {
        ObjectId id PK
        string code UK
        string canonicalName
        string displayName
        array aliases
        string status
    }

    ROUTES {
        ObjectId id PK
        string code
        string direction
        int version
        array stopSequence
        string status
        date effectiveFrom
        string checksum
    }

    BUSES {
        ObjectId id PK
        string registrationNo UK
        string code UK
        int seatCapacity
        string status
    }

    SEAT_LAYOUTS {
        ObjectId id PK
        string layoutCode
        int version
        int totalSeats
        array seats
        string status
    }

    TRIPS {
        ObjectId id PK
        string tripCode UK
        ObjectId routeId FK
        int routeVersion
        date serviceDate
        date departureAt
        ObjectId busId FK
        ObjectId layoutId FK
        array stopTimes
        string status
        string salesStatus
    }

    FARE_VERSIONS {
        ObjectId id PK
        ObjectId routeId FK
        int version
        string method
        string currency
        string status
        date effectiveFrom
    }

    FARE_ENTRIES {
        ObjectId id PK
        ObjectId fareVersionId FK
        int originIndex
        int destinationIndex
        string categoryCode
        int amountMinor
    }

    FARE_QUOTES {
        ObjectId id PK
        string quoteRef UK
        ObjectId tripId FK
        ObjectId fareVersionId FK
        int originIndex
        int destinationIndex
        money total
        string status
        date expiresAt
    }

    SEAT_INVENTORY {
        ObjectId id PK
        ObjectId tripId FK
        string seatId
        array reservations
        int reservationCount
    }

    BOOKINGS {
        ObjectId id PK
        string bookingRef UK
        ObjectId tripId FK
        string status
        array passengers
        object fareSnapshot
    }
```

**Relationship notes**

- `ROUTES.stopSequence` and `SEAT_LAYOUTS.seats` are embedded. The lines to trips represent the pinned `routeVersion` and `layoutVersion`, not a live lookup.
- A fare version belongs to one route and direction. Entries are separate documents because a table can contain every ordered pair and category; the unique key is `(fareVersionId, originIndex, destinationIndex, categoryCode)`.
- A quote resolves exactly one fare version and one trip segment. The booking copies the result into `fareSnapshot` so the quote can expire without affecting the sale.
- `seat_inventory` is shown once per trip in the diagram, but physically there is one document per `(tripId, seatId)`.

---

## 4. Inventory, Booking, Payment, and Ticket Relationships

```mermaid
erDiagram
    TRIPS ||--o{ SEAT_INVENTORY : "one per seat"
    TRIPS ||--o{ BOOKINGS : "contains"
    BOOKINGS ||--o{ TICKETS : "issues"
    BOOKINGS ||--o{ PAYMENTS : "attempts"
    PAYMENTS ||--o{ PAYMENT_EVENTS : "confirmed by"
    PAYMENTS ||--o{ REFUNDS : "refunded by"
    BOOKINGS ||--o{ REFUNDS : "owed"
    FARE_QUOTES ||--o| BOOKINGS : "consumed by"
    SHIFTS ||--o{ PAYMENTS : "collects"

    SEAT_INVENTORY {
        ObjectId id PK
        ObjectId tripId FK
        string seatId
        int reservationCount
        array reservations
    }

    BOOKINGS {
        ObjectId id PK
        string bookingRef UK
        ObjectId tripId FK
        string channel
        string status
        object segment
        array passengers
        object fareSnapshot
        object paymentSummary
        array reservationRefs
        date createdAt
    }

    TICKETS {
        ObjectId id PK
        string ticketNumber UK
        ObjectId bookingId FK
        ObjectId passengerId
        string seatId
        string status
        string qrTokenHash UK
        int reprintCount
    }

    PAYMENTS {
        ObjectId id PK
        string paymentRef UK
        ObjectId bookingId FK
        int attemptNo
        string method
        string status
        int amountMinor
        string providerPaymentId
        int refundedAmountMinor
    }

    PAYMENT_EVENTS {
        ObjectId id PK
        string provider
        string eventId UK
        string eventType
        boolean signatureVerified
        string processingStatus
        ObjectId paymentId FK
    }

    REFUNDS {
        ObjectId id PK
        string refundRef UK
        ObjectId bookingId FK
        ObjectId paymentId FK
        int amountMinor
        string status
        ObjectId approvedBy FK
    }

    %% Reference-only entities. Their full attributes are declared in section 3.
    TRIPS {
        ObjectId id PK
    }

    FARE_QUOTES {
        ObjectId id PK
    }

    SHIFTS {
        ObjectId id PK
    }
```

**Relationship notes**

- A booking owns many tickets, one per passenger. The unique constraint `(bookingId, passengerId)` is the database guarantee that a passenger cannot be ticketed twice.
- A booking may have several payment attempts, but the proposed partial unique index allows at most one `succeeded` payment.
- A payment may have many provider events. The unique `(provider, eventId)` is the duplicate defence.
- A payment may have several partial refunds; the sum is guarded against the captured amount.
- The `reservations` array references `bookings` by identifier, but there is no foreign key. The booking's `reservationRefs` is the application-level reverse pointer used for confirmation and release.

---

## 5. Platform Relationships

```mermaid
erDiagram
    BOOKINGS ||--o{ AUDIT_EVENTS : "produces"
    PAYMENTS ||--o{ AUDIT_EVENTS : "produces"
    SHIFTS ||--o{ AUDIT_EVENTS : "produces"
    OUTBOX_EVENTS ||--o{ NOTIFICATIONS : "dispatches"
    BOOKINGS ||--o{ OUTBOX_EVENTS : "emits"
    IDEMPOTENCY_RECORDS }o--o| BOOKINGS : "creates once"
    IDEMPOTENCY_RECORDS }o--o| PAYMENTS : "creates once"
    COMPANY_SETTINGS ||..o{ TRIPS : "policy applies"
    REASON_CODES ||..o{ REFUNDS : "labels"
    REASON_CODES ||..o{ CASH_EXCEPTIONS : "labels"

    AUDIT_EVENTS {
        ObjectId id PK
        string eventId UK
        date occurredAt
        object actor
        object context
        string action
        string entityType
        string entityId
        string outcome
        object changes
    }

    OUTBOX_EVENTS {
        ObjectId id PK
        string eventId UK
        string type
        string status
        date availableAt
        date leaseExpiresAt
        object payload
    }

    NOTIFICATIONS {
        ObjectId id PK
        string notificationId UK
        ObjectId outboxEventId FK
        string channel
        string status
        int attempts
    }

    JOBS {
        ObjectId id PK
        string jobType
        string dedupeKey UK
        string status
        date runAt
        date leaseExpiresAt
    }

    IDEMPOTENCY_RECORDS {
        ObjectId id PK
        string actorId
        string operation
        string key
        string requestHash
        string status
        ObjectId resourceId
    }

    COMPANY_SETTINGS {
        string id PK
        string currency
        string timeZone
        object policies
    }

    REASON_CODES {
        ObjectId id PK
        string code UK
        string domain
        boolean requiresNote
    }

    %% Reference-only entities. Their full attributes are declared in sections 2, 3, and 4.
    BOOKINGS {
        ObjectId id PK
    }

    PAYMENTS {
        ObjectId id PK
    }

    SHIFTS {
        ObjectId id PK
    }

    TRIPS {
        ObjectId id PK
    }

    REFUNDS {
        ObjectId id PK
    }

    CASH_EXCEPTIONS {
        ObjectId id PK
    }
```

**Relationship notes**

- Bare entities with only `id` are reference targets; their attributes and constraints are defined in the section named above.
- Audit, outbox, jobs, and idempotency are infrastructure collections. They reference business records but are never owned by them.
- An outbox event has at most one notification per channel, enforced by `(outboxEventId, channel)`.
- `COMPANY_SETTINGS` is a singleton and is shown as a logical influence, not a hard reference.
- Reason codes are referenced by code strings, so they can be retired without breaking historical records.

---

## 6. Cardinality Summary

| Parent | Child | Cardinality | Reference field | Enforced by |
|---|---|---|---|---|
| Better Auth user | Staff profile | 1 : 0..1 | `staff_profiles.userId` | Unique index + application |
| Better Auth user | Passenger profile | 1 : 0..1 | `passenger_profiles.userId` | Unique index |
| Role | Staff profiles | 1 : 0..N | `staff_profiles.roleCodes[]` | Application |
| Counter | Counter assignments | 1 : 0..N | `counter_assignments.counterId` | Application |
| Staff | Counter assignments | 1 : 0..N | `counter_assignments.staffId` | Application |
| Counter | Shifts | 1 : 0..N | `shifts.counterId` | Application; one open enforced by partial unique |
| Shift | Cash exceptions | 1 : 0..N | `cash_exceptions.shiftId` | Application |
| Route | Trips | 1 : 0..N | `trips.routeId` + `routeVersion` | Application |
| Route | Fare versions | 1 : 0..N | `fare_versions.routeId` | Unique version |
| Fare version | Fare entries | 1 : 0..N | `fare_entries.fareVersionId` | Unique pair + category |
| Trip | Seat inventory | 1 : 0..N (N = seats) | `seat_inventory.tripId` | Unique `(tripId, seatId)` |
| Trip | Bookings | 1 : 0..N | `bookings.tripId` | Application |
| Trip | Fare quotes | 1 : 0..N | `fare_quotes.tripId` | Application |
| Fare quote | Booking | 1 : 0..1 | `bookings` quote reference, `quote.consumedByBookingId` | Conditional consume |
| Booking | Tickets | 1 : N | `tickets.bookingId` | Unique `(bookingId, passengerId)` |
| Booking | Payments | 1 : 0..N | `payments.bookingId` | Unique `(bookingId, attemptNo)` |
| Payment | Payment events | 1 : 0..N | `payment_events.paymentId` | Unique `(provider, eventId)` |
| Payment | Refunds | 1 : 0..N | `refunds.paymentId` | Guarded balance |
| Booking | Refunds | 1 : 0..N | `refunds.bookingId` | Application |
| Outbox event | Notifications | 1 : 0..N (one per channel) | `notifications.outboxEventId` | Unique `(outboxEventId, channel)` |
| Booking / payment | Audit events | 1 : 0..N | `audit_events.entityId` | Append-only |
| Booking / payment | Idempotency record | 1 : 0..1 per key | `idempotency_records.resourceId` | Unique `(actorId, operation, key)` |

Every "application" enforcement above is a named use case with a test. MongoDB does not cascade deletes or reject orphaned references, so integrity depends on the write path and the operational checks in `08` §14.7.

---

## 7. Illustrative Documents

> **ILLUSTRATIVE ONLY.** All identifiers, names, phone numbers, and amounts below are fictional. ObjectIds are valid 24-character hex strings so the examples are copyable, but they reference nothing real. Dates are shown as ISO-8601 strings for readability; MongoDB stores them as BSON `Date`. Money is always integer minor units.

### 7.1 `seat_inventory` - one document per trip and seat

This example deliberately contains all four reservation states on one seat, including a released interval that would have overlapped a confirmed one. That is valid because released intervals are historical and never participate in the overlap predicate.

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c101" },
  "tripId": { "$oid": "66f1a2b3c4d5e6f7a8b9c001" },
  "seatId": "12A",
  "seatLabel": "12A",
  "seatType": "window",
  "routeVersion": 3,
  "stopCount": 5,
  "reservations": [
    {
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d001" },
      "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
      "bookingRef": "7KQ4M2",
      "bookingPassengerId": { "$oid": "66f1a2b3c4d5e6f7a8b9c211" },
      "originIndex": 1,
      "destinationIndex": 4,
      "status": "confirmed",
      "channel": "online",
      "actorType": "passenger",
      "actorId": { "$oid": "66f1a2b3c4d5e6f7a8b9c301" },
      "heldAt": "2026-12-08T04:10:00.000Z",
      "expiresAt": null,
      "confirmedAt": "2026-12-08T04:14:22.000Z",
      "fareQuoteId": { "$oid": "66f1a2b3c4d5e6f7a8b9c401" },
      "amountMinor": 85000,
      "currency": "BDT"
    },
    {
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d002" },
      "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c202" },
      "bookingRef": "P9XW3B",
      "originIndex": 0,
      "destinationIndex": 1,
      "status": "held",
      "channel": "counter",
      "actorType": "staff",
      "actorId": { "$oid": "66f1a2b3c4d5e6f7a8b9c302" },
      "counterId": { "$oid": "66f1a2b3c4d5e6f7a8b9c501" },
      "shiftId": { "$oid": "66f1a2b3c4d5e6f7a8b9c601" },
      "heldAt": "2026-12-10T09:31:00.000Z",
      "expiresAt": "2026-12-10T09:36:00.000Z",
      "fareQuoteId": { "$oid": "66f1a2b3c4d5e6f7a8b9c402" },
      "amountMinor": 35000,
      "currency": "BDT"
    },
    {
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d003" },
      "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c203" },
      "bookingRef": "H2ND8C",
      "originIndex": 0,
      "destinationIndex": 2,
      "status": "released",
      "channel": "online",
      "actorType": "passenger",
      "actorId": { "$oid": "66f1a2b3c4d5e6f7a8b9c303" },
      "heldAt": "2026-12-07T11:02:00.000Z",
      "expiresAt": "2026-12-07T11:12:00.000Z",
      "releasedAt": "2026-12-07T11:08:44.000Z",
      "releaseReason": "passenger_cancelled",
      "amountMinor": 55000,
      "currency": "BDT"
    },
    {
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d004" },
      "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c204" },
      "bookingRef": "T5RV1M",
      "originIndex": 2,
      "destinationIndex": 4,
      "status": "expired",
      "channel": "online",
      "actorType": "passenger",
      "actorId": { "$oid": "66f1a2b3c4d5e6f7a8b9c304" },
      "heldAt": "2026-12-09T15:40:00.000Z",
      "expiresAt": "2026-12-09T15:50:00.000Z",
      "expiredAt": "2026-12-09T15:56:12.000Z",
      "amountMinor": 40000,
      "currency": "BDT"
    }
  ],
  "activeCount": 2,
  "reservationCount": 4,
  "rev": 7,
  "createdAt": "2026-12-01T06:00:00.000Z",
  "updatedAt": "2026-12-10T09:31:00.000Z"
}
```

**What this demonstrates**

- The confirmed interval `[1,4)` and the active hold `[0,1)` are adjacent: they share only stop index 1, so both are allowed.
- The released `[0,2)` and expired `[2,4)` entries remain as history but cannot block anything.
- The expired entry is still `status: "expired"` rather than deleted, preserving evidence and keeping `reservationCount` meaningful.
- `activeCount` is diagnostic; correctness comes from the predicate, not from this counter.

### 7.2 `bookings` - confirmed booking with two passengers

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "bookingRef": "7KQ4M2",
  "status": "confirmed",
  "channel": "online",
  "tripId": { "$oid": "66f1a2b3c4d5e6f7a8b9c001" },
  "tripSnapshot": {
    "tripCode": "2026-12-15-MIR-VAG-0600",
    "routeCode": "MIR-VAG",
    "routeVersion": 3,
    "direction": "forward",
    "serviceDate": "2026-12-15",
    "departureAt": "2026-12-15T00:30:00.000Z",
    "busRegistration": "DHAKA-METRO-BA-11-2345",
    "layoutVersion": 2
  },
  "segment": {
    "originIndex": 1,
    "destinationIndex": 4,
    "originStopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c701" },
    "destinationStopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c704" },
    "originName": "Mawa",
    "destinationName": "Vagga (Bhanga)"
  },
  "passengerCount": 2,
  "contact": {
    "name": "Rahim Uddin",
    "mobile": "+8801700000001",
    "email": "rahim@example.test"
  },
  "passengers": [
    {
      "passengerId": { "$oid": "66f1a2b3c4d5e6f7a8b9c211" },
      "name": "Rahim Uddin",
      "mobile": "+8801700000001",
      "age": 34,
      "gender": "male",
      "categoryCode": "adult",
      "seatId": "12A",
      "seatLabel": "12A",
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d001" },
      "ticketId": { "$oid": "66f1a2b3c4d5e6f7a8b9c801" },
      "fareAmountMinor": 85000
    },
    {
      "passengerId": { "$oid": "66f1a2b3c4d5e6f7a8b9c212" },
      "name": "Fatima Akter",
      "mobile": "+8801700000002",
      "age": 29,
      "gender": "female",
      "categoryCode": "adult",
      "seatId": "12B",
      "seatLabel": "12B",
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d005" },
      "ticketId": { "$oid": "66f1a2b3c4d5e6f7a8b9c802" },
      "fareAmountMinor": 85000
    }
  ],
  "fareSnapshot": {
    "fareVersionId": { "$oid": "66f1a2b3c4d5e6f7a8b9c901" },
    "currency": "BDT",
    "lines": [
      { "code": "BASE", "label": "Mawa to Vagga", "kind": "base", "amountMinor": 170000 }
    ],
    "subtotalMinor": 170000,
    "discountMinor": 0,
    "feeMinor": 0,
    "totalMinor": 170000,
    "snapshotAt": "2026-12-08T04:05:00.000Z"
  },
  "paymentSummary": {
    "requiredMinor": 170000,
    "paidMinor": 170000,
    "refundedMinor": 0,
    "currency": "BDT",
    "status": "paid"
  },
  "hold": {
    "earliestExpiresAt": "2026-12-08T04:15:00.000Z",
    "latestExpiresAt": "2026-12-08T04:15:00.000Z"
  },
  "reservationRefs": [
    {
      "seatId": "12A",
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d001" },
      "passengerId": { "$oid": "66f1a2b3c4d5e6f7a8b9c211" }
    },
    {
      "seatId": "12B",
      "reservationId": { "$oid": "66f1a2b3c4d5e6f7a8b9d005" },
      "passengerId": { "$oid": "66f1a2b3c4d5e6f7a8b9c212" }
    }
  ],
  "createdBy": {
    "actorType": "passenger",
    "actorId": { "$oid": "66f1a2b3c4d5e6f7a8b9c301" },
    "counterId": null,
    "shiftId": null
  },
  "statusHistory": [
    { "from": "PaymentPending", "to": "PaymentReceived", "at": "2026-12-08T04:13:58.000Z" },
    { "from": "PaymentReceived", "to": "ConfirmationPending", "at": "2026-12-08T04:14:01.000Z" },
    { "from": "ConfirmationPending", "to": "Confirmed", "at": "2026-12-08T04:14:22.000Z" }
  ],
  "rev": 4,
  "createdAt": "2026-12-08T04:10:00.000Z",
  "updatedAt": "2026-12-08T04:14:22.000Z",
  "confirmedAt": "2026-12-08T04:14:22.000Z",
  "cancelledAt": null,
  "completedAt": null,
  "expiredAt": null
}
```

### 7.3 `tickets` - one per passenger

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c801" },
  "ticketNumber": "TKT-2026-00018421",
  "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "bookingRef": "7KQ4M2",
  "passengerId": { "$oid": "66f1a2b3c4d5e6f7a8b9c211" },
  "tripId": { "$oid": "66f1a2b3c4d5e6f7a8b9c001" },
  "seatId": "12A",
  "seatLabel": "12A",
  "segment": {
    "originIndex": 1,
    "destinationIndex": 4,
    "originName": "Mawa",
    "destinationName": "Vagga (Bhanga)"
  },
  "status": "issued",
  "qrTokenHash": "9f2c7d1e5a4b8c3f6e0d2a1b4c7e9f8a6d3b2c1e5f4a7b8c9d0e1f2a3b4c5d6e",
  "qrTokenPrefix": "QT7KQ",
  "qrVersion": 1,
  "issuedAt": "2026-12-08T04:14:22.000Z",
  "issuedBy": {
    "actorType": "system",
    "actorId": null,
    "counterId": null,
    "shiftId": null
  },
  "reprintCount": 0,
  "lastReprintAt": null,
  "lastReprintBy": null,
  "voidedAt": null,
  "voidedBy": null,
  "voidReasonCode": null,
  "snapshot": {
    "passengerName": "Rahim Uddin",
    "departureAt": "2026-12-15T00:30:00.000Z",
    "fareAmountMinor": 85000,
    "currency": "BDT"
  },
  "createdAt": "2026-12-08T04:14:22.000Z",
  "updatedAt": "2026-12-08T04:14:22.000Z"
}
```

### 7.4 `payments` and `payment_events`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9ca01" },
  "paymentRef": "PAY-2026-7KQ4M2-1",
  "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "bookingRef": "7KQ4M2",
  "attemptNo": 1,
  "channel": "online",
  "method": "gateway",
  "provider": "example_gateway",
  "amountMinor": 170000,
  "currency": "BDT",
  "status": "succeeded",
  "providerIntentId": "pi_example_9x2k",
  "providerPaymentId": "pp_example_4m7q",
  "quoteId": { "$oid": "66f1a2b3c4d5e6f7a8b9c401" },
  "fareVersionId": { "$oid": "66f1a2b3c4d5e6f7a8b9c901" },
  "idempotencyKey": "3f6c2a90-1b7e-4c55-9d2a-8e1f0b7c4d12",
  "requestedAt": "2026-12-08T04:11:00.000Z",
  "expiresAt": "2026-12-08T04:15:00.000Z",
  "completedAt": "2026-12-08T04:13:58.000Z",
  "failureCode": null,
  "failureMessage": null,
  "collectedBy": null,
  "refundedAmountMinor": 0,
  "reconciliation": {
    "state": "matched",
    "attempts": 1,
    "lastCheckedAt": "2026-12-08T04:14:00.000Z",
    "note": null
  },
  "createdAt": "2026-12-08T04:11:00.000Z",
  "updatedAt": "2026-12-08T04:13:58.000Z"
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9cb01" },
  "provider": "example_gateway",
  "eventId": "evt_example_01J8Z3K4",
  "eventType": "payment_succeeded",
  "receivedAt": "2026-12-08T04:13:57.000Z",
  "signatureVerified": true,
  "payloadHash": "b6d8f0a2c4e6913579bdf02468ace13579bdf02468ace13579bdf02468ace135",
  "normalized": {
    "providerPaymentId": "pp_example_4m7q",
    "providerIntentId": "pi_example_9x2k",
    "amountMinor": 170000,
    "currency": "BDT",
    "status": "succeeded"
  },
  "paymentId": { "$oid": "66f1a2b3c4d5e6f7a8b9ca01" },
  "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "processingStatus": "processed",
  "processingAttempts": 1,
  "processedAt": "2026-12-08T04:14:22.000Z",
  "lastError": null
}
```

**Notes**

- The raw provider payload is intentionally absent. The hash, normalized fields, and provider references support reconciliation without creating a second store of personal or instrument data.
- The payment is `succeeded`, but the booking only becomes `confirmed` through the guarded confirmation use case. The two are deliberately not the same write.

### 7.5 `refunds`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9cc01" },
  "refundRef": "RFD-2026-7KQ4M2-1",
  "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "paymentId": { "$oid": "66f1a2b3c4d5e6f7a8b9ca01" },
  "ticketIds": [{ "$oid": "66f1a2b3c4d5e6f7a8b9c801" }],
  "amountMinor": 85000,
  "currency": "BDT",
  "method": "provider_reversal",
  "reasonCode": "passenger_cancelled",
  "policyCode": "REFUND_TIER_B",
  "status": "pending",
  "requestedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c301" },
  "requestedAt": "2026-12-10T06:20:00.000Z",
  "approvedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c305" },
  "approvedAt": "2026-12-10T06:31:00.000Z",
  "providerRefundId": null,
  "processedAt": null,
  "failureCode": null,
  "failureMessage": null,
  "notes": "One passenger cancelled; second passenger remains confirmed.",
  "evidence": null,
  "idempotencyKey": "refund-7KQ4M2-1-passenger-211",
  "createdAt": "2026-12-10T06:20:00.000Z",
  "updatedAt": "2026-12-10T06:31:00.000Z"
}
```

### 7.6 `routes` and `trips`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c710" },
  "code": "MIR-VAG",
  "name": "Mirpur-12 to Vagga (Bhanga)",
  "direction": "forward",
  "version": 3,
  "stopSequence": [
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c700" }, "index": 0, "displayNameSnapshot": "Mirpur-12", "offsetKm": 0 },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c701" }, "index": 1, "displayNameSnapshot": "Mawa", "offsetKm": 38 },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c702" }, "index": 2, "displayNameSnapshot": "Nowdoba", "offsetKm": 57 },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c703" }, "index": 3, "displayNameSnapshot": "Pachchar", "offsetKm": 74 },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c704" }, "index": 4, "displayNameSnapshot": "Vagga (Bhanga)", "offsetKm": 96 }
  ],
  "status": "published",
  "effectiveFrom": "2026-11-01T00:00:00.000Z",
  "effectiveTo": null,
  "checksum": "sha256:5c1e8a2f...",
  "publishedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c306" },
  "publishedAt": "2026-10-28T09:00:00.000Z",
  "rev": 2,
  "createdAt": "2026-10-27T12:00:00.000Z",
  "updatedAt": "2026-10-28T09:00:00.000Z"
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c001" },
  "tripCode": "2026-12-15-MIR-VAG-0600",
  "routeId": { "$oid": "66f1a2b3c4d5e6f7a8b9c710" },
  "routeCode": "MIR-VAG",
  "routeVersion": 3,
  "direction": "forward",
  "serviceDate": "2026-12-15",
  "departureAt": "2026-12-15T00:30:00.000Z",
  "arrivalEstimateAt": "2026-12-15T03:10:00.000Z",
  "stopTimes": [
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c700" }, "stopIndex": 0, "displayNameSnapshot": "Mirpur-12", "scheduledAt": "2026-12-15T00:30:00.000Z" },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c701" }, "stopIndex": 1, "displayNameSnapshot": "Mawa", "scheduledAt": "2026-12-15T01:25:00.000Z" },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c702" }, "stopIndex": 2, "displayNameSnapshot": "Nowdoba", "scheduledAt": "2026-12-15T01:55:00.000Z" },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c703" }, "stopIndex": 3, "displayNameSnapshot": "Pachchar", "scheduledAt": "2026-12-15T02:25:00.000Z" },
    { "stopId": { "$oid": "66f1a2b3c4d5e6f7a8b9c704" }, "stopIndex": 4, "displayNameSnapshot": "Vagga (Bhanga)", "scheduledAt": "2026-12-15T03:10:00.000Z" }
  ],
  "busId": { "$oid": "66f1a2b3c4d5e6f7a8b9c720" },
  "busRegistrationSnapshot": "DHAKA-METRO-BA-11-2345",
  "layoutId": { "$oid": "66f1a2b3c4d5e6f7a8b9c730" },
  "layoutVersion": 2,
  "seatCount": 40,
  "status": "scheduled",
  "salesStatus": "open",
  "statusHistory": [
    { "status": "scheduled", "at": "2026-11-20T07:00:00.000Z", "by": { "$oid": "66f1a2b3c4d5e6f7a8b9c306" } }
  ],
  "cancellation": null,
  "publishedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c306" },
  "publishedAt": "2026-11-20T07:00:00.000Z",
  "rev": 1,
  "createdAt": "2026-11-19T15:40:00.000Z",
  "updatedAt": "2026-11-20T07:00:00.000Z"
}
```

**Note.** The trip copies the name and time of each stop. If O-01 later changes the display spelling of Vagga, this trip and every historical booking keep the name they were sold with; new trips use the new label. That is intentional snapshot behaviour, not duplication to be cleaned up.

### 7.7 `fare_versions` and `fare_entries`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c901" },
  "routeId": { "$oid": "66f1a2b3c4d5e6f7a8b9c710" },
  "routeCode": "MIR-VAG",
  "direction": "forward",
  "version": 4,
  "method": "pair_matrix",
  "currency": "BDT",
  "roundingRule": "nearest_1",
  "status": "published",
  "effectiveFrom": "2026-12-01T00:00:00.000Z",
  "effectiveTo": null,
  "entryCount": 10,
  "checksum": "sha256:a91c4d77...",
  "approvedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c307" },
  "approvedAt": "2026-11-26T10:00:00.000Z",
  "publishedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c306" },
  "publishedAt": "2026-11-27T08:00:00.000Z",
  "notes": "Effective for December 2026 departures.",
  "rev": 3,
  "createdAt": "2026-11-25T13:20:00.000Z",
  "updatedAt": "2026-11-27T08:00:00.000Z"
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c911" },
  "fareVersionId": { "$oid": "66f1a2b3c4d5e6f7a8b9c901" },
  "routeId": { "$oid": "66f1a2b3c4d5e6f7a8b9c710" },
  "direction": "forward",
  "originIndex": 1,
  "destinationIndex": 4,
  "categoryCode": "adult",
  "amountMinor": 85000,
  "currency": "BDT",
  "createdAt": "2026-11-25T13:20:00.000Z",
  "updatedAt": "2026-11-25T13:20:00.000Z"
}
```

The unique key `(fareVersionId, originIndex, destinationIndex, categoryCode)` means the ten ordered pairs of a five-stop route are ten entries, not a triangular matrix with hidden duplicates. A return direction is a separate version with its own entries.

### 7.8 `shifts` and `cash_exceptions`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c601" },
  "counterId": { "$oid": "66f1a2b3c4d5e6f7a8b9c501" },
  "agentId": { "$oid": "66f1a2b3c4d5e6f7a8b9c302" },
  "status": "open",
  "openedAt": "2026-12-10T02:00:00.000Z",
  "openingFloat": { "amountMinor": 500000, "currency": "BDT" },
  "closedAt": null,
  "declaredClosing": null,
  "expectedCash": null,
  "variance": null,
  "summary": null,
  "varianceReasonCode": null,
  "verifiedBy": null,
  "verifiedAt": null,
  "deviceId": null,
  "rev": 1,
  "createdAt": "2026-12-10T02:00:00.000Z",
  "updatedAt": "2026-12-10T02:00:00.000Z"
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9cd01" },
  "type": "duplicate_payment",
  "shiftId": { "$oid": "66f1a2b3c4d5e6f7a8b9c601" },
  "counterId": { "$oid": "66f1a2b3c4d5e6f7a8b9c501" },
  "agentId": { "$oid": "66f1a2b3c4d5e6f7a8b9c302" },
  "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c205" },
  "paymentId": { "$oid": "66f1a2b3c4d5e6f7a8b9ca02" },
  "amount": { "amountMinor": 60000, "currency": "BDT" },
  "status": "pending",
  "reasonCode": "provider_duplicate_capture",
  "note": "Second capture detected during reconciliation; original remains valid.",
  "requestedBy": { "$oid": "66f1a2b3c4d5e6f7a8b9c308" },
  "requestedAt": "2026-12-10T07:15:00.000Z",
  "approvedBy": null,
  "approvedAt": null,
  "resolution": null,
  "createdAt": "2026-12-10T07:15:00.000Z",
  "updatedAt": "2026-12-10T07:15:00.000Z"
}
```

**Note.** A duplicate-payment exception is a record, not a correction. The second capture is refunded through `refunds`; the original payment remains untouched. The exception ties the operational incident to the shift where it was detected.

### 7.9 `staff_profiles` and `roles`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9c302" },
  "userId": "usr_01J8YV7Q3K9M2N4P6R8S0T2V4W",
  "employeeCode": "EMP-0042",
  "fullName": "Nusrat Jahan",
  "mobile": "+8801800000042",
  "email": "nusrat.jahan@example.test",
  "status": "active",
  "roleCodes": ["counter_agent"],
  "primaryCounterId": { "$oid": "66f1a2b3c4d5e6f7a8b9c501" },
  "authzVersion": 3,
  "createdAt": "2026-08-01T05:00:00.000Z",
  "updatedAt": "2026-11-30T06:00:00.000Z",
  "deactivatedAt": null
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9ce01" },
  "code": "counter_agent",
  "name": "Counter Agent",
  "description": "Sells and reprints within an active shift.",
  "capabilities": [
    "counter.sell",
    "counter.reprint",
    "booking.cancel.own",
    "refund.request",
    "cash_exception.record"
  ],
  "scope": "counter",
  "limits": {
    "refundMaxMinor": null,
    "discountMaxMinor": 0,
    "cashCorrectionMaxMinor": 0,
    "voidWindowMinutes": 0
  },
  "status": "active",
  "rev": 2,
  "createdAt": "2026-07-15T04:00:00.000Z",
  "updatedAt": "2026-09-10T04:00:00.000Z"
}
```

**Note.** `limits: null` means "no authority", and `0` means "zero amount allowed". Neither means "unlimited". This distinction prevents a missing limit from becoming an accidental approval right.

### 7.10 `idempotency_records`, `outbox_events`, `audit_events`

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9cf01" },
  "actorId": "usr_01J8YV7Q3K9M2N4P6R8S0T2V4W",
  "operation": "booking.create",
  "key": "b1a2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  "requestHash": "sha256:7d1e5a...",
  "status": "completed",
  "lockedUntil": null,
  "responseStatus": 201,
  "responseBody": {
    "bookingRef": "P9XW3B",
    "status": "HoldCreated"
  },
  "resourceType": "booking",
  "resourceId": { "$oid": "66f1a2b3c4d5e6f7a8b9c202" },
  "createdAt": "2026-12-10T09:30:58.000Z",
  "completedAt": "2026-12-10T09:31:00.000Z",
  "expiresAt": "2027-01-09T09:30:58.000Z"
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9d101" },
  "eventId": "evt_01J8Z4M2Q7",
  "type": "booking.confirmed",
  "aggregateType": "booking",
  "aggregateId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "payload": {
    "bookingRef": "7KQ4M2",
    "ticketIds": [
      { "$oid": "66f1a2b3c4d5e6f7a8b9c801" },
      { "$oid": "66f1a2b3c4d5e6f7a8b9c802" }
    ]
  },
  "occurredAt": "2026-12-08T04:14:22.000Z",
  "status": "pending",
  "availableAt": "2026-12-08T04:14:22.000Z",
  "attempts": 0,
  "maxAttempts": 8,
  "leaseOwner": null,
  "leaseExpiresAt": null,
  "lastError": null,
  "dispatchedAt": null,
  "createdAt": "2026-12-08T04:14:22.000Z"
}
```

```json
{
  "_id": { "$oid": "66f1a2b3c4d5e6f7a8b9d201" },
  "eventId": "aud_01J8Z4N8R2",
  "occurredAt": "2026-12-10T06:31:00.000Z",
  "actor": {
    "type": "staff",
    "id": { "$oid": "66f1a2b3c4d5e6f7a8b9c305" },
    "displayName": "Supervisor A",
    "roleCodes": ["counter_supervisor"]
  },
  "context": {
    "counterId": { "$oid": "66f1a2b3c4d5e6f7a8b9c501" },
    "shiftId": { "$oid": "66f1a2b3c4d5e6f7a8b9c601" },
    "deviceId": null,
    "requestId": "req_01J8Z4N7X5",
    "ipHash": "sha256:2b7e..."
  },
  "action": "refund.approve",
  "entityType": "refund",
  "entityId": "66f1a2b3c4d5e6f7a8b9cc01",
  "bookingId": { "$oid": "66f1a2b3c4d5e6f7a8b9c201" },
  "paymentId": { "$oid": "66f1a2b3c4d5e6f7a8b9ca01" },
  "ticketId": null,
  "tripId": { "$oid": "66f1a2b3c4d5e6f7a8b9c001" },
  "outcome": "allowed",
  "reasonCode": "within_supervisor_limit",
  "changes": {
    "before": { "status": "requested" },
    "after": { "status": "approved" }
  },
  "correlationId": "req_01J8Z4N7X5"
}
```

**Note.** The audit event records the transition, not the full refund document. The refund remains the authoritative record; audit supplies attribution and evidence.

---

## 8. Relationship Integrity Checks

Because MongoDB does not enforce references, these checks are part of the operational contract:

| Check | Query shape | Expected |
|---|---|---|
| Every booking points to an existing trip | `bookings.tripId` not in `trips._id` | Zero |
| Every ticket points to an existing booking and passenger | `tickets.bookingId` not in `bookings._id`; passenger absent from the embedded array | Zero |
| Every confirmed booking has one ticket per passenger | Count mismatch by booking | Zero |
| Every payment points to an existing booking | `payments.bookingId` not in `bookings._id` | Zero |
| Every refund points to an existing payment and booking | Orphan scan | Zero |
| Every seat inventory document points to an existing trip | `seat_inventory.tripId` not in published trips | Zero |
| Every published trip has exactly `seatCount` inventory documents | Group by trip | Zero difference |
| Every confirmed reservation belongs to a confirmed booking | Join `seat_inventory.reservations` to booking state | Zero unexplained |
| Every open shift belongs to an active counter and staff member | Join and status check | Zero |
| Every audit reference resolves | Sample-based referential check | Zero unexplained |

These checks detect drift. They do not repair it. Repair is an approved, audited operation with a written reason.

---

## 9. Diagram Coverage

| Collection | Diagram |
|---|---|
| `user`, `session`, `account`, `verification` | §2 (as `AUTH_USER`, abstracted) |
| `staff_profiles`, `passenger_profiles`, `roles` | §2 |
| `counters`, `counter_assignments`, `shifts`, `cash_exceptions` | §2 |
| `stops`, `routes`, `buses`, `seat_layouts` | §3 |
| `trips`, `fare_versions`, `fare_entries`, `fare_quotes` | §3 |
| `seat_inventory`, `bookings`, `tickets` | §3, §4 |
| `payments`, `payment_events`, `refunds` | §4 |
| `audit_events`, `outbox_events`, `notifications`, `jobs`, `idempotency_records` | §5 |
| `company_settings`, `reason_codes` | §5 |

Every domain collection from `08` §2.2 appears in at least one diagram and in the cardinality summary.

<!-- Diagram coverage complete -->
