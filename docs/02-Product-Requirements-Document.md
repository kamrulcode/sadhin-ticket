# Product Requirements Document
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 02 — Product Requirements Document |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Draft for approval |
| Business baseline | Stage 01 v0.4 (10 December 2026) |
| Scope | One bus company, multiple physical counters, online passenger booking, segment-based seat inventory and fares |
| Route baseline | Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga) |
| Database | MongoDB (confirmed) |
| UI / authentication direction | shadcn/ui, Better Auth, application-level RBAC (confirmed direction) |

### Source hierarchy

1. **`Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx`** — authoritative business baseline. It explicitly supersedes the old through-ticket-only D-01 from v0.3.
2. **`Bus_Ticket_System_Flow_Diagram.md`** — Mermaid flow, overlap, outage, and booking-state diagrams.
3. **`PRODUCT-DISCOVERY.md` v0.3** — historical reference only. Where it conflicts with v0.4, **v0.4 wins**. Its through-ticket-only rule is retired.

### Documentation gap

`Bus_Ticket_System_Flow_Diagram.mmd` was not present in `docs/` when this PRD was prepared. The Mermaid content in `Bus_Ticket_System_Flow_Diagram.md` was used instead. No `.mmd` content was fabricated.

### Requirement labels

| Label | Meaning |
|---|---|
| **[C]** | Confirmed by Stage 01 v0.4, the business brief, or a direct consequence of a confirmed decision. |
| **[P]** | Proposed requirement. Recommended for MVP but **not approved** until explicitly signed off. |
| **[O]** | Open decision. The requirement cannot be finalized until the referenced O-item is resolved. |

> **Status note:** Stage 01 v0.4 records its own status as “approval required.” This PRD treats v0.4 as the working baseline per the Stage 02 instruction. Stage 02 approval does not automatically approve every proposed feature or open policy.

---

## 1. Product Overview and Objectives

### 1.1 Problem statement

The company sells tickets online and through multiple physical counters. A seat can be used by different passengers on different, non-overlapping portions of the same trip. The product must therefore solve a harder problem than simple seat counting:

- one authoritative inventory shared by every channel;
- segment-based availability and fares;
- prevention of overlapping segment sales on the same seat and trip;
- accurate counter cash and shift accountability;
- reliable payment, ticket issuance, cancellation, and reconciliation;
- clear operational control when trips, buses, routes, or connectivity fail.

### 1.2 Product vision

Build one ticketing and operations platform for a single bus company. Online passengers and counter agents use separate interfaces, but both rely on the same trip, segment fare, booking, payment, ticket, and seat-inventory rules.

### 1.3 Objectives and success measures

| ID | Objective | Success measure |
|---|---|---|
| BO-01 | Prevent overlapping seat sales | Zero confirmed bookings for overlapping journey segments on the same seat and trip. |
| BO-02 | Support segment-based travel | Passengers can select any valid forward origin–destination pair; fare follows the selected segment. |
| BO-03 | Unify sales channels | Online and all counters read and reserve from one live inventory. |
| BO-04 | Improve counter accountability | Every sale, refund, void, correction, reprint, and shift is linked to agent, counter, and audit history. |
| BO-05 | Make booking reliable | A ticket is issued only after payment and atomic reservation validation. |
| BO-06 | Give management visibility | Trip occupancy, segment occupancy, sales, refunds, and counter activity can be reviewed. |
| BO-07 | Fail safely | If inventory cannot be verified, the system refuses new sales rather than risk a double sale. |

### 1.4 Scope boundary

**In scope for MVP consideration**

- Segment-based online and counter booking.
- One shared seat inventory across channels.
- Segment fare calculation and fare snapshot at booking.
- Hold → pay → atomic confirm → ticket.
- Counter shifts, payments, ticket issue/reprint, cash exceptions, and read-only outage mode.
- Cancellation/refund workflow subject to an approved policy.
- Route, stop, bus, seat-layout, schedule, and trip management.
- Reports, audit logs, and notifications.
- Role-based access control and counter context binding.

**Out of scope for MVP (proposed)**

- Native mobile apps.
- Offline counter selling.
- Multi-company or franchise marketplace.
- Loyalty, referral, coupon marketplace, and dynamic/AI pricing.
- Parcel/cargo ticketing.
- Agent commission engine.
- Advanced BI/data warehouse and third-party OTA integrations.
- Reschedule/change-booking workflow unless separately approved.
- Conductor boarding validation unless O-12 is approved for MVP.

### 1.5 Key definitions

| Term | Definition |
|---|---|
| Route | An ordered set of stops operated in one direction. |
| Stop | A boarding or alighting point on a route. |
| Segment | The portion of a route between a passenger’s selected origin and destination stops. |
| Trip | A specific bus departure on a travel date. |
| Segment fare | The fare for a selected origin–destination pair. |
| Seat hold | A temporary exclusive reservation of one seat for one trip and one journey segment. |
| Overlap | Two journey intervals share any travel portion between consecutive stops. |
| Shared inventory | One authoritative reservation capability used by online and counter channels. |
| PNR | Unique booking reference used to retrieve and verify a booking. |
| Read-only outage | Counter mode when live inventory cannot be reached; no new sales or inventory mutations. |

---

## 2. Target Users and Personas

The role set is the Stage 01 baseline. Exact authority limits remain open (O-08).

### 2.1 Primary personas

| Persona | Context | Goals | Pain points | Key needs |
|---|---|---|---|---|
| **Online passenger** | Books from a phone or browser before travel. | Find a valid trip, understand the segment fare, choose a seat, pay, receive a ticket. | Unclear availability, double-booking, payment failure, ticket not received. | Fast search, honest seat map, clear fare breakdown, reliable confirmation, retrievable ticket. |
| **Counter agent** | Sells tickets at a physical counter during a shift. | Serve the customer quickly, collect the correct fare, issue a valid ticket, close the shift accurately. | Stale availability, payment/confirmation mismatch, printer failure, cash disputes, outage pressure. | Live segment inventory, clear hold state, payment capture, reprint, exception recording, shift summary. |
| **Counter supervisor** | Oversees one or more counters. | Keep sales correct, approve exceptions, resolve cash variances. | Unauthorized discounts/refunds, unresolved cash exceptions, poor audit visibility. | Approval queues, variance review, reprint/refund visibility, audit history. |
| **Operations manager** | Runs routes, buses, schedules, and trips. | Publish reliable trips, handle disruptions, keep occupancy visible. | Route/stop errors, bus changes after sales, trip cancellations, unclear manifests. | Master-data control, trip status, segment occupancy, disruption workflow, manifest. |

