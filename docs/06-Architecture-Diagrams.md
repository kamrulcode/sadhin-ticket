# Architecture Diagrams
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 03 — Architecture Diagrams |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Proposed for approval |
| Companion document | `05-System-Architecture.md` |
| Business baseline | Stage 01 v0.4 and Stage 02 documents |

### Purpose and scope

These diagrams visualize the architecture described in `05-System-Architecture.md`. They are explanatory views, not implementation specifications. They do not define database schemas, API payloads, or deployment manifests.

### How to read the diagrams

- **Web application** means the single Next.js application serving passenger, counter, and back-office route groups.
- **Worker** means the background process for expiry, outbox delivery, reconciliation, and scheduled work.
- **Seat inventory aggregate** means the logical record per trip and seat that owns the reservation intervals.
- All availability and confirmation decisions are made server-side. The diagrams show where that authority sits.

### Documentation gap

`Bus_Ticket_System_Flow_Diagram.mmd` remains missing from the workspace. The existing Markdown diagram source was consulted; no `.mmd` content was invented.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph USERS["Users"]
        P["Passenger"]
        CA["Counter agent / supervisor"]
        BO["Back-office staff"]
    end

    subgraph EDGE["Edge"]
        CDN["CDN + WAF + TLS"]
    end

    subgraph WEBAPP["Web application: Next.js"]
        UI["Passenger, counter, and admin UIs<br/>shadcn/ui"]
        RSC["Server components"]
        API["/api/v1 route handlers"]
        HOOK["Payment webhook endpoint"]
        SVC["Application services<br/>use cases + authorization"]
        DOM["Domain rules<br/>intervals, fares, state machine"]
    end

    subgraph WORKER["Worker process"]
        EXP["Hold expiry sweeper"]
        OUT["Outbox dispatcher"]
        REC["Payment and refund reconciliation"]
        RPT["Scheduled reports and archive"]
    end

    subgraph DATA["Data"]
        DB[("MongoDB replica set")]
        AUTHDB[("Better Auth data<br/>same MongoDB cluster")]
    end

    subgraph EXT["External services"]
        PAY["Payment provider"]
        MSG["SMS / email / WhatsApp"]
        OBS["Logs, metrics, traces"]
    end

    P --> CDN
    CA --> CDN
    BO --> CDN
    CDN --> UI
    UI --> RSC
    UI --> API
    RSC --> SVC
    API --> SVC
    HOOK --> SVC
    SVC --> DOM
    SVC --> DB
    SVC --> AUTHDB
    EXP --> DB
    OUT --> DB
    REC --> DB
    RPT --> DB
    SVC --> PAY
    PAY --> HOOK
    OUT --> MSG
    REC --> PAY
    WEBAPP --> OBS
    WORKER --> OBS
```

**What to notice**

- There is one application service layer, regardless of whether the request arrives through a server component, the API, or a webhook.
- The worker shares the database but not the request path. It never owns a business decision that the application layer does not also enforce.
- Payment and messaging are outside the transaction boundary. The outbox and reconciliation flow bridge them.
- Better Auth data lives in the same MongoDB cluster but remains a distinct responsibility from domain data.

---

## 2. Frontend and Backend Interaction

```mermaid
flowchart LR
    subgraph BROWSER["Browser"]
        PAGE["Server-rendered page"]
        CLIENT["Client components<br/>seat map, checkout, forms"]
    end

    subgraph SERVER["Next.js server"]
        RSC["Server components"]
        RH["Route handlers<br/>/api/v1"]
        ACT["Server actions<br/>low-risk forms only"]
        SVC["Application services"]
        AUTHZ["Actor context and<br/>authorization"]
        REPO["Repositories"]
        ADP["Provider adapters"]
    end

    DB[("MongoDB")]
    EXT["Payment / messaging"]

    PAGE --> RSC
    CLIENT --> RH
    CLIENT --> ACT
    RSC --> SVC
    RH --> SVC
    ACT --> SVC
    SVC --> AUTHZ
    SVC --> REPO
    SVC --> ADP
    REPO --> DB
    ADP --> EXT
