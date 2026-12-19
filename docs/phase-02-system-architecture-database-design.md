# Shadhin Bus Ticket — Phase 02 System Architecture and Database Design

## System Workflow and Flowcharts

| Field | Value |
|---|---|
| Project | Shadhin Bus Ticket |
| Document | Phase 02 — System Architecture and Database Design |
| Status | Updated — comprehensive System Workflow and Flowcharts section added |
| Date | 19 December 2026 |
| Business basis | `docs/phase-01-project-requirements.md` (PRD v1.0, finalized) |
| Scope of this update | Workflow documentation only. No application code, schema migration, or implementation is defined or changed by this update. |

> **Inspection note:** when this update was prepared, `docs/phase-02-system-architecture-database-design.md` was not present in the working tree or in repository `HEAD` (only `docs/phase-01-project-requirements.md` existed under `docs/`). The file was therefore created to hold this update, restating the preserved Phase 01 / Phase 02 architecture baseline in Section 1 and adding the new workflow section in Section 2. No prior document content existed in the repository to edit in place or to overwrite. If a fuller Phase 02 draft exists outside this repository, merge Section 2 into it — the flowcharts are written against the preserved baseline in Section 1.

### Diagram conventions

- All diagrams use Mermaid `flowchart TD` or `flowchart LR`, renderable in GitHub Markdown.
- Rectangles are process steps, diamonds are decisions/validation gates, and edge labels (`Yes`, `No`, role names) mark branches.
- Terminology is consistent across diagrams: **Passenger**, **Counter Staff**, **Admin**, **Super Admin**, **seat lock**, **seat allocation**, **pickup stop**, **drop-off stop**, **pending booking**, **confirmed booking**.
- A **seat lock** is a temporary hold on one seat for one trip and one journey segment while payment is pending. A **seat allocation** is the persisted confirmed reservation interval for that seat after successful payment verification (online) or recorded cash payment and confirmation (counter). Locks and allocations are treated separately, but both block overlapping use of the same seat (Section 2.4).
- Nodes or notes marked **Pending Confirmation** identify decisions that Phase 01/02 have not made. The diagrams never encode values for them.

---

## 1. Preserved Architecture Baseline

The flowcharts in Section 2 implement exactly the following preserved decisions. Nothing in Section 2 changes them.

### 1.1 Preserved decisions

| Area | Preserved decision |
|---|---|
| Routes | Direction A: Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga). Direction B: Vagga (Bhanga) → Pachchar → Nowdoba → Mawa → Mirpur-12. Stops are ordered per direction; a valid journey starts at an earlier stop and ends at a later stop on the same direction. |
| Daily trips | The four initial daily trips (Morning and Afternoon in each direction) are the initial trip records. Trips are dated records in the database — schedules are dynamic data managed by Admin (Section 2.6), and the count "two per direction" is **not** hard-coded into system logic. Exact departure times: **Pending Confirmation**. |
| Bus and layout | Standard concept is one 45-seat bus layout per trip, configured as versioned master data matched to the physical bus. Final physical seat arrangement and seat labels: **Pending Confirmation**. |
| Channels | Online passenger booking and counter booking are both supported, sharing one pooled live inventory with no channel quotas. |
| Multi-seat booking | One booking may contain one or multiple seats. Each seat in a booking carries its own pickup stop and drop-off stop, and its own segment interval. |
| Segment booking | Journeys are half-open intervals `[startSequence, endSequence)` over the direction's stop indexes. Non-overlapping journeys may reuse the same seat; overlapping journeys may not (Section 2.4). |
| Roles | Role-based access control for Passenger, Counter Staff, Admin, and Super Admin (Section 2.5). Other Phase 01 back-office roles (Counter Supervisor, Operations Manager, Finance Officer, Customer Support) are preserved; their mapping into the Phase 02 Admin area is **Pending Confirmation** where not shown. |
| Authentication | Better Auth manages authentication functionality (registration, login, credentials, sessions). The application must not create a duplicate password or session management system. Authorisation (roles/permissions) is application-level RBAC, checked server-side on every protected request. |
| Database | MongoDB. Multi-seat booking, confirmation, and rollback behaviour require MongoDB transactions (Section 2.4). |
| Seat inventory mechanism | `seatInventories` is documented as a **proposed mechanism requiring technical review before implementation** — document shape, indexes, and transaction strategy are not finalized by this document. |

### 1.2 Cross-cutting invariants every flowchart must satisfy

- The backend is authoritative. The frontend never decides seat availability, fares, payment outcomes, counter assignment, or permissions.
- **Never trust payment success information sent only by the frontend.** Online payment results are verified on the backend directly with the payment provider before any confirmation.
- **No booking is confirmed before successful payment verification** (online), or before the counter cash payment is recorded and confirmation validates atomically (counter).
- Booking, payment, and seat allocation states must remain consistent: a confirmed booking has a verified/recorded payment and persisted allocations for **all** of its seats; a failed or rolled-back attempt has none of them partially applied.
- Payment and booking operations are idempotent: duplicate requests, retries, and duplicate provider callbacks return the existing result instead of creating duplicate bookings, payments, or allocations.
- If any seat in a multi-seat booking fails validation, availability, locking, or transaction commit, the **entire** request rolls back. Partial multi-seat bookings are never persisted.
- Fail closed: if inventory, assignment, or payment state cannot be verified, refuse the sale rather than risk an incorrect confirmation.
- Sensitive actions (status changes, overrides, record corrections) are audit-logged. Original financial records are never deleted or overwritten; corrections are new audited records.