### 2.2 Secondary personas

| Persona | Context | Goals | Key needs |
|---|---|---|---|
| **Finance officer** | Reconciles online settlements and counter cash. | Match money to tickets; resolve refunds, duplicates, and variances. | Payment records, refund status, shift totals, exception reports, exportable data. |
| **Customer support** | Handles passenger issues after booking. | Look up bookings, explain status, assist within policy. | Booking search, ticket status, refund/cancellation visibility, complaint log. |
| **Administrator** | Configures the platform and controls access. | Keep master data, roles, fares, counters, and policies correct. | User/role management, fare maintenance, reason codes, audit access. |

---

## 3. User Roles and Permissions

### 3.1 Role model

| Role | Access area | Primary responsibilities |
|---|---|---|
| Passenger | Passenger web app | Search, select segment and seats, pay, retrieve ticket, request cancellation per policy. |
| Counter Agent | Counter app | Sell for a selected segment, record payment, issue/reprint tickets, manage own shift. |
| Counter Supervisor | Counter / operations | Monitor sales, approve permitted exceptions, review cash variance, reprints, refunds. |
| Operations Manager | Back office | Manage routes, stops, buses, seat layouts, schedules, trips, disruptions, manifests. |
| Finance Officer | Back office | Reconcile settlements and counter collections, review refunds/duplicates/cash exceptions. |
| Customer Support | Back office | Find bookings, record complaints, assist within approved permissions. |
| Administrator | Back office | Manage users, roles, counters, configuration, fare tables, policies, audit access. |

**[P]** The role set is a proposed baseline. Exact authority limits are open (**O-08**).

### 3.2 Permission matrix

| Capability | Passenger | Agent | Supervisor | Ops Manager | Finance | Support | Admin |
|---|---|---|---|---|---|---|---|
| Search trips and view segment availability | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Create online booking | Yes | — | — | — | — | — | — |
| Sell at counter | — | Yes | Yes | — | — | — | — |
| Create/release seat hold | Own booking | Yes | Yes | — | — | — | — |
| Cancel own booking | Per policy | Own sale, per policy | Yes | — | — | Within policy | Yes |
| Request refund | — | Yes | Yes | — | Yes | Yes | Yes |
| Approve refund | — | No | Within limit | — | Verify/approve | Within limit | Yes |
| Apply discount | — | Pre-approved only | Approve exception | — | — | — | Configure |
| Void ticket | — | Before issue only | Within limit | — | — | — | Yes |
| Reprint ticket | Own booking | Yes | Yes | — | — | Yes | Yes |
| Record cash exception | — | Yes | Yes | — | Yes | — | Yes |
| Approve cash correction/reversal | — | No | Within limit | — | Verify | — | Yes |
| Create/edit routes and stops | — | — | — | Yes | — | — | Yes |
| Create/edit buses and seat layouts | — | — | — | Yes | — | — | Yes |
| Create/publish trips | — | — | — | Yes | — | — | Yes |
| Cancel trip / disruption | — | — | — | Yes | — | — | Yes |
| Manage counters and agents | — | — | View own | — | — | — | Yes |
| Open/close own shift | — | Yes | Yes | — | — | — | — |
| Reconcile shift/cash | — | Submit | Verify | — | Yes | — | Yes |
| View reports | — | Own shift | Own counter | Yes | Yes | Limited | Yes |
| Manage users and roles | — | — | — | — | — | — | Yes |
| View audit logs | — | Own actions | Own counter | Limited | Limited | — | Yes |

### 3.3 Access rules

- **FR-051 [C derived]:** Authentication establishes identity only. Every protected operation must enforce server-side role and permission checks.
- **FR-052 [C derived]:** Counter context (counter, shift, agent) must come from trusted server-side assignment/session, not client-supplied values alone.
- **FR-050 [C derived]:** Sensitive actions — refund, discount override, void, correction, reprint, inventory override, trip cancellation — require a reason code and an audit event.
- **[P]** Administrative and financial roles should use stronger authentication than ordinary passenger accounts; the exact requirement is part of O-08/O-15.
- **[O-07]** Passenger account requirement versus guest checkout is unresolved.

---

## 4. Functional Requirements

### 4.1 Master data and configuration

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-001 | Maintain company profile and operating configuration. | [P] | Must | Single company only. |
| FR-002 | Maintain routes and ordered stops. | [P] | Must | Baseline route is confirmed; configurability is proposed. |
| FR-003 | Maintain stop display names, aliases, and official spelling. | [P] | Must | **O-01** Vagga/Bhanga naming. |
| FR-004 | Support direction-specific routes and return-direction trips. | [P] | Must | **O-02** return-direction requirement. |
| FR-005 | Maintain buses and physical seat layouts. | [P] | Must | Seat layout must match the actual bus. |
| FR-006 | Maintain counters and counter assignments. | [P] | Must | **O-09** counter count/ownership. |
| FR-007 | Maintain users, roles, and permissions. | [P] | Must | **O-08** role limits. |

### 4.2 Trip and schedule operations

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-008 | Create, publish, and unpublish dated trips with route, bus, and departure time. | [P] | Must | Schedule template/recurrence not specified. |
| FR-009 | Manage trip operational status (scheduled, boarding, departed, cancelled, completed). | [P] | Must | Exact status set to be finalized. |
| FR-010 | Control changes to route, trip, bus, or seat layout after sales. | [P] | Must | **O-20**; never silently invalidate tickets. |
| FR-011 | Handle company-caused trip cancellation or disruption. | [P] | Must | **O-21**. |
| FR-012 | Produce a passenger manifest for a trip. | [O] | Should | **O-12** MVP vs post-MVP. |

### 4.3 Search and segment discovery

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-013 | Validate that origin and destination are distinct, ordered stops on the same route. | [C derived] | Must | Reverse direction requires a configured return route. |
| FR-014 | Search trips by travel date, origin, destination, and passenger count. | [C derived] | Must | Only trips serving the selected segment. |
| FR-015 | Show segment fare and segment availability in search results. | [C derived] | Must | Fare method open **O-03**. |