```

**What to notice**

- Server components call the application layer directly; they do not make an internal HTTP request.
- Client components use the versioned API for interactive work.
- Server actions are limited to low-risk forms. Booking, payment, refund, and shift actions use explicit endpoints so idempotency and audit are uniform.
- Authorization happens inside the application layer, not in the browser and not only in middleware.
- Repositories do not contain business rules, and adapters do not decide outcomes.

---

## 3. Booking and Payment Sequence

```mermaid
sequenceDiagram
    autonumber
    actor P as Passenger
    participant W as Web app
    participant B as Booking API
    participant F as Fare service
    participant I as Inventory service
    participant D as MongoDB
    participant G as Payment provider
    participant K as Worker

    P->>W: Select segment and seats
    W->>B: Request quote
    B->>F: Resolve fare for segment
    F->>D: Read fare version
    D-->>F: Fare table
    F-->>B: Priced breakdown
    B->>D: Persist quote snapshot
    B-->>W: Opaque quote reference

    W->>B: Create booking with quote and seats
    B->>I: Hold seats for segment
    I->>D: Conditional atomic write per seat

    alt Any seat conflicts
        D-->>I: Predicate matches zero documents
        I-->>B: Seat conflict
        B-->>W: 409 SEAT_CONFLICT
    else All seats held
        I->>D: Persist holds and booking attempt
        D-->>I: Committed
        I-->>B: Holds acquired
        B->>D: Booking state PaymentPending
        B-->>W: Payment intent and redirect

        W->>G: Hosted payment
        G-->>B: Signed webhook payment succeeded
        B->>D: Store provider event uniquely
        B->>I: Confirm with ownership and expiry

        alt Guard fails
            D-->>I: Zero documents matched
            I-->>B: Confirmation rejected
            B->>D: Booking ConfirmationFailed and refund pending
            B-->>G: Acknowledge event
        else Guard passes
            D-->>I: Interval confirmed
            B->>D: Booking Confirmed, ticket, audit, outbox
            B-->>G: Acknowledge event
            K->>D: Read outbox event
            K-->>P: Ticket by approved channel
        end
    end
```

**What to notice**

- The quote is created before seats are held, and it is opaque to the client.
- Holds are acquired with conditional writes. A conflict is a normal outcome, not an error condition to hide.
- Payment success arrives asynchronously and is stored once.
- Confirmation is a separate use case. The webhook does not issue a ticket; it triggers validation.
- A guard failure produces no ticket and starts the refund/reconciliation path.
- The worker reads the outbox after commit. Notification is not inside the booking transaction.

---

## 4. Segment-Based Seat Reservation

```mermaid
flowchart TD
    A["Request: trip, seat, origin, destination"] --> B{"Origin before destination<br/>on the same route?"}
    B -->|No| X["Reject SEGMENT_INVALID"]
    B -->|Yes| C["Build half-open interval<br/>originIndex to destinationIndex"]
    C --> D["Load seat-inventory aggregate<br/>for trip and seat"]
    D --> E{"Aggregate exists?"}
    E -->|No| F["Fail closed<br/>INVENTORY_UNAVAILABLE"]
    E -->|Yes| G["Conditional atomic update"]
    G --> H{"Any active interval<br/>overlaps the request?"}
    H -->|Yes| I["Zero documents matched<br/>SEAT_CONFLICT"]
    H -->|No| J["Append held interval<br/>owner and expiry"]
    J --> K{"Multi-seat booking?"}
    K -->|No| M["Commit single hold"]
    K -->|Yes| L["Transaction across all seats"]
    L -->|Any conflict| N["Abort transaction<br/>no seats held"]
    L -->|All held| O["Commit all holds"]
    M --> P["Booking state HoldCreated"]
    O --> P

    subgraph EXAMPLE["Boundary examples on stops 0 to 4"]
        E1["[0,1) Mirpur-12 to Mawa"]
        E2["[1,4) Mawa to Vagga"]
        E3["[0,2) Mirpur-12 to Nowdoba"]
        E4["[1,3) Mawa to Pachchar"]
        E1 -.->|adjacent, allowed| E2
        E3 -.->|overlap, rejected| E4
    end
```

**What to notice**

- The interval is half-open. A passenger alighting at Mawa frees the seat for a passenger boarding at Mawa.
- Adjacent intervals share only a boundary stop, so they do not conflict.
- Nested and full-route intervals overlap, so they conflict.
- The conditional update is the decision point. The preceding read only prepares the request.
- Multi-seat operations are all-or-nothing.
- A missing aggregate is a fail-closed condition, not a reason to create inventory optimistically.

---

## 5. Authentication and Authorization

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant BA as Better Auth
    participant MW as Route middleware
    participant UC as Application use case
    participant AZ as RBAC policy
    participant DB as MongoDB

    U->>BA: Sign in
    BA->>DB: Verify credential
    DB-->>BA: Identity
    BA-->>U: Secure session cookie

    U->>MW: Request counter or admin page
    MW->>BA: Validate session
    BA-->>MW: Session valid
    MW->>UC: Forward request with session

    UC->>DB: Load staff profile, roles, counter, shift
    DB-->>UC: Trusted server-side context
    UC->>AZ: Authorize action on resource

    alt Permitted
        AZ-->>UC: Allow
        UC->>DB: Apply change and audit event
        UC-->>U: Success
    else Denied
        AZ-->>UC: Deny
        UC->>DB: Record denied sensitive attempt
        UC-->>U: 403 FORBIDDEN, no state change
    end

    Note over MW,UC: Middleware gates the route. The use case is the authoritative check.
```

**What to notice**

- Better Auth establishes identity and session validity.
- Middleware provides a coarse gate, not the final decision.
- Staff profile, role, counter assignment, and shift are loaded server-side.
- Authorization considers the action, the resource scope, and any limits.
- A denied sensitive attempt is recorded, and no state changes.

---

## 6. Counter Booking Workflow