### 1.3 Database collections referenced by the flowcharts

The initial Phase 01 collection catalogue (`docs/phase-01-project-requirements.md`, Section 11) is preserved. Phase 02 naming note: the proposed inventory mechanism is referred to as **`seatInventories`** in this document's flowcharts. Its exact document shape, index strategy, and transaction boundaries are a proposed mechanism requiring technical review before implementation (**Pending Confirmation**), so no schema detail is asserted here. Other collections named in the diagrams (`bookings`, `payments`, `payment_events`, `trips`, `routes`, `stops`, `buses`, `seat_layouts`, `counters`, `counter_assignments`, `shifts`, `audit_events`, plus Better Auth's own identity/session collections) retain their Phase 01 responsibilities.

---

## 2. System Workflow and Flowcharts

This section contains six flowcharts: the complete website flow, online booking and payment, counter booking, segment-based seat availability and conflicts, authentication and authorisation, and Admin management. Each diagram is preceded by a short explanation and followed by its success, failure, and rollback paths.

### 2.1 Complete Website System Flowchart

**Explanation.** A visitor enters through Better Auth registration/login, the backend validates the session and identifies the role, and each role then follows its own workflow: Passengers book online, Counter Staff sell at their assigned counter, and Admin/Super Admin manage the system. Passenger and Counter Staff paths converge only at ticket generation, after backend fare, availability, payment, and confirmation checks that are detailed in Sections 2.2–2.4.

```mermaid
flowchart TD
    Start["Website visitor opens the Shadhin Bus Ticket website"]
    Start --> AuthEntry["Register or login through Better Auth"]
    AuthEntry --> SessionValid{"Session valid?"}
    SessionValid -->|No| AuthRetry["Authentication failed - return to login"]
    AuthRetry --> AuthEntry
    SessionValid -->|Yes| RoleId["Backend loads application profile and RBAC role"]
    RoleId --> RoleType{"Identified role?"}

    subgraph PASSENGER["Passenger workflow"]
        PSearch["Trip search - select route, stops and travel date"]
        PTrip["Select an available trip serving the segment"]
        PAvail["Check seat availability for the selected segment on the 45-seat layout"]
        PPick["Select pickup and drop-off stop for each seat"]
        PFare["Backend calculates the segment fare"]
        PBooking["Backend creates pending booking and temporary seat locks"]
        PPay["Online payment through payment provider"]
        PVerify["Backend verifies payment result with the provider"]
        PConfirm["Backend confirms booking and persists seat allocations"]
        PTicket["Generate ticket"]
        PHistory["Booking history shows confirmed booking and ticket"]
        PSearch --> PTrip --> PAvail --> PPick --> PFare --> PBooking --> PPay --> PVerify --> PConfirm --> PTicket --> PHistory
    end

    subgraph COUNTER["Counter Staff workflow"]
        CArea["Counter Staff area"]
        CAssign{"Assigned counter found?"}
        CRejectAssign["Reject sale - no assigned counter"]
        CSearch["Search trip by route, stops and travel date"]
        CSeat["Select trip and seats - segment availability checked by backend"]
        CDrop["Select pickup and drop-off stop for each seat"]
        CPickup{"Pickup equals assigned counter<br/>for every seat?"}
        CRejectPickup["Reject booking creation<br/>No booking lock or payment record created"]
        CValidate{"Backend validates route fare<br/>and seat availability"}
        CConflict["Reject with conflict message<br/>No partial booking created"]
        CCash["Confirm cash received and record cash payment"]
        CConfirm["Backend confirms booking and persists seat allocations atomically"]
        CTicket["Generate ticket"]
        CCash --> CConfirm --> CTicket
        CArea --> CAssign
        CAssign -->|No| CRejectAssign
        CAssign -->|Yes| CSearch --> CSeat --> CDrop --> CPickup
        CPickup -->|No| CRejectPickup
        CPickup -->|Yes| CValidate
        CValidate -->|No| CConflict
        CValidate -->|Yes| CCash
    end

    subgraph ADMIN["Admin and Super Admin workflow"]
        AArea["Admin management area - RBAC checked per request"]
        ATasks["Manage buses seat layout routes trips counters<br/>Counter Staff accounts and assignments<br/>Booking and payment records and statuses"]
        AArea --> ATasks
    end

    RoleType -->|Passenger| PSearch
    RoleType -->|Counter Staff| CArea
    RoleType -->|Admin or Super Admin| AArea

    PHistory --> EndTicket["Booking confirmed and ticket issued"]
    CTicket --> EndTicket
    ATasks --> EndAdmin["Management change saved and audited"]
```