### 4.4 Segment inventory and booking

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-016 | Show a seat map for the exact selected segment, not merely the whole trip. | [C derived] | Must | Available, held, and sold/conflicting states must be distinguishable. |
| FR-017 | Calculate availability from active holds and confirmed bookings whose intervals overlap the requested segment. | [C] | Must | See §8. |
| FR-018 | Create an exclusive, time-limited hold for each seat and segment. | [C] | Must | Hold duration **O-04**. |
| FR-019 | Enforce hold ownership and expiry; block confirmation by non-owners. | [C] | Must | Grace/extension **O-04**. |
| FR-020 | Confirm a booking only after atomic validation of ownership, expiry, trip status, payment, and absence of overlap. | [C] | Must | Payment success is not confirmation. |
| FR-021 | Prevent confirmed occupancy for any segment from exceeding bus capacity. | [C] | Must | No intentional overbooking. |
| FR-022 | Release only the cancelled journey interval when a booking is cancelled. | [C derived] | Must | Cancellation policy **O-06**. |
| FR-023 | Make booking and confirmation idempotent under retries and duplicate requests. | [C derived] | Must | Reconciliation required. |

### 4.5 Passenger booking and ticketing

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-024 | Capture required passenger and contact details. | [P] | Must | **O-07** minimum fields. |
| FR-025 | Support multiple passengers in one booking. | [P] | Must | **O-16** maximum party size and partial availability. |
| FR-026 | Collect online payment through an approved provider. | [P] | Must | **O-05**. |
| FR-027 | Issue a unique PNR and ticket/QR. | [P] | Must | **O-10** format. |
| FR-028 | Allow booking retrieval by PNR and approved contact details. | [P] | Must | Retrieval identity rules to be defined. |
| FR-029 | Allow passenger cancellation/refund request per approved policy. | [P] | Must | **O-06**. |
| FR-030 | Send booking confirmation and disruption notifications. | [P] | Should | **O-10** channels. |
| FR-031 | Provide a fallback when notification delivery fails after successful payment. | [P] | Must | **O-17**. |

### 4.6 Counter operations

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-032 | Open and close a counter shift with opening/closing cash declaration. | [P] | Must | **O-09**. |
| FR-033 | Sell a ticket for a selected segment using live shared inventory. | [P] | Must | Same rules as online. |
| FR-034 | Record counter payment method and amount. | [P] | Must | **O-05** methods. |
| FR-035 | Issue, print, and reprint tickets with audit history. | [P] | Must | **O-10**, **O-18**. |
| FR-036 | Request or perform counter cancellation/refund within authority. | [P] | Must | **O-06**, **O-08**. |
| FR-037 | Switch to read-only mode when shared inventory is unreachable. | [C] | Must | **O-14** manual procedure. |
| FR-038 | Record cash exceptions, duplicate payments, corrections, and reversals without deleting originals. | [P] | Must | **O-08**, **O-14**. |
| FR-039 | Produce a shift reconciliation summary. | [P] | Must | **O-09**. |

### 4.7 Fares

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-040 | Maintain a segment fare for every valid origin–destination pair. | [C derived] | Must | **O-03** method. |
| FR-041 | Generate a backend fare quote and store a booking-time snapshot. | [C derived] | Must | Later fare changes must not alter existing bookings. |
| FR-042 | Show base fare, approved fees/discounts, and final payable amount before payment. | [P] | Must | **O-24** categories/discounts. |
| FR-043 | Apply fare changes only from an approved effective date. | [O] | Must | **O-19**. |
| FR-044 | Support approved passenger categories, concessions, discounts, and fees. | [O] | Should | **O-24**. |

### 4.8 Payment, confirmation, cancellation, and refunds

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-045 | Record payment attempts, success, failure, duplicate, and refund status. | [C derived] | Must | **O-05**. |
| FR-046 | Process refunds according to the approved cancellation/refund policy. | [P] | Must | **O-06**. |
| FR-047 | Reconcile paid-but-unconfirmed, confirmed-without-payment, duplicate payment, and refund-failure cases. | [C derived] | Must | Operational queue required. |
| FR-048 | Support company-caused trip cancellation and passenger remediation. | [P] | Must | **O-21**. |

### 4.9 Reports, audit, and notifications

| ID | Requirement | Status | Priority | Notes |
|---|---|---|---|---|
| FR-049 | Provide trip/segment occupancy, sales, refunds, and shift reports. | [P] | Must | **O-22** catalogue/export. |
| FR-050 | Record an immutable audit event for every sensitive action. | [C derived] | Must | Actor, role, counter/device, action, timestamp, reason, references. |
| FR-051 | Enforce server-side role-based authorization on every protected operation. | [C derived] | Must | Better Auth identity plus application authorization. |
| FR-052 | Derive counter, shift, and agent context from trusted server-side data. | [C derived] | Must | Prevent client-supplied counter spoofing. |
| FR-053 | Validate input server-side and return actionable error messages. | [C derived] | Must | Include conflict, expiry, permission, and validation errors. |
| FR-054 | Support approved localization, currency, time zone, and accessibility requirements. | [O] | Should | **O-11**; accessibility baseline is keyboard-operable and clear status indicators. |

---

## 5. Non-Functional Requirements

