# Bus Ticket Booking System — Flow Diagrams

These diagrams describe the revised **segment-based** business model. The route is:

`Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga)`

Passengers can select any valid forward origin–destination pair. Fare and seat availability are based on that selected segment. Online and counter channels share one inventory.

## 1. Overall system context

```mermaid
flowchart TB
    P[Online Passenger] --> WEB[Passenger Web App]
    A[Counter Agent] --> COUNTER[Counter App]
    M[Manager / Admin] --> ADMIN[Back-office App]

    WEB --> API[Application API / Services]
    COUNTER --> API
    ADMIN --> API

    API --> AUTH[Better Auth + Server-side RBAC]
    API --> TRIP[Route / Stop / Trip Service]
    API --> FARE[Segment Fare Service]
    API --> INV[Shared Segment Inventory Service]
    API --> BOOK[Booking Service]
    API --> PAY[Payment Integration]
    API --> TICKET[Ticket / PNR / QR Service]
    API --> AUDIT[Audit + Reporting]

    INV --> DB[(MongoDB)]
    TRIP --> DB
    FARE --> DB
    BOOK --> DB
    PAY --> DB
    TICKET --> DB
    AUDIT --> DB
```

## 2. Passenger and counter booking flow

```mermaid
flowchart TD
    START([Start]) --> CHANNEL{Sales channel}
    CHANNEL -->|Online| PASS[Passenger searches]
    CHANNEL -->|Counter| AGENT[Agent starts sale in active shift]
    PASS --> SEARCH[Enter date, origin, destination]
    AGENT --> SEARCH
    SEARCH --> VALID{Valid forward stop pair?}
    VALID -->|No| ERROR[Show validation error]
    ERROR --> SEARCH
    VALID -->|Yes| TRIPS[Find trips serving selected segment]
    TRIPS --> PICK[Choose trip and seat]
    PICK --> AVAIL[Check segment-level seat availability]
    AVAIL --> FREE{Seat available for this segment?}
    FREE -->|No| ALT[Refresh map / choose another seat]
    ALT --> PICK
    FREE -->|Yes| HOLD[Create exclusive segment hold]
    HOLD --> HOLDOK{Hold created?}
    HOLDOK -->|No| ALT
    HOLDOK -->|Yes| DETAILS[Capture passenger details]
    DETAILS --> PAYMENT[Collect online payment or counter payment]
    PAYMENT --> PAID{Payment recorded as successful?}
    PAID -->|No| FAIL[Payment failed / retry or release hold]
    PAID -->|Yes| ATOMIC[Atomic confirm: owner + expiry + trip + no overlapping reservation]
    ATOMIC --> CONFIRM{All checks pass?}
    CONFIRM -->|No| REFUND[Do not issue ticket; reconcile / refund]
    CONFIRM -->|Yes| ISSUE[Confirm booking and issue PNR / ticket / QR]
    ISSUE --> END([Booking complete])
```

## 3. Segment overlap and seat availability

```mermaid
flowchart TD
    REQ[Requested trip + seat + origin + destination] --> IDX[Convert stops to ordered indexes]
    IDX --> RANGE[Build requested interval [originIndex, destinationIndex)]
    RANGE --> FIND[Find active holds and confirmed bookings for same trip and seat]
    FIND --> OVERLAP{Does any interval overlap?}
    OVERLAP -->|Yes| BLOCK[Reject hold / show seat unavailable]
    OVERLAP -->|No| RESERVE[Atomically create hold]
    RESERVE --> SUCCESS[Seat held for this journey segment]

    EX1["Example: Mirpur-12 → Mawa"] -. adjacent .-> EX2["Mawa → Vagga"]
    EX3["Mirpur-12 → Nowdoba"] -. overlaps .-> EX4["Mawa → Pachchar"]
```

**Interval rule:** use half-open intervals `[start, end)`. Two journeys overlap when:

`max(startA, startB) < min(endA, endB)`

Thus Mirpur-12 → Mawa and Mawa → Vagga are adjacent and may use the same seat; Mirpur-12 → Nowdoba and Mawa → Pachchar overlap and may not.

## 4. Counter network outage

```mermaid
flowchart TD
    LIVE[Counter is connected to inventory] --> CHECK{Can shared inventory be reached?}
    CHECK -->|Yes| SELL[Normal counter sale workflow]
    CHECK -->|No| READONLY[Switch to read-only mode]
    READONLY --> STOP[Block new holds, sales, confirmations, cancellations and seat changes]
    STOP --> INFORM[Inform customer and follow approved outage procedure]
    INFORM --> LOG[Log outage, counter, agent, time and affected cases]
    LOG --> RESTORE{Connection restored?}
    RESTORE -->|No| READONLY
    RESTORE -->|Yes| RECON[Reconcile unresolved cases; resume live selling]
```

## 5. Booking state lifecycle

```mermaid
stateDiagram-v2
    [*] --> Searching
    Searching --> HoldCreated
    HoldCreated --> PaymentPending
    HoldCreated --> HoldExpired
    PaymentPending --> PaymentFailed
    PaymentPending --> PaymentReceived
    PaymentReceived --> ConfirmationPending
    ConfirmationPending --> Confirmed
    ConfirmationPending --> ConfirmationFailed
    ConfirmationFailed --> RefundPending
    RefundPending --> Refunded
    Confirmed --> Cancelled
    Confirmed --> Completed
    Confirmed --> NoShow
    Cancelled --> RefundPending
    HoldExpired --> [*]
    PaymentFailed --> [*]
    Refunded --> [*]
    Completed --> [*]
    NoShow --> [*]
```

## 6. Open decisions to settle before implementation

- Official spelling/display name for Vagga/Bhanga and route direction.
- Fare matrix strategy for each valid origin–destination pair.
- Hold durations, grace period, and extension authority.
- Payment providers and counter payment methods.
- Cancellation/refund policy and approval limits.
- Guest checkout, required passenger fields, ticket format, notifications.
- Counter outage procedure, cash exceptions, and shift reconciliation.