**Success paths.** Passenger: verified online payment → confirmed booking with persisted allocations → ticket → booking history. Counter Staff: assigned-counter and pickup checks pass → cash payment recorded → atomic confirmation → ticket. Admin/Super Admin: authorised management change saved and audited.

**Failure paths.** Invalid session returns the visitor to login. A Counter Staff member with no assigned counter cannot sell, and a pickup stop that does not equal the assigned counter rejects booking creation before any booking, lock, or payment record exists. Admin requests outside the identified role are rejected by RBAC (Section 2.5). Online payment failure, counter validation failure, and multi-seat rollback are detailed in Sections 2.2–2.4.

**Notes.** Whether visitors may browse or book as guests without an account is **Pending Confirmation** (Phase 01 left guest checkout open); this high-level flow follows the registration/login path and does not approve guest booking. Trip search in both sales channels lists dynamically scheduled trips — the four initial daily trips are initial records, not hard-coded logic (Section 1.1).

### 2.2 Online Booking and Payment Flowchart

**Explanation.** The passenger path separates three things that must never be conflated: the temporary **seat locks** created before payment, the **pending booking**, and the **confirmed seat allocations** persisted only after the backend — never the frontend — has verified the payment with the provider. Every failure branch ends with no allocation and no ticket.

```mermaid
flowchart TD
    Start["Passenger starts an online booking"]
    Start --> Session{"Valid passenger session?<br/>Register or login through Better Auth"}
    Session -->|No| Login["Register or login - Better Auth"]
    Login --> Session
    Session -->|Yes| Search["Select route direction stops and travel date"]
    Search --> TripSel["Select an available trip serving the selected segment"]
    TripSel --> SeatSel["Select one or multiple seats on the 45-seat layout"]
    SeatSel --> PDSelect["Select pickup and drop-off stop for each seat"]
    PDSelect --> SegValid{"Backend validates every segment<br/>Same direction - pickup sequence before drop-off sequence"}
    SegValid -->|No| SegFix["Reject invalid segment<br/>No booking or seat lock created - correct the selection"]
    SegFix --> PDSelect
    SegValid -->|Yes| FareCalc["Backend calculates fare for each seat segment<br/>Fare amounts and method - Pending Confirmation"]
    FareCalc --> Avail{"Backend checks segment availability<br/>Confirmed allocations and active seat locks - see Section 2.4"}
    Avail -->|Conflict| Conflict["Seat unavailable for the requested segment<br/>Show conflict and alternatives - no lock or booking created"]
    Conflict --> SeatSel
    Avail -->|Available| LockTx["MongoDB transaction<br/>Create temporary seat lock for every seat<br/>and create the pending booking"]
    LockTx --> LockOk{"All locks and pending booking<br/>created atomically?"}
    LockOk -->|No| LockRollback["Rollback all locks from this request<br/>No partial booking"]
    LockRollback --> EndFail1["Booking not created"]
    LockOk -->|Yes| PayInit["Initiate payment with the payment provider<br/>Idempotency key recorded for this booking payment"]
    PayInit --> Provider["Payment provider processes the payment"]
    Provider --> Idem{"New provider event?<br/>Not a duplicate callback or retry"}
    Idem -->|No - duplicate| Existing["Return the existing payment and booking outcome<br/>No duplicate booking or payment posting"]
    Existing --> EndExisting["End - existing result shown to passenger"]
    Idem -->|Yes - new| PayOutcome{"Provider outcome received<br/>Frontend success message alone is never trusted"}
    PayOutcome -->|Failed or cancelled| PayFail["Record failed or cancelled payment<br/>Release or expire seat locks per Pending Confirmation policy<br/>No seat allocation and no ticket"]
    PayFail --> EndFail2["Booking not confirmed"]
    PayOutcome -->|Success claimed| Verify["Backend verifies the result directly with the payment provider<br/>Checks booking identity amount and provider reference"]
    Verify --> Verified{"Backend verification successful<br/>and amount matches the booking quote?"}
    Verified -->|No| VerifyFail["Do not confirm the booking<br/>Record unverified or mismatched payment for reconciliation<br/>Locks are released or expire per Pending Confirmation policy"]
    VerifyFail --> EndFail3["Booking not confirmed - reconciliation required"]
    Verified -->|Yes| LockValid{"Seat locks still valid and owned<br/>by this pending booking?"}
    LockValid -->|No - expired or delayed| Expired["Do not confirm on an expired lock<br/>Never displace a newer confirmed allocation<br/>Reconcile the verified payment - Pending Confirmation"]
    Expired --> EndFail4["Booking not confirmed - payment reconciliation required"]
    LockValid -->|Yes| ConfirmTx["MongoDB transaction<br/>Confirm booking and persist seat allocations for all seats<br/>Locks are consumed atomically with the allocations"]
    ConfirmTx --> CommitOk{"Transaction committed<br/>for all seats?"}
    CommitOk -->|No| ConfirmRollback["Rollback the entire multi-seat transaction<br/>No partial allocation - booking not confirmed"]
    ConfirmRollback --> EndFail5["Booking not confirmed"]
    CommitOk -->|Yes| Ticket["Generate ticket for the confirmed booking"]
    Ticket --> History["Show booking and ticket in booking history"]
    History --> EndSuccess["Online booking complete"]
```