| ID | Area | Requirement | Status | Verification |
|---|---|---|---|---|
| NFR-01 | Inventory consistency | No overlapping confirmed reservations for the same seat/trip; conflict check and reservation creation/confirmation are atomic. | [C] | Concurrency tests with online and counter requests. |
| NFR-02 | Concurrency | Simultaneous requests for overlapping segments must produce exactly one winner; the other receives a conflict. | [C] | Parallel test scenarios, including same last seat. |
| NFR-03 | Fail-closed behavior | If inventory cannot be verified, refuse new sales; counters go read-only. | [C] | Outage simulation and forced inventory-unavailable test. |
| NFR-04 | Performance | Search, seat-map, and confirmation latency targets to be set after scale is known. | [O-23] | Load and latency test against approved targets. |
| NFR-05 | Scalability | Support the approved number of routes, trips/day, counters, and peak concurrent users. | [O-13] | Capacity test. |
| NFR-06 | Security | Server-side RBAC, secure sessions, input validation, least privilege, secrets management, protection against IDOR/privilege escalation/replay. | [C derived] | Security review and authorization tests. |
| NFR-07 | Privacy | Collect minimum PII; restrict access by role; log access to sensitive records. | [P/O-15] | Privacy review. |
| NFR-08 | Reliability | Idempotent booking/payment operations; reconciliation for paid-but-unconfirmed and duplicate events. | [C derived] | Retry, duplicate-callback, and failure-injection tests. |
| NFR-09 | Auditability | Immutable audit trail for financial and inventory-sensitive actions. | [C derived] | Audit completeness test. |
| NFR-10 | Accessibility | Keyboard-operable forms, clear status/error indicators, accessible component patterns. | [P] | Accessibility review; exact conformance target open. |
| NFR-11 | Localization | Bangla/English, numerals, BDT display, Asia/Dhaka time zone likely; confirm exact scope. | [O-11] | Locale acceptance tests. |
| NFR-12 | Backup / DR | Automated backups and tested restore; RPO/RTO to be selected. | [O-15] | Restore drill. |
| NFR-13 | Observability | Structured logs and metrics for holds, expiries, conflicts, payment events, refunds, and outages. | [P] | Monitoring review. |
| NFR-14 | Compatibility | Modern mobile/desktop browsers; counter print format to be approved. | [P/O-10] | Browser and printer tests. |
| NFR-15 | Maintainability | Business rules isolated from UI; configuration for fares and policies. | [P] | Design review. |
| NFR-16 | Compliance | Bangladesh transport, tax, consumer-protection, data, and e-ticket obligations to be confirmed. | [O-15] | Legal/compliance review. |
| NFR-17 | Usability | Clear conflict, expiry, payment, and outage messages; no false confirmation. | [P] | Usability review. |
| NFR-18 | Data retention | Retention periods for bookings, PII, payment records, and audit logs to be approved. | [O-15] | Retention policy review. |

---

## 6. Passenger Booking Requirements

### 6.1 Preconditions

- The route has an ordered stop sequence.
- The selected origin occurs before the destination.
- A trip serves the selected segment on the requested date.
- The passenger has accepted the fare and any approved terms.

### 6.2 Booking flow

1. Passenger enters travel date, origin, destination, and passenger count.
2. System validates the segment pair and lists trips serving it.
3. Passenger opens a trip and sees seat availability for that exact segment.
4. Passenger selects one or more seats.
5. System creates an exclusive hold for each seat and segment.
6. Passenger enters required contact and passenger details.
7. Passenger reviews the fare breakdown and pays through an approved method.
8. System verifies payment and atomically validates hold ownership, expiry policy, trip status, and absence of overlapping confirmed bookings.
9. On success, system confirms the booking and issues PNR/ticket/QR.
10. On failure, system does not issue a ticket and starts the approved refund/reconciliation path.
11. Passenger retrieves the ticket on-screen and through approved notification channels.

### 6.3 Validation rules

- Origin and destination must be distinct.
- Origin must precede destination on the same direction-specific route.
- A reverse journey requires a separately configured return route/trip (**O-02**).
- The requested seat must be free for the exact segment, not merely unused for the whole trip.
- Passenger count and seat count must match according to the approved multi-passenger policy (**O-16**).
- Payment amount must equal the system-generated fare quote.
- The booking cannot be confirmed after hold expiry unless an approved grace policy applies (**O-04**).

### 6.4 Booking states

`Searching → HoldCreated → PaymentPending → PaymentReceived → ConfirmationPending → Confirmed → Completed`

Alternative/terminal states:

`HoldExpired`, `PaymentFailed`, `ConfirmationFailed`, `RefundPending`, `Refunded`, `Cancelled`, `NoShow`.

### 6.5 Passenger and contact data

Minimum required fields are **not confirmed** (**O-07**). The PRD must not hard-code a field set until approved. Candidate fields to confirm include:

- lead passenger name and mobile number;
- email address;
- passenger name(s) for each seat;
- age/category where a concession applies;
- national ID or passport where required by policy;
- emergency contact or gender where operationally required.

### 6.6 Seat hold

- A hold is exclusive for one seat, one trip, and one segment.
- A hold has an owner, channel, creation time, and expiry.
- Only the owning booking attempt may confirm the hold.
- Expired holds release the segment after the system confirms no ticket is already confirmed for it.
- Hold duration, grace, and extension are open (**O-04**).
- No offline hold extension is permitted (**D-06**).

### 6.7 Payment and confirmation

**[C] (D-05):** payment success is necessary but never sufficient. Confirmation requires atomic validation of:

1. hold existence;
2. hold ownership by the paying booking;
3. hold validity or an approved grace policy;
4. trip status;
5. absence of any overlapping active hold or confirmed booking;
6. capacity for the requested segment.

If validation fails, no ticket is issued; payment is reconciled and refunded/credited according to the approved policy.

### 6.8 Ticket retrieval

The passenger must be able to retrieve the ticket:

- on the confirmation screen;
- through an approved digital channel (**O-10**);
- by PNR and approved verification details;
- after a notification failure, through a fallback path (**O-17**).

### 6.9 Cancellation and refund request

- Passenger cancellation is subject to the approved policy (**O-06**).
- Cancellation must release only the passenger’s journey interval.
- Refund amount, fees, method, and processing time are open.
- A cancelled booking must not release another passenger’s overlapping or adjacent reservation.

### 6.10 Passenger acceptance criteria

See **AC-01 to AC-12**, **AC-25**, and **AC-28**.

---

## 7. Counter-Agent Booking Requirements

### 7.1 Shift lifecycle

1. Agent signs in and is bound to an assigned counter.
2. Agent opens a shift and records the opening cash float.
3. All sales, refunds, voids, corrections, and reprints are tagged to the agent, counter, and shift.
4. Agent closes the shift; system summarizes tickets, collections, refunds, voids, and exceptions.
5. Agent declares closing cash; supervisor verifies variances.

Exact shift/cash rules are open (**O-09**).

### 7.2 Counter sale flow

1. Agent selects travel date, origin, destination, trip, and passenger count.
2. System validates the segment and shows live segment availability.
3. Agent selects seat(s) and creates a hold.
4. Agent captures required passenger details.
5. Agent records the approved payment method and amount.
6. System atomically confirms the segment reservation.
7. Only after confirmation may the agent issue/print the ticket.
8. The sale is recorded against agent, counter, shift, payment method, and audit event.

### 7.3 Counter payment requirements