```mermaid
flowchart TD
    S(["Agent signs in"]) --> BIND["Server binds agent to assigned counter"]
    BIND --> SHIFT{"Active shift?"}
    SHIFT -->|No| OPEN["Open shift and declare opening cash"]
    SHIFT -->|Yes| SEARCH["Search segment and view live availability"]
    OPEN --> SEARCH

    SEARCH --> HOLD["Hold seats through shared inventory"]
    HOLD -->|Conflict| SEARCH
    HOLD -->|Held| DETAILS["Capture passenger details"]
    DETAILS --> PAY["Record approved payment method and amount"]
    PAY --> CONFIRM["Atomic confirm:<br/>ownership, expiry, trip, overlap"]

    CONFIRM -->|Fails| EXC["No ticket issued<br/>cash exception and refund path"]
    CONFIRM -->|Succeeds| PRINT["Issue and print ticket"]
    PRINT --> MORE{"More sales?"}
    MORE -->|Yes| SEARCH
    MORE -->|No| CLOSE["Close shift:<br/>summary and cash declaration"]
    CLOSE --> VERIFY["Supervisor verifies variance"]

    SEARCH -.->|Inventory unreachable| READONLY["Read-only mode<br/>all mutations blocked"]
    READONLY -.->|Restored| RECON["Reconcile unresolved cases<br/>then resume selling"]
```

**What to notice**

- The counter cannot sell without a server-derived counter assignment and an active shift.
- The counter uses the same inventory and confirmation path as online. There is no counter-only pool.
- A failed confirmation does not produce a ticket; cash already collected becomes an exception.
- Printing happens only after confirmation.
- During an outage, the counter is read-only and no offline ticket is issued.
- Shift close derives totals from recorded transactions, not editable fields.

---

## 7. Booking State Lifecycle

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

**What to notice**

- `PaymentReceived` is not `Confirmed`. Confirmation is a separate, guarded transition.
- `ConfirmationFailed` always leads to refund handling, because payment may already have succeeded.
- `HoldExpired` can be reached from payment pending; a late payment does not revive the hold.
- Terminal states are explicit.

---

## 8. Deployment Topology

```mermaid
flowchart TB
    subgraph INTERNET["Internet"]
        USERS["Passengers and counter staff"]
    end

    subgraph EDGE["Edge"]
        DNS["DNS + TLS"]
        CDN["CDN / WAF"]
    end

    subgraph PLATFORM["Container platform"]
        WEB["Web container<br/>Next.js standalone"]
        WK["Worker container<br/>leased jobs"]
    end

    subgraph MANAGED["Managed services"]
        DB[("MongoDB replica set<br/>private network")]
        PAY["Payment provider"]
        MSG["Notification providers"]
        OBS["Logs / metrics / traces"]
        SEC["Secret manager"]
    end

    USERS --> DNS
    DNS --> CDN
    CDN --> WEB
    WEB --> DB
    WK --> DB
    WEB --> PAY
    PAY --> WEB
    WK --> MSG
    WEB --> OBS
    WK --> OBS
    WEB --> SEC
    WK --> SEC
```

**What to notice**

- Web and worker are separate processes from one repository.
- The database is private and transaction-capable.
- Secrets are injected, not baked into images.
- Observability is separate from the audit log.
- The worker handles provider calls that should not block a request.

---

## 9. Failure and Compensation Paths

```mermaid
flowchart LR
    A["Booking attempt"] --> B["Holds acquired"]
    B --> C["Payment initiated"]
    C --> D{"Payment outcome"}
    D -->|Failed or abandoned| E["Hold expires naturally"]
    D -->|Succeeded| F{"Confirmation guard"}
    F -->|Passes| G["Confirmed and ticket issued"]
    F -->|Fails| H["No ticket<br/>refund pending"]
    G --> I{"Notification outcome"}
    I -->|Delivered| J["Passenger informed"]
    I -->|Failed| K["Retry outbox<br/>on-screen and PNR retrieval remain"]
    H --> L["Finance reconciliation<br/>refund or credit"]
    E --> M["Seat released for future holds"]
    K --> J
```

**What to notice**

- A failed payment does not require a refund; the hold simply expires.
- A successful payment with a failed guard always produces a refund obligation.
- Notification failure never invalidates a ticket.
- Every path ends in a state that operations can see.

---

## 10. Diagram-to-Requirement Map

| Diagram | Primary requirements and stories |
|---|---|
| High-level architecture | FR-051 to FR-053; NFR-01 to NFR-03; US-046, US-050 to US-052 |
| Frontend/backend interaction | FR-013 to FR-023; US-001 to US-014, US-046 |
| Booking and payment sequence | FR-018 to FR-031, FR-045 to FR-047; US-005 to US-011, US-052 |
| Segment seat reservation | FR-016 to FR-023; AC-04 to AC-10; US-050 to US-052 |
| Authentication and authorization | FR-050 to FR-052; AC-23; US-015, US-046, US-058 |
| Counter booking workflow | FR-032 to FR-039; AC-13 to AC-18; US-015 to US-027 |
| Booking state lifecycle | FR-020, FR-022, FR-045 to FR-048; US-008 to US-010 |
| Deployment topology | NFR-03, NFR-08, NFR-12, NFR-13; US-026, US-056 |
| Failure and compensation | FR-031, FR-047; AC-08 to AC-10, AC-25 |