**Success path.** Valid segments → backend fare → availability passes → locks plus pending booking created atomically → provider payment → **backend verifies directly with the provider** (amount and reference matched, event processed once via idempotency) → locks still valid → one MongoDB transaction confirms the booking and persists allocations for every seat → ticket generated. Booking, payment, and allocation states are consistent at commit.

**Failure and rollback paths.**

- Invalid segment, unavailable seat, or lock-creation failure: rejected or rolled back **before** any booking exists; no partial multi-seat state is persisted.
- Payment failed or cancelled at the provider, or the passenger abandons payment: the pending booking is handled and its seat locks are released or expire under a policy that is **Pending Confirmation** (including lock duration). No allocation is persisted and no ticket is generated — a failed payment can never accidentally confirm a booking.
- Frontend claims success but backend verification fails, the amount mismatches, or the event cannot be verified: the booking is **not** confirmed; the payment is recorded for reconciliation under the **Pending Confirmation** policy.
- Payment arrives after the seat lock expired (payment delay): confirmation on an expired lock is refused, and a newer confirmed allocation is never displaced. The verified payment goes to reconciliation/refund handling (**Pending Confirmation**).
- Duplicate callback, redirect, or retry: the idempotency check returns the existing outcome; no duplicate booking, payment posting, allocation, or ticket is created.

**Pending Confirmation in this flow:** payment provider selection, fare amounts/method, seat-lock duration and expiry/grace policy, and the exact failed/expired-payment handling (release timing, refund/reconciliation rules, cancellation and refund policies).

### 2.3 Counter Booking Flowchart

**Explanation.** The counter path differs from the online path in three enforced ways: the staff member must be authenticated with the Counter Staff role, an active **assigned counter** must exist, and **every seat's pickup stop must equal the assigned counter** — otherwise booking creation is rejected before any booking, lock, or payment record exists. Cash payment replaces the online provider verification step, but confirmation is still atomic and backend-controlled.

```mermaid
flowchart TD
    Start["Counter Staff opens counter booking"]
    Start --> Login["Login through Better Auth"]
    Login --> SessionValid{"Session valid?"}
    SessionValid -->|No| RejectAuth["Reject - unauthenticated request"]
    RejectAuth --> EndReject1["End - no sale"]
    SessionValid -->|Yes| RoleCheck{"Role is Counter Staff?"}
    RoleCheck -->|No| RejectRole["Reject - Counter Staff role required for counter sales"]
    RejectRole --> EndReject2["End - no sale"]
    RoleCheck -->|Yes| AssignCheck{"Active assigned counter<br/>found for this staff member?"}
    AssignCheck -->|No| RejectAssign["Reject counter sale - no assigned counter<br/>Staff contacts Admin - no booking created"]
    RejectAssign --> EndReject3["End - no sale"]
    AssignCheck -->|Yes| Reachable{"Shared inventory reachable?"}
    Reachable -->|No| ReadOnly["Read-only mode - stop selling<br/>Existing confirmed tickets remain valid<br/>No offline sale and no handwritten ticket"]
    ReadOnly --> EndReadOnly["End - counter sale not possible"]
    Reachable -->|Yes| SearchTrip["Search trip by route direction stops and travel date"]
    SearchTrip --> TripSeat["Select trip and one or multiple seats"]
    TripSeat --> PickDrop["Select pickup and drop-off stop for each seat"]
    PickDrop --> PickupMatch{"Pickup stop equals the assigned<br/>counter for every seat?"}
    PickupMatch -->|No| RejectPickup["Reject booking creation<br/>Counter pickup must match the assigned counter<br/>No booking lock or payment record created"]
    RejectPickup --> PickDrop
    PickupMatch -->|Yes| SegValid{"Backend validates every segment<br/>Same direction - pickup sequence before drop-off sequence"}
    SegValid -->|No| RejectSegment["Reject invalid segment or fare validation failure<br/>No partial booking created"]
    RejectSegment --> PickDrop
    SegValid -->|Yes| Avail{"Backend checks fare and segment availability<br/>Confirmed allocations and active seat locks - see Section 2.4"}
    Avail -->|Unavailable or conflict| Conflict["Show conflict and alternatives<br/>No partial multi-seat booking created"]
    Conflict --> TripSeat
    Avail -->|Available| CashConfirm["Staff confirms cash payment received<br/>for the backend quoted amount"]
    CashConfirm --> CreateBooking["Backend creates the booking<br/>and records the cash payment<br/>against staff counter shift and booking"]
    CreateBooking --> ConfirmTx["MongoDB transaction with seat locks<br/>Confirm booking and persist seat allocations<br/>for all seats atomically"]
    ConfirmTx --> TxOk{"Transaction committed<br/>for all seats?"}
    TxOk -->|No| Rollback["Rollback booking and allocation transaction<br/>No ticket issued<br/>Record cash exception for review - Pending Confirmation"]
    TxOk -->|Yes| Ticket["Generate and issue ticket"]
    Ticket --> Done["Booking recorded under staff counter and shift context"]
    Done --> EndSuccess["Counter booking complete"]
```