- Accepted counter methods are open (**O-05**).
- Cash, card, and mobile collections must be reportable separately.
- Payment amount must match the system fare quote.
- Duplicate payment recording must be detectable and reversible without deleting the original.
- Cash collected without a confirmed booking is an exception, not a sale (**O-14**).

### 7.4 Ticket issue, print, and reprint

- A ticket may be printed only after confirmed booking.
- A reprint does not create a new booking or seat sale.
- Every reprint records original ticket, time, agent, counter/device, reason, and copy indicator.
- Reprint scope and authority are open (**O-08**, **O-18**).
- Printer failure after confirmation does not invalidate the ticket; the digital ticket/PNR remains valid.

### 7.5 Counter cancellation and refund

- The agent may request or perform cancellation/refund only within approved authority (**O-06**, **O-08**).
- The affected segment only is released.
- Cash refunds require the approved approval level.
- Every refund/void/correction is audited.

### 7.6 Counter outage

**[C] (D-06):**

- Stop new holds, sales, confirmations, cancellations, and inventory-changing actions.
- Do not issue offline or handwritten tickets.
- Allow read-only access only where already-available data is safe to display.
- Record outage details and affected cases.
- Direct customers using the approved manual procedure (**O-14**).
- Existing confirmed tickets remain valid.
- Reconcile unresolved cases after restoration.

### 7.7 Shift close and reconciliation

The shift summary must include:

- tickets issued;
- gross cash/card/mobile collections;
- refunds and voids;
- corrections and cash reversals;
- unresolved cash exceptions;
- opening and closing float;
- variance and supervisor sign-off.

Exact rules are open (**O-09**).

### 7.8 Counter acceptance criteria

See **AC-13 to AC-18**.

---

## 8. Segment-Based Seat Inventory Rules

### 8.1 Route and stop model

- The route has a fixed ordered stop sequence. Baseline: Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga).
- Stop sequence numbers are ordered indexes.
- Reverse-direction travel requires a separately configured return route/trip (**O-02**).
- Stop names, aliases, and official display spelling are configurable (**O-01**).
- Intermediate stops are real boarding/alighting points.

### 8.2 Valid segment

A valid segment:

- has distinct origin and destination stops;
- belongs to the same direction-specific route;
- has origin before destination;
- is represented as a half-open interval `[originIndex, destinationIndex)`.

A same-stop journey is invalid. A reverse pair is invalid unless a return route is configured.

### 8.3 Overlap rule

Two journey intervals `A = [startA, endA)` and `B = [startB, endB)` overlap when:

`max(startA, startB) < min(endA, endB)`

Consequences:

- Adjacent intervals do **not** overlap. A passenger alighting at a stop and another boarding at that same stop may use the same seat.
- Nested intervals overlap.
- A full-route interval overlaps every shorter interval on the same trip.
- A zero-length or reverse interval is invalid.

### 8.4 Availability calculation

For a requested trip, seat, and segment:

1. Identify all active holds and confirmed bookings for that trip and seat.
2. Compare the requested interval with each existing interval.
3. If any interval overlaps, the seat is unavailable for the requested segment.
4. If none overlap, the seat is available for the requested segment.
5. A seat may therefore appear available for one segment and unavailable for another on the same trip.

The UI must not decide availability locally. The authoritative answer comes from the inventory capability.

### 8.5 Hold and confirmation atomicity

- Creating a hold must atomically check for overlap and create the hold.
- Confirming a booking must atomically validate ownership, expiry, trip status, payment, and overlap.
- Two simultaneous requests for overlapping segments must not both succeed.
- Cancellation must release only the cancelled interval.
- Fail closed if inventory state cannot be verified.

### 8.6 No overbooking

For every route segment, confirmed occupancy must never exceed the bus’s physical seat capacity. A seat sold for a non-overlapping segment does not count against the other segment’s occupancy.

### 8.7 Worked examples

| Booking A | Booking B | Same seat allowed? | Reason |
|---|---|---|---|
| Mirpur-12 → Mawa | Mawa → Vagga | Yes | Adjacent, non-overlapping. |
| Mirpur-12 → Nowdoba | Nowdoba → Vagga | Yes | Adjacent, non-overlapping. |
| Mirpur-12 → Nowdoba | Mawa → Pachchar | No | Intervals overlap. |
| Mawa → Vagga | Nowdoba → Vagga | No | Intervals overlap. |
| Mirpur-12 → Vagga | Mawa → Pachchar | No | Full route overlaps the shorter segment. |
| Mirpur-12 → Mawa | Mirpur-12 → Mawa | No | Identical interval; same seat already held/sold. |

### 8.8 Edge cases

| Case | Required handling |
|---|---|
| Origin equals destination | Reject as invalid. |
| Reverse direction requested | Reject unless a return route/trip exists. |
| Stop order changed after sales | Controlled change only; never silently invalidate tickets (**O-20**). |
| Bus/seat layout changed after sales | Controlled passenger-handling plan (**O-20**). |
| Trip cancelled | Stop sales; release holds; handle confirmed bookings per approved disruption policy (**O-21**). |
| Hold expired | Release only after checking no confirmed ticket exists for the interval. |
| Overlapping hold created concurrently | Exactly one succeeds; the other gets a conflict. |
| Cancellation | Release only the cancelled interval; do not release adjacent/overlapping others. |
| Full-route booking | Blocks every overlapping segment on that seat/trip. |
| Duplicate submission | Idempotent; one booking only. |

### 8.9 Concurrency test requirements

The implementation must be tested with at least:

- online vs counter for the same seat and same segment;
- two counters for the same seat and overlapping segments;
- two online requests for the same last seat;
- adjacent segments competing for the same seat;
- nested and full-route intervals;
- hold expiry during payment;
- duplicate payment callback;
- cancellation racing with a new hold.

**Acceptance criteria:** AC-04 to AC-10, AC-18.

---

## 9. Fare Calculation Requirements

### 9.1 Fare basis

- Fare is based on the selected origin–destination segment, not automatically the full route.
- A fare must exist for every valid forward pair offered for sale.
- The fare method is open (**O-03**): manually configured pair fares, distance-based calculation, or a segment-rate formula.

### 9.2 Fare quote and snapshot

- The backend generates the fare quote.
- The booking stores a fare snapshot at booking time.
- Later fare changes do not alter an existing booking.
- Payment amount must match the quoted amount.
- Fare snapshot must be available for refund/cancellation calculations.

### 9.3 Fare display

Before payment, show:

- base fare;
- approved fees;
- approved discounts/concessions;
- taxes/VAT if applicable;
- final payable amount;
- currency and rounding.

Tax/VAT and receipt requirements are open (**O-10**, **O-11**).

### 9.4 Passenger categories and discounts

- Child/infant categories, concession eligibility, discount authority, and fee rules are open (**O-24**).
- Online and counter fare parity is the proposed default; any channel-specific fee must be explicit and approved.
- Discounts require an approved rule or supervisor authority (**O-08**).

### 9.5 Fare changes

- Fare changes require an approved effective date and audit trail (**O-19**).
- The system must not apply a new fare retroactively to an existing booking.
- Fare table maintenance is an administrator/finance responsibility; exact approval workflow is open.

### 9.6 Fare acceptance criteria

See **AC-19 and AC-20**.

---

## 10. Payment, Confirmation, Cancellation, and Refund Workflows

### 10.1 Payment methods

- Online provider selection is open (**O-05**).
- Counter methods are open (**O-05**).
- Payment records must distinguish method, amount, status, reference, and channel.
- Duplicate callbacks/retries must not create duplicate tickets or financial postings.

### 10.2 Confirmation workflow

1. Payment is recorded as successful.
2. System performs atomic reservation validation.
3. If validation passes, booking becomes confirmed and ticket is issued.
4. If validation fails, booking does not become confirmed; payment enters refund/reconciliation.
5. If confirmation is temporarily unavailable, booking remains “payment received / confirmation pending.”
6. Reconciliation resolves pending cases without creating duplicates.

### 10.3 Payment success versus confirmation

**[C] (D-05):** Payment success never authorizes confirmation by itself. The system must validate hold ownership, expiry/grace, trip status, seat availability, and overlap, then confirm atomically.

### 10.4 Cancellation

- Cancellation is allowed only under the approved policy (**O-06**).
- The booking’s journey interval is released; adjacent/overlapping reservations are untouched.
- Cancellation after departure may be disallowed or refund-only; policy open.
- Company-caused trip cancellation is handled under **O-21**.

### 10.5 Refund workflow

Proposed states:

`RefundRequested → RefundApproved/Rejected → RefundPending → Refunded/RefundFailed`

Required:

- refund reason and approver;
- refund amount and method;
- original payment reference;
- customer notification;
- reconciliation of failed refunds.

Refund percentages, fees, cutoffs, methods, and timelines are open (**O-06**).

### 10.6 Counter cash refunds

- Cash refund authority is open (**O-08**).
- Cash collected but confirmation failed is an exception, not a sale (**O-14**).
- Every cash reversal references the original transaction and is audited.
- Unresolved cash exceptions remain visible at shift close.

### 10.7 Acceptance criteria

See **AC-08 to AC-12**, **AC-15**, **AC-17**, **AC-18**, **AC-21**.

---

## 11. Trip, Route, Bus, and Schedule Management

### 11.1 Route and stop management

- Configure direction-specific routes and ordered stops.
- Configure stop display names, aliases, and official spelling (**O-01**).
- Validate that every trip uses a complete ordered route.
- Prevent invalid or duplicate stop sequences.
- Support return-direction routes if required (**O-02**).

### 11.2 Bus and seat-layout management

- Maintain bus identity, capacity, and seat layout.
- Seat layout must match the physical bus.
- Changing a layout after sales requires a controlled plan (**O-20**).
- Never silently reassign or invalidate issued tickets.

### 11.3 Schedule and trip management

- Create dated trips with route, bus, departure time, and status.
- Publish/unpublish trips.
- Stop sales when a trip is cancelled or closed.
- Support trip status changes and disruption handling.
- Schedule templates/recurrence are not confirmed; do not assume.

### 11.4 Trip changes after sales

- Route, stop order, bus, departure time, or seat-layout changes after sales require controlled handling.
- Affected passengers must be identified and notified.
- The approved passenger-handling policy is open (**O-20**).
- Existing tickets must not be silently invalidated.

### 11.5 Trip cancellation and disruption

- Stop new sales and holds.
- Identify affected bookings by segment.
- Notify passengers.
- Refund or rebook according to approved policy (**O-21**).
- Record the disruption and all actions.

### 11.6 Manifest

- A trip manifest should list confirmed passengers by seat and segment.
- Whether boarding/alighting validation and conductor manifest are MVP is open (**O-12**).

### 11.7 Acceptance criteria

See **AC-21 to AC-23**.

---

## 12. Reports, Audit Logs, and Notifications

### 12.1 Reports

Proposed reports:

- trip and segment occupancy;
- sales by channel, counter, agent, and trip;
- payment and refund totals;
- shift summary and cash variance;
- cancellation/refund report;
- duplicate payment and exception report;
- fare snapshot report.

Exact report catalogue, filters, export formats, and refresh expectations are open (**O-22**).

### 12.2 Audit log

Every sensitive action records:

- actor and role;
- counter/device where applicable;
- action type;
- timestamp;
- reason code;
- affected booking/ticket/payment/trip;
- before/after references where applicable.

Audit records must be immutable. Retention is open (**O-15**).

### 12.3 Notifications

- Booking confirmation.
- Ticket/PNR retrieval.
- Cancellation/refund status.
- Trip cancellation/disruption.
- Counter outage customer guidance if applicable.

Channels are open (**O-10**): SMS, email, WhatsApp, or another approved channel. Notification failure fallback is open (**O-17**).

### 12.4 Acceptance criteria

See **AC-24 to AC-26**.

---

## 13. Error Handling and Exceptional Scenarios