**Success path.** Valid Counter Staff session → active assigned counter → reachable shared inventory → trip and seats → per-seat pickup correctly equals the assigned counter → backend segment, fare, and availability validation → cash payment received and recorded by the backend → atomic confirmation persists allocations for all seats → ticket issued.

**Failure paths.**

- **Invalid counter assignment:** no active assignment rejects the sale outright; nothing is created. An unauthenticated session or a non-Counter-Staff role is likewise rejected before any sales function is reached.
- **Wrong pickup:** any seat whose pickup stop differs from the assigned counter rejects booking creation. No booking, seat lock, or payment record is created for that attempt, and the staff member must correct the selection. **Counter Staff must not be able to create a counter booking with a pickup location different from their assigned counter.**
- **Invalid segment or fare validation:** rejected with no partial booking.
- **Unavailable seats:** the conflict is shown with alternatives; no partial multi-seat booking is created (all-or-nothing, Section 2.4).
- **Outage:** when shared inventory is unreachable the counter is read-only — no new sale, no offline or handwritten ticket; existing confirmed tickets remain valid.
- **Transaction failure after cash is recorded:** the booking/allocation transaction rolls back, no ticket is issued, and the cash amount is recorded as an exception for review. The exact cash-exception and remediation policy is **Pending Confirmation**.

How a counter is associated with its pickup stop/location in master data is **Pending Confirmation**; the flowchart enforces the equality rule regardless of that modelling detail.

### 2.4 Seat Availability and Conflict Flowchart (Segment-Based Booking)

**Explanation.** Availability is judged per trip, per seat, and per requested journey segment. Every requested segment is converted to a half-open interval over the direction's stop indexes, existing confirmed allocations and active seat locks for that seat are looked up, and overlaps are rejected atomically. The whole multi-seat request runs in one MongoDB transaction: if any seat fails, everything from that request rolls back.

Overlap rule (half-open interval `[startSequence, endSequence)`):

```ts
existing.startSequence < requested.endSequence &&
existing.endSequence > requested.startSequence
```

```mermaid
flowchart TD
    Start["Select trip seats and pickup/drop-off stop for each seat"]
    Start --> SegValid{"Each segment valid?<br/>Same direction route<br/>pickup sequence before drop-off sequence"}
    SegValid -->|No| RejectSeg["Reject request<br/>No lock allocation or booking change"]
    RejectSeg --> EndReject["End - request rejected"]
    SegValid -->|Yes| BeginTx["Begin MongoDB transaction<br/>Required for multi-seat booking"]
    BeginTx --> ForEach["For each requested seat<br/>Look up existing confirmed allocations<br/>and active seat locks for this trip and seat"]
    ForEach --> Overlap{"Any existing interval overlaps<br/>the requested interval for this seat?"}
    Overlap -->|Yes| Conflict["Conflict on this seat<br/>This seat cannot be reserved for the requested segment"]
    Conflict --> Rollback["Rollback the entire transaction<br/>Release any locks created by this request<br/>No partial multi-seat booking"]
    Rollback --> EndConflict["End - return conflict and seat alternatives"]
    Overlap -->|No| Reserve["Create the interval reservation<br/>inside the transaction<br/>Seat lock now - allocation on confirmation"]
    Reserve --> TxFail{"Database or transaction<br/>failure?"}
    TxFail -->|Yes| Rollback
    TxFail -->|No| MoreSeats{"More requested seats<br/>to check?"}
    MoreSeats -->|Yes| ForEach
    MoreSeats -->|No| Commit["Commit transaction<br/>for all requested seats"]
    Commit --> Outcome{"Reservation outcome?"}
    Outcome -->|Pending payment| LockPersist["Temporary seat locks persisted<br/>Booking stays pending until payment verification<br/>Section 2.2 or cash confirmation Section 2.3"]
    Outcome -->|Payment verified or cash recorded| AllocPersist["Confirmed seat allocations persisted<br/>Booking confirmed atomically for all seats"]
    LockPersist --> EndLock["End - seats locked not yet allocated"]
    AllocPersist --> EndAlloc["End - seats allocated"]
```

**What the diagram proves.**

- **Non-overlapping journeys can use the same seat.** Because intervals are half-open, a journey ending at a stop and another journey starting at that same stop are adjacent (`[0, 1)` then `[1, 4)` on Direction A indexes) and do not overlap — the same physical seat may be sold again from that stop.
- **Overlapping journeys cannot use the same seat.** Identical, nested, partially overlapping, and full-route-overlapping intervals all satisfy the overlap condition and are rejected for that seat, whether the existing interval is a confirmed allocation or another booking's active seat lock.
- **Multi-seat requests are all-or-nothing.** Lookup, overlap checking, and lock/allocation creation for every seat run in one MongoDB transaction. A conflict or failure on any seat rolls back the entire transaction, including reservations already made for earlier seats in the same request. No partial booking is ever persisted.
- **Locks and allocations are separate states of one rule.** A seat lock blocks overlapping requests while payment is pending; a confirmed allocation blocks them permanently for that segment. Expired locks stop blocking and are released or expire under the **Pending Confirmation** lock policy, and confirmation always re-checks lock validity and overlap (Section 2.2) so a late payment can never displace a confirmed allocation.

**Unique-index limitation (explicit).** A normal unique index alone does **not** prevent arbitrary interval overlap: it can only reject duplicate exact keys (for example, two records with identical trip, seat, start, and end values). Two different intervals that overlap but are not identical would pass such an index. Overlap safety therefore requires the atomic check inside the transaction shown above. The `seatInventories` document shape, indexes, and transaction strategy that implement this behaviour are a proposed mechanism requiring technical review before implementation (**Pending Confirmation**).

### 2.5 Authentication and Authorization Flowchart

**Explanation.** Better Auth owns all authentication-related functionality — registration, login, credential handling, and sessions. The application does not build a duplicate password or session system. After Better Auth establishes a valid session, the backend loads the application profile and role (RBAC) and authorises each protected request server-side; authentication alone never grants access to a wrong area.

```mermaid
flowchart TD
    Start["Visitor - passenger Counter Staff Admin or Super Admin"]
    Start --> BetterAuth["Better Auth handles registration login<br/>credentials and session creation<br/>No duplicate password or session system in the application"]
    BetterAuth --> Session["Authenticated session established"]
    Session --> Request["Request a protected passenger counter or admin resource"]
    Request --> SessValid{"Backend validates the session<br/>Valid and not expired?"}
    SessValid -->|No| RejectUnauth["Reject request - unauthenticated<br/>Return to login - access denied and auditable"]
    RejectUnauth --> EndReject["End - no access granted"]
    SessValid -->|Yes| LoadRole["Backend loads application profile<br/>Passenger profile or staff profile roles and assignments"]
    LoadRole --> ProfileFound{"Application profile and role found?"}
    ProfileFound -->|No| RejectNoRole["Reject request - no role authorized<br/>Access denied and auditable"]
    RejectNoRole --> EndReject
    ProfileFound -->|Yes| RoleType{"Identified role?"}
    RoleType -->|Passenger| PassengerArea["Passenger area<br/>Search booking payment and booking history"]
    RoleType -->|Counter Staff| CounterArea["Counter Staff area<br/>Counter assignment checked before selling - Section 2.3"]
    RoleType -->|Admin| AdminArea["Admin area<br/>Management functions per RBAC"]
    RoleType -->|Super Admin| SuperAdminArea["Super Admin area<br/>Exact Admin versus Super Admin boundary - Pending Confirmation"]
    PassengerArea --> Authorized{"Role authorized<br/>for this specific request?"}
    CounterArea --> Authorized
    AdminArea --> Authorized
    SuperAdminArea --> Authorized
    Authorized -->|No| RejectForbidden["Reject request - unauthorized for this area or action<br/>HTTP 403 style denial - access denied and auditable"]
    RejectForbidden --> EndReject
    Authorized -->|Yes| Granted["Access granted for this request<br/>Authorization rechecked on every protected request"]
    Granted --> EndGranted["End - authorized request proceeds"]
```

**Success path.** Better Auth registration/login → valid session → backend session validation → application profile and RBAC role loaded → role-appropriate area (Passenger, Counter Staff, Admin, or Super Admin) → per-request authorisation passes → access granted.

**Failure paths.** An invalid or expired session is rejected as unauthenticated and returned to login. A valid identity with no application profile/role, or a role requesting an area or action it is not authorised for, is rejected as unauthorised. Denials for protected resources are auditable. Privileged accounts (Counter Staff, Admin, Super Admin) are provisioned through Admin management (Section 2.6), not by self-registration; passengers register themselves through Better Auth.

**Pending Confirmation:** the exact permission boundary between Admin and Super Admin, whether stronger authentication (for example MFA) is required for privileged roles, and the guest-browsing/guest-checkout policy noted in Section 2.1.

### 2.6 Admin Management Flowchart

**Explanation.** Admin (and, for functions reserved to it, Super Admin) manages all master data and records through the same backend validation and audit path. Trips are ordinary dated records: Admin creates, edits, publishes, or cancels them dynamically, and the four initial daily trips exist as initial records — no trip count is hard-coded in the architecture.