| Scenario | Required behavior | Status / decision |
|---|---|---|
| Invalid origin/destination | Reject with a clear validation message; do not search. | [C] |
| Reverse pair without return route | Reject; explain that return direction is not configured. | [C/O-02] |
| No trips for segment/date | Show empty state with alternative dates/routes if available. | [P] |
| Seat becomes unavailable | Show conflict; refresh seat map; offer alternatives; never silently substitute. | [C] |
| Stale seat map | Revalidate at hold and confirm; reject stale selection. | [C] |
| Hold expired before payment | Release; inform passenger; require reselection. | [C/O-04] |
| Payment fails | Keep/release hold per policy; allow retry within hold window. | [P/O-04] |
| Payment succeeds after hold expiry | Do not confirm unless approved grace applies and atomic validation passes; otherwise auto-refund. | [C/O-04] |
| Payment succeeds but ownership invalid | No ticket; auto-refund/reconcile; record exception. | [C] |
| Duplicate submission/callback | Idempotent; one booking only. | [C] |
| Confirmation service unavailable | Record “payment received / confirmation pending”; reconcile; no duplicate. | [C] |
| Cash collected but confirmation fails | No ticket; record cash exception; supervisor review; refund/credit per policy. | [P/O-14] |
| Duplicate payment recording | Detect, reverse/void duplicate with approval; never count twice. | [P/O-08/O-14] |
| Printer failure after confirmation | Digital ticket remains valid; authorized reprint with audit. | [P/O-10/O-18] |
| Reprint request | Authorized only; audit original ticket, reason, agent, counter/device. | [P/O-18] |
| Counter inventory outage | Stop selling; read-only mode; manual procedure per O-14. | [C/O-14] |
| Trip cancelled | Stop sales; release holds; notify; refund/rebook per policy. | [P/O-21] |
| Bus/seat layout changed after sales | Controlled change; identify affected passengers; no silent invalidation. | [P/O-20] |
| Fare mismatch | Reject confirmation; re-quote or escalate; never charge unquoted amount. | [C] |
| Notification fails after payment | Booking remains confirmed; retry and provide alternate retrieval. | [P/O-17] |
| Refund fails | Mark refund failed; alert finance; retry per policy. | [P/O-06] |
| Unauthorized action | Deny server-side; audit attempt where appropriate. | [C] |
| Session expired | Re-authenticate; do not lose confirmed booking state. | [P] |
| Inventory integrity alert | Stop affected sales; investigate; do not auto-correct silently. | [C] |

---

## 14. MVP Scope and Out-of-Scope Features

### 14.1 Confirmed MVP requirements

| ID | Requirement | Source |
|---|---|---|
| C-01 | Segment-based journeys with valid forward origin–destination pairs. | D-01 revised |
| C-02 | One company, multiple counters, online booking. | D-02 |
| C-03 | Fully pooled inventory across channels. | D-03 |
| C-04 | No intentional overbooking. | D-04 |
| C-05 | Hold → pay → atomic confirm; payment success is not confirmation. | D-05 |
| C-06 | No offline counter selling; read-only outage. | D-06 |
| C-07 | MongoDB database. | D-07 |
| C-08 | shadcn/ui, Better Auth, application-level RBAC. | D-08 |
| C-09 | Segment fare and segment availability are required by the confirmed model. | Derived from D-01 |
| C-10 | Shared inventory and concurrency safety are required by D-03 to D-05. | Derived |
| C-11 | Auditability for financial and inventory-sensitive actions is a required design principle. | Stage 01 |

### 14.2 Proposed MVP features — awaiting approval

| ID | Feature | Dependency |
|---|---|---|
| F-01 | Master data: company, routes, stops, buses, seat layouts, counters, users. | O-01, O-02, O-08, O-09 |
| F-02 | Dated trip creation, publishing, and status management. | O-13 |
| F-03 | Segment search and trip listing. | O-03 |
| F-04 | Segment seat map and live shared availability. | O-04 |
| F-05 | Online passenger booking, payment, and ticket. | O-05, O-07, O-10 |
| F-06 | Counter sale, shift, payment capture, and print/reprint. | O-05, O-09, O-10, O-18 |
| F-07 | Cancellation/refund workflow. | O-06 |
| F-08 | Counter outage read-only mode and exception logging. | O-14 |
| F-09 | Reports and audit log. | O-22, O-15 |
| F-10 | Notifications and fallback retrieval. | O-10, O-17 |
| F-11 | Fare table and booking-time snapshot. | O-03, O-19, O-24 |
| F-12 | Trip cancellation/bus replacement handling. | O-20, O-21 |

### 14.3 Out of scope for MVP (proposed)

- Native mobile apps.
- Offline counter selling (prohibited by D-06 for MVP).
- Multi-company/franchise marketplace.
- Loyalty, referral, coupon marketplace.
- Dynamic/AI pricing.
- Parcel/cargo ticketing.
- Agent commission engine.
- Advanced BI/data warehouse.
- Third-party OTA/aggregator integrations.
- Reschedule/change booking unless separately approved.
- Conductor boarding validation unless O-12 approves it for MVP.

### 14.4 Scope rules

1. D-01 to D-08 are confirmed and cannot be weakened by a feature.
2. Proposed features are not commitments until approved.
3. Open decisions must be resolved or explicitly deferred before implementation.
4. Any item that moves from post-MVP to MVP requires explicit approval and a requirement update.

---

## 15. Acceptance Criteria for Major Features

| ID | Feature | Acceptance criterion | Status |
|---|---|---|---|
| AC-01 | Segment search | Given a route with ordered stops, when a passenger selects a valid forward origin/destination and date, the system lists only trips serving that segment. | [C derived] |
| AC-02 | Segment validation | Given origin equals destination or origin occurs after destination, the system rejects the search with a clear message. | [C] |
| AC-03 | Return direction | Given a reverse pair and no configured return route, the system rejects the search and does not invent a reverse trip. | [C/O-02] |
| AC-04 | Segment seat map | Given a seat is booked Mirpur-12 → Mawa, the seat is unavailable for Mirpur-12 → Nowdoba but available for Mawa → Vagga on the same trip. | [C] |
| AC-05 | Adjacent reuse | Given adjacent non-overlapping intervals, the system allows the same seat to be held and confirmed for both. | [C] |
| AC-06 | Overlap prevention | Given overlapping intervals for the same seat/trip, the second hold/confirmation is rejected. | [C] |
| AC-07 | Concurrent channels | Given an online request and a counter request for the same seat/segment, exactly one succeeds and the other receives a conflict. | [C] |
| AC-08 | Hold expiry | Given a hold has expired and no grace policy applies, confirmation is rejected even if payment succeeded; refund/reconciliation starts. | [C/O-04] |
| AC-09 | Payment ownership | Given payment succeeds but the booking does not own the hold, no ticket is issued and refund/reconciliation starts. | [C] |
| AC-10 | Idempotency | Given duplicate payment callbacks or repeated confirmation requests, exactly one confirmed booking and one ticket exist. | [C] |
| AC-11 | Online happy path | Given a valid segment, available seat, valid hold, and successful payment, the passenger receives a confirmed PNR/ticket for the correct segment. | [P/O-05, O-10] |
| AC-12 | Multi-passenger | Given the approved multi-passenger policy, a booking for N passengers creates N seat reservations and the correct total fare. | [P/O-16] |
| AC-13 | Counter sale | Given an open shift and a valid segment, the agent can hold, pay, confirm, and print a ticket; the sale is linked to agent/counter/shift. | [P/O-09] |
| AC-14 | Counter outage | Given shared inventory is unreachable, the counter blocks new sales and enters read-only mode; no offline ticket is issued. | [C/O-14] |
| AC-15 | Cash exception | Given cash is collected but confirmation fails, no ticket is issued, an exception is recorded, and the case is routed for supervisor resolution. | [P/O-14] |
| AC-16 | Printer failure | Given confirmation succeeds but printing fails, the digital ticket remains valid and a later reprint is audited. | [P/O-10, O-18] |
| AC-17 | Duplicate payment/correction | Given a duplicate payment or correction, the original is not deleted; the correction is audited and the shift total is correct. | [P/O-08, O-14] |
| AC-18 | Cancellation release | Given a confirmed booking is cancelled, only its journey interval is released; adjacent/overlapping reservations remain intact. | [C/O-06] |
| AC-19 | Fare snapshot | Given the fare changes after booking, the existing booking retains its original fare snapshot. | [C derived] |
| AC-20 | Fare table | Given a valid origin–destination pair, the system returns a fare using the approved fare method; no pair is sold without a fare. | [C/O-03] |
| AC-21 | Trip cancellation | Given a trip is cancelled, sales stop, holds release, affected bookings are identified, and the approved refund/rebooking workflow starts. | [P/O-21] |
| AC-22 | Bus replacement | Given a bus or seat layout changes after sales, affected passengers are identified and handled under an approved plan; no ticket is silently invalidated. | [P/O-20] |
| AC-23 | RBAC | Given a user lacks permission, the server rejects the action even if the UI would allow it. | [C] |
| AC-24 | Audit log | Given a sensitive action, an immutable audit record identifies actor, role, counter/device, action, time, reason, and affected record. | [C derived] |
| AC-25 | Notification failure | Given confirmation succeeds but notification fails, the booking remains valid and the passenger can retrieve the ticket through a fallback path. | [P/O-17] |
| AC-26 | Reports | Given approved report definitions, the system produces trip/segment occupancy, sales, refunds, and shift summaries consistent with source records. | [P/O-22] |
| AC-27 | Performance | Given approved targets, search, seat-map, and confirmation meet the agreed latency/concurrency thresholds. | [O-23] |
| AC-28 | Localization | Given approved locale settings, the passenger and counter interfaces display the correct language, numerals, currency, and time zone. | [O-11] |

---

## Appendix A — Requirement Traceability Summary

| Area | Primary requirements | Primary stories | Primary acceptance criteria |
|---|---|---|---|
| Search and segment validation | FR-013 to FR-015 | US-001 to US-003 | AC-01 to AC-03 |
| Segment inventory | FR-016 to FR-023 | US-050 to US-052 | AC-04 to AC-10 |
| Passenger booking | FR-024 to FR-031 | US-004 to US-014 | AC-08 to AC-12 |
| Counter sale | FR-032 to FR-039 | US-015 to US-027 | AC-13 to AC-17 |
| Fares | FR-040 to FR-044 | US-014, US-048, US-054 | AC-19, AC-20 |
| Cancellation/refund | FR-046 to FR-048 | US-010, US-023, US-041 | AC-18, AC-21 |
| Operations | FR-008 to FR-012 | US-032 to US-038 | AC-21, AC-22 |
| Reports/audit/notifications | FR-049, FR-050, FR-030, FR-031 | US-038, US-042, US-055, US-056 | AC-24 to AC-26 |
| Security/RBAC | FR-051 to FR-053 | US-046, US-058 | AC-23 |

---

## Appendix B — Open Decision References

The complete register is in `04-Open-Decisions.md`. The PRD depends on:

- **O-01/O-02:** route names and direction.
- **O-03:** fare method.
- **O-04:** hold/grace/extension.
- **O-05:** payment methods.
- **O-06:** cancellation/refund.
- **O-07:** guest checkout/passenger fields.
- **O-08:** role limits.
- **O-09:** counter/shift/cash model.
- **O-10:** ticket/notification/receipt.
- **O-11:** localization.
- **O-12:** manifest/boarding validation.
- **O-13:** scale.
- **O-14:** outage and cash-exception procedure.
- **O-15:** retention/privacy/compliance.
- **O-16:** multi-passenger policy.
- **O-17:** notification failure fallback.
- **O-18:** counter lookup/reprint scope.
- **O-19:** fare effective dates.
- **O-20:** bus replacement/seat-layout change.
- **O-21:** trip cancellation/disruption.
- **O-22:** report catalogue/export.
- **O-23:** performance targets.
- **O-24:** passenger categories/discounts/fees.

---

## Appendix C — Known Contradictions and Gaps

| ID | Item | Resolution / status |
|---|---|---|
| GAP-01 | v0.3 through-ticket-only D-01 conflicts with v0.4 segment-based D-01. | Resolved in favor of v0.4; through-ticket-only is retired. |
| GAP-02 | `Bus_Ticket_System_Flow_Diagram.mmd` missing from `docs/`. | `.md` Mermaid source used; no content fabricated. |
| GAP-03 | Stage 01 v0.4 says approval required. | Stage 02 prepared against v0.4 per instruction; formal approval still required. |
| GAP-04 | Multi-passenger policy not defined. | O-16. |
| GAP-05 | Notification failure fallback not defined. | O-17. |
| GAP-06 | Counter lookup/reprint scope not defined. | O-18. |
| GAP-07 | Fare effective-date policy not defined. | O-19. |
| GAP-08 | Bus replacement/seat-layout change policy not defined. | O-20. |
| GAP-09 | Company-caused trip cancellation/disruption policy not defined. | O-21. |
| GAP-10 | Report catalogue/export requirements not defined. | O-22. |
| GAP-11 | Performance targets not defined. | O-23. |
| GAP-12 | Passenger categories/discounts/fees not defined. | O-24. |