```mermaid
flowchart TD
    Start["Admin or Super Admin signs in"]
    Start --> Auth["Better Auth login and session validation"]
    Auth --> RoleGate{"Admin or Super Admin role<br/>authorized for this function?"}
    RoleGate -->|No| Reject["Reject unauthorized admin request<br/>Access denied and auditable"]
    Reject --> EndReject["End - no change made"]
    RoleGate -->|Yes| Dashboard["Admin management area"]

    subgraph BUSES["Buses and standard seat layout"]
        BusManage["Create edit or deactivate a bus<br/>Standard capacity concept - 45 seats"]
        LayoutManage["Maintain the standard 45-seat seat layout<br/>Physical arrangement - Pending Confirmation"]
        BusManage --> LayoutManage
    end

    subgraph ROUTES["Routes and ordered stops"]
        RouteManage["Create or edit a direction route<br/>with its ordered stop sequence"]
        RouteValid{"Stop sequence valid?<br/>Ordered unique stops per direction"}
        RouteManage --> RouteValid
    end

    subgraph TRIPS["Trips and departure schedules - dynamic records"]
        TripManage["Create edit publish or cancel a dated trip<br/>Route direction bus and layout departure and status<br/>Initial four daily trips are initial records<br/>No hard-coded trips-per-direction logic"]
        TripValid{"Trip data valid?<br/>Route bus layout and departure present"}
        TripManage --> TripValid
    end

    subgraph COUNTERS["Counters"]
        CounterManage["Create edit or deactivate a counter<br/>Link counter to its pickup stop<br/>Modelling detail - Pending Confirmation"]
    end

    subgraph STAFF["Counter Staff accounts and assignments"]
        StaffManage["Create or edit Counter Staff account<br/>Assign Counter Staff role through Better Auth identity<br/>and application profile"]
        AssignManage["Assign or remove staff counter assignment<br/>Active assignment required before counter selling"]
        StaffManage --> AssignManage
    end

    subgraph RECORDS["Booking and payment records and statuses"]
        RecordView["Search and view booking records<br/>and payment records including counter cash payments"]
        StatusManage["Update trip status and permitted booking<br/>status transitions only<br/>Confirmation cannot be forced without<br/>successful payment verification"]
        RecordView --> StatusManage
    end

    Dashboard --> BusManage
    Dashboard --> RouteManage
    Dashboard --> TripManage
    Dashboard --> CounterManage
    Dashboard --> StaffManage
    Dashboard --> RecordView

    RouteValid -->|No| RejectChange["Reject change - validation failed<br/>No partial update saved"]
    RouteValid -->|Yes| Validated
    TripValid -->|No| RejectChange
    TripValid -->|Yes| Validated
    LayoutManage --> Validated{"Backend validation passed<br/>for this change?"}
    CounterManage --> Validated
    AssignManage --> Validated
    StatusManage --> Validated
    Validated -->|No| RejectChange
    RejectChange --> Dashboard
    Validated -->|Yes| Persist["Persist the change in MongoDB atomically<br/>where multiple records are involved"]
    Persist --> Audit["Write audit event<br/>Actor role action timestamp and references"]
    Audit --> Dashboard
    Dashboard --> EndAdmin["End - management updated"]
```

**Success path.** Authorised Admin/Super Admin session → management function (buses/layout, routes/stops, dynamic trips, counters, staff accounts/assignments, records/statuses) → backend validation → atomic persistence in MongoDB → audit event → back to the management area.

**Failure paths.**

- Wrong role or insufficient privilege for a function: rejected before any change, and the denial is auditable.
- Invalid route stop sequences, invalid trip data, or invalid layout/counter/assignment data: rejected with no partial update saved.
- Booking status cannot be forced to "confirmed" by an admin action without the successful payment verification (online) or recorded cash payment and atomic confirmation (counter) defined in Sections 2.2–2.3; record corrections follow the audited, new-record principle from Phase 01.

**Pending Confirmation:** exact departure times for trips (initial Morning/Afternoon records included), final physical arrangement of the standard 45-seat layout, the counter-to-pickup-stop modelling detail, the Admin versus Super Admin permission boundary, and the detailed trip/booking status transition tables.

---

## 3. Cross-Workflow Consistency Rules

These rules are the contract that binds the six diagrams together:

1. **Backend verification of online payments.** The browser's success message, redirect, or callback claim is never sufficient. The backend verifies the outcome directly with the payment provider, matching booking, amount, and provider reference, and records each provider event once (idempotency). Confirmation is impossible before that verification succeeds (Section 2.2).
2. **All-or-nothing multi-seat transactions.** Seat locks, pending booking creation, confirmation, and allocation persistence for a multi-seat booking run in MongoDB transactions. Any failure rolls back the entire request; there is no partial booking state (Sections 2.2–2.4).
3. **Locks are not allocations.** Seat locks are temporary, expire/release under the Pending Confirmation lock policy, and must still be valid at confirmation time. Confirmed allocations are the persisted intervals that other bookings check against. Neither state may be silently converted or displaced.
4. **Counter cash is a backend-recorded payment.** A counter booking is confirmed only after the backend records the cash payment and the atomic confirmation commits; a rollback after cash recording produces a cash exception and no ticket (Section 2.3).
5. **Assignment and pickup equality.** Counter selling requires an active assigned counter, and every seat's pickup must equal that assigned counter. This is a backend check, not a UI convenience (Section 2.3).
6. **Authentication ≠ authorisation.** Better Auth proves identity and session; application RBAC decides access per request for Passenger, Counter Staff, Admin, and Super Admin areas (Section 2.5).
7. **Dynamic schedules, initial records.** Trips, routes, buses, layouts, and counters are managed data records. The four initial daily trips are initial trip records; the architecture contains no hard-coded trips-per-direction logic (Sections 2.1, 2.6).
8. **Fail closed and auditable.** Unverifiable inventory, assignment, session, role, or payment states refuse the action. Sensitive changes and denials write audit events.

---

## 4. Unresolved Architecture Decisions — Pending Confirmation

The following decisions are explicitly **not** made by this document or its flowcharts. Each must be approved before the related implementation:

| # | Decision | Where it affects the flowcharts |
|---|---|---|
| PC-01 | Exact departure times (and per-stop times) for the initial Morning and Afternoon trips | Trip records in Sections 2.1, 2.2, 2.3, 2.6 — trips carry a departure value that is currently unspecified |
| PC-02 | Fare amounts and fare-maintenance method (per-pair matrix or other approved method), passenger categories, fees, taxes/VAT, currency, rounding | Fare calculation steps in Sections 2.2–2.3 |
| PC-03 | Online payment provider selection and supported counter payment methods | Payment initiation/verification in Section 2.2; cash recording in Section 2.3 |
| PC-04 | Seat-lock duration, expiry handling, payment grace, and hold-extension authority | Lock creation/expiry branches in Sections 2.2 and 2.4 |
| PC-05 | Cancellation and refund policies, including failed/expired-payment handling, cash-exception remediation, and company-caused trip cancellation remedies | Failure branches in Sections 2.2, 2.3, and 2.6 |
| PC-06 | Unconfirmed return-route boarding/drop-off restrictions | Segment validation notes in Sections 2.2–2.4; no such restriction is encoded in the diagrams |
| PC-07 | Final physical arrangement and seat-label scheme of the standard 45-seat layout | Seat maps and layout management in Sections 2.1, 2.2, 2.6 |
| PC-08 | `seatInventories` technical design: document shape, indexes, and transaction strategy (proposed mechanism, technical review required). A unique index alone must not be claimed to prevent interval overlap | Section 2.4 transaction and lookup steps |
| PC-09 | Guest browsing/guest checkout policy (Phase 01 left this open); minimum passenger/contact fields and maximum seats per booking | Session steps in Sections 2.1, 2.2, 2.5 |
| PC-10 | Admin versus Super Admin permission boundary; stronger-authentication (for example MFA) requirements for privileged roles; mapping of other Phase 01 back-office roles into the Admin area | Sections 2.5 and 2.6 role gates |
| PC-11 | Counter-to-pickup-stop modelling detail and counter assignment rules (including any multiple-assignment handling) | Pickup-equality check in Section 2.3; counter management in Section 2.6 |
| PC-12 | Ticket/QR/print formats, notification channels, trip/booking status transition tables, localisation scope, performance/scale targets, backup/DR and retention targets | Ticket generation, status management, and non-functional behaviour across all diagrams |

---

## 5. Final Review

Review performed against the Phase 02 update requirements:

| Check | Result | Evidence |
|---|---|---|
| Every flowchart matches the documented architecture (Section 1) | Pass | All six diagrams use only preserved decisions; route directions, 45-seat concept, pooled inventory, segment intervals, RBAC, Better Auth, and MongoDB transactions match Sections 1.1–1.3 and Phase 01. |
| Online and counter workflows differ where necessary | Pass | Online: provider payment + backend verification before confirmation (Section 2.2). Counter: Counter Staff role + assigned counter + pickup-equality gate + backend-recorded cash before confirmation (Section 2.3). Shared segment/fare/availability/atomicity rules are identical (Section 2.4). |
| Payment failure cannot accidentally confirm a booking | Pass | Section 2.2: failed/cancelled, unverified, amount-mismatched, duplicate, and expired-lock outcomes all terminate without allocation or ticket; confirmation is reachable only through the verified-and-lock-valid branch. Frontend success claims are never trusted. |
| Multi-seat booking remains atomic | Pass | Sections 2.2–2.4: locks, pending booking, cash/confirmation, and allocations are created in MongoDB transactions with full rollback on any seat failure; no partial state is persisted. |
| Seat locks and confirmed seat allocations are treated separately | Pass | Defined in the conventions and enforced in Sections 2.2 and 2.4: locks are temporary pre-payment holds checked again at confirmation; allocations are persisted only at confirmation. |
| Flowcharts introduce no undocumented business rules | Pass | No departure times, fare amounts, payment provider, lock duration, cancellation/refund values, return-route restrictions, or final seat arrangement are stated anywhere; all such items appear only as **Pending Confirmation** (Section 4). The counter pickup-equality rule, per-seat pickup/drop-off, and Super Admin area are applied exactly as specified for this Phase 02 update, with unresolved modelling details flagged rather than invented. |
| Trip schedules remain dynamic; two-per-direction not hard-coded | Pass | Sections 1.1, 2.1, and 2.6: the four daily trips are initial trip records; trips are created/edited/cancelled as dated data records. |
| `seatInventories` status preserved | Pass | Documented throughout as a proposed mechanism requiring technical review before implementation (Sections 1, 2.4, PC-08), with the explicit limitation that a unique index alone does not prevent interval overlap. |

**Scope confirmation:** this update modifies only `docs/phase-02-system-architecture-database-design.md`. No application source code was modified, no packages were installed, and neither implementation nor Phase 03 was started.
