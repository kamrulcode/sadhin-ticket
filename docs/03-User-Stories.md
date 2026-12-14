# User Stories
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 02 — User Stories |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Draft for approval |
| Business baseline | Stage 01 v0.4 (10 December 2026) |
| Companion documents | `02-Product-Requirements-Document.md`, `04-Open-Decisions.md` |
| Route baseline | Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga) |
| Scope | One bus company, multiple physical counters, online passenger booking, shared segment-based inventory and fares |

### Source hierarchy

1. **`Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx`** — authoritative business baseline. Its revised D-01 (segment-based journeys) supersedes the old through-ticket-only rule.
2. **`Bus_Ticket_System_Flow_Diagram.md`** — booking, overlap, outage, and state-lifecycle diagrams.
3. **`PRODUCT-DISCOVERY.md` v0.3** — historical reference only; where it conflicts with v0.4, v0.4 wins.

### Documentation gap

`Bus_Ticket_System_Flow_Diagram.mmd` was not present in `docs/` when these stories were prepared. The Mermaid source embedded in `Bus_Ticket_System_Flow_Diagram.md` was used instead. No `.mmd` content was fabricated.

---

## 1. How to Read This Document

### 1.1 Story format

Each story uses the form:

> **As a** \<role\>, **I want** \<capability\>, **so that** \<outcome\>.

Each story carries:

| Field | Meaning |
|---|---|
| **Status** | `[C]` confirmed by Stage 01 v0.4 or a direct consequence; `[P]` proposed and not yet approved; `[O]` open, cannot be finalized until the referenced decision is resolved. |
| **Priority** | MoSCoW: Must / Should / Could / Won't (MVP). |
| **Requirement** | Linked functional requirement IDs from the PRD, e.g. FR-016. |
| **AC ref** | Linked acceptance criteria IDs from the PRD, e.g. AC-04. |
| **Decision** | Open-decision IDs from `04-Open-Decisions.md` that can change the story. |

### 1.2 Rules for this document

- A story marked `[P]` is **not a commitment**. It becomes a commitment only when explicitly approved.
- A story marked `[O]` must not be implemented against guessed policy. The referenced O-item must be resolved or explicitly deferred.
- Acceptance criteria here are **behavioral** and testable. They do not define database schemas, API contracts, or UI layouts.
- Confirmed decisions D-01 to D-08 cannot be weakened by any story.
- Where a story depends on an unresolved policy, the acceptance criteria state the **invariant** (what must never happen) rather than inventing the missing policy.

### 1.3 Story ID map

| Epic | Story IDs | Primary role |
|---|---|---|
| A. Passenger discovery and search | US-001 – US-003 | Passenger |
| B. Passenger booking and ticketing | US-004 – US-014 | Passenger |
| C. Counter sales and shift operations | US-015 – US-027 | Counter Agent |
| D. Counter supervision | US-028 – US-031 | Counter Supervisor |
| E. Operations and master data | US-032 – US-038 | Operations Manager |
| F. Finance and customer support | US-039 – US-045 | Finance Officer, Customer Support |
| G. Security and administration | US-046 – US-049 | Administrator |
| H. Shared inventory engine | US-050 – US-052 | System (product-level) |
| I. Reporting, audit, and notifications | US-053 – US-058 | Manager, Finance, Admin |

US-050 to US-052 are written as **system capability stories** because the shared-inventory invariants are product requirements, not optional technical details.

---

## 2. Epic A — Passenger Discovery and Search

### US-001 — Search trips for my journey segment
**As a** passenger, **I want** to search by travel date, origin stop, destination stop, and passenger count, **so that** I only see trips that actually serve my journey.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-014, FR-015 |
| AC ref | AC-01 |
| Decision | O-02, O-13 |

**Acceptance criteria**
- **Given** the route has ordered stops and I select origin `Mawa` and destination `Vagga (Bhanga)`, **when** I search for a valid travel date, **then** the results include only trips that serve `Mawa → Vagga (Bhanga)`.
- **Given** no trip serves the selected segment on the selected date, **when** I search, **then** I see a clear empty state and no bookable seat map.
- **Given** I request more passengers than the remaining capacity for that segment, **when** I search, **then** the system does not present a booking path that cannot be fulfilled.

### US-002 — Reject an invalid stop pair
**As a** passenger, **I want** invalid origin/destination selections to be rejected with a clear explanation, **so that** I do not waste time on a journey the system cannot sell.

| Field | Value |
|---|---|
| Status | [C] |
| Priority | Must |
| Requirement | FR-013 |
| AC ref | AC-02, AC-03 |
| Decision | O-01, O-02 |

**Acceptance criteria**
- **Given** I select the same stop as origin and destination, **when** I submit the search, **then** the system rejects it as invalid.
- **Given** I select a reverse pair such as `Vagga (Bhanga) → Mawa` and no return route is configured, **when** I submit the search, **then** the system rejects it and explains that reverse-direction travel is not configured.
- **Given** I select two stops that are not on the same route, **when** I submit the search, **then** the system rejects the pair.

### US-003 — See segment fare and availability before choosing a trip
**As a** passenger, **I want** to see the fare and seat availability for my segment in the results, **so that** I can compare trips without opening each one.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-015, FR-040 |
| AC ref | AC-01, AC-20 |
| Decision | O-03 |

**Acceptance criteria**
- **Given** valid search input, **when** results are shown, **then** each trip displays the segment fare and segment-level availability, not whole-trip availability.
- **Given** a trip has seats free only outside my segment, **when** I view results, **then** those seats are not presented as available for my segment.
- **Given** the fare service cannot return a fare for a valid pair, **when** I search, **then** the trip is not offered for sale and the gap is reported operationally; the system does not invent a price.

---

## 3. Epic B — Passenger Booking and Ticketing

### US-004 — See a seat map for my exact segment
**As a** passenger, **I want** a seat map that reflects my exact journey segment, **so that** I can trust which seats are genuinely available to me.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-016, FR-017 |
| AC ref | AC-04 |
| Decision | O-04 |

**Acceptance criteria**
- **Given** seat A1 is booked `Mirpur-12 → Mawa`, **when** I view the seat map for `Mirpur-12 → Nowdoba` on the same trip, **then** A1 is shown as unavailable.
- **Given** the same booking, **when** I view the seat map for `Mawa → Vagga (Bhanga)`, **then** A1 is shown as available.
- **Given** a seat is currently held by another booking attempt, **when** I view the map, **then** the seat is not selectable and is distinguishable from a sold seat.
- **Given** the seat map cannot be loaded from the inventory service, **when** I open the trip, **then** the system fails closed instead of showing a guessed availability state.

### US-005 — Hold my selected seats for my segment
**As a** passenger, **I want** my selected seats held exclusively while I complete payment, **so that** another passenger cannot take them mid-checkout.

| Field | Value |
|---|---|
| Status | [C] |
| Priority | Must |
| Requirement | FR-018, FR-019, FR-023 |
| AC ref | AC-05, AC-06, AC-08 |
| Decision | O-04, O-16 |

**Acceptance criteria**
- **Given** I select an available seat for my segment, **when** I proceed to checkout, **then** an exclusive hold is created for that seat and segment with an owner and expiry.
- **Given** another booking attempt requests an overlapping segment on the same seat and trip, **when** it tries to hold, **then** it is rejected while my hold is active.
- **Given** my hold has expired, **when** I attempt to confirm, **then** confirmation is rejected unless an approved grace policy applies.
- **Given** I repeat the hold request due to a network retry, **when** the request is processed, **then** I do not accumulate duplicate holds for the same seat and segment.

### US-006 — Provide passenger and contact details
**As a** passenger, **I want** to enter the required passenger and contact details once, **so that** my ticket is valid and I can be reached about my journey.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-024 |
| AC ref | AC-11 |
| Decision | O-07 |

**Acceptance criteria**
- **Given** the approved minimum field set, **when** I submit incomplete or invalid details, **then** the system blocks progression with field-level errors.
- **Given** I provide valid details, **when** I continue, **then** the details are associated with the booking attempt and are not lost on payment retry.
- **Given** the approved policy allows guest checkout, **when** I book without an account, **then** I can still retrieve my ticket using the approved verification method (**O-07**).

> The exact required field set is **not confirmed**. This story must not be implemented against a guessed field list.

### US-007 — Review a clear fare breakdown before paying
**As a** passenger, **I want** to see base fare, approved fees or discounts, and the final payable amount, **so that** I know exactly what I am paying for.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-041, FR-042 |
| AC ref | AC-19, AC-20 |
| Decision | O-03, O-24 |

**Acceptance criteria**
- **Given** a valid segment, **when** I reach the payment step, **then** I see the base fare, any approved additions or deductions, and the final amount.
- **Given** the total shown, **when** I initiate payment, **then** the amount charged equals the backend quote.
- **Given** the quoted amount differs from the current fare table, **when** I pay, **then** the system uses the quoted snapshot and does not silently reprice the booking.

### US-008 — Pay online through an approved method
**As a** passenger, **I want** to pay through an approved online provider, **so that** I can complete my booking securely.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-026, FR-045 |
| AC ref | AC-09, AC-10 |
| Decision | O-05 |

**Acceptance criteria**
- **Given** an active hold and a valid quote, **when** payment succeeds, **then** the booking enters confirmation validation and no ticket is issued yet.
- **Given** payment fails or is cancelled, **when** I return to the booking, **then** I can retry within the hold window or the hold is released per policy.
- **Given** the provider sends a duplicate success callback, **when** it is processed, **then** exactly one payment record and at most one confirmed booking result.
- **Given** payment succeeds but the booking no longer owns the hold, **when** confirmation is attempted, **then** no ticket is issued and reconciliation/refund starts.

### US-009 — Receive a confirmed ticket with PNR and QR
**As a** passenger, **I want** a confirmed ticket with a PNR and QR code, **so that** I can prove my booking and board the bus.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-020, FR-027 |
| AC ref | AC-11 |
| Decision | O-10 |

**Acceptance criteria**
- **Given** payment succeeded and atomic validation passed, **when** confirmation completes, **then** the booking is confirmed and a unique PNR plus ticket/QR is issued.
- **Given** atomic validation fails for any reason, **when** confirmation is attempted, **then** no ticket is issued and the payment enters the refund/reconciliation path.
- **Given** a confirmed ticket, **when** I open it, **then** it shows trip, travel date, seat, origin, destination, fare, and booking reference.
- **Given** the ticket is displayed, **when** I need a physical copy, **then** I can use an approved print or digital presentation format.

### US-010 — Cancel my booking and request a refund
**As a** passenger, **I want** to cancel within the approved policy and request a refund, **so that** I can recover money when my plans change.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-029, FR-046 |
| AC ref | AC-18 |
| Decision | O-06 |

**Acceptance criteria**
- **Given** a confirmed booking inside the approved cancellation window, **when** I cancel, **then** only my journey interval is released and a refund request is created.
- **Given** the cancellation window has passed, **when** I request cancellation, **then** the system applies the approved policy and does not silently release the seat.
- **Given** my cancellation is processed, **when** another passenger views the seat map, **then** my interval is available but adjacent or overlapping reservations are untouched.
- **Given** a refund is approved, **when** it is processed, **then** I can see its status and the amount follows the approved policy.

> Refund percentages, cutoffs, fees, methods, and timelines are **not confirmed** (**O-06**).

### US-011 — Retrieve my ticket by PNR
**As a** passenger, **I want** to retrieve my booking by PNR and approved verification details, **so that** I can access my ticket later or on another device.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-028 |
| AC ref | AC-11 |
| Decision | O-07, O-10 |

**Acceptance criteria**
- **Given** a valid PNR and matching approved verification details, **when** I request retrieval, **then** I see the booking and ticket status.
- **Given** incorrect or insufficient verification, **when** I request retrieval, **then** the system does not disclose booking details.
- **Given** a booking has been cancelled or refunded, **when** I retrieve it, **then** the current status is shown without exposing unrelated bookings.

### US-012 — Receive booking and disruption notifications
**As a** passenger, **I want** confirmation and disruption messages through approved channels, **so that** I am informed without repeatedly checking the site.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-030, FR-031 |
| AC ref | AC-25 |
| Decision | O-10, O-17 |

**Acceptance criteria**
- **Given** a confirmed booking, **when** confirmation completes, **then** a notification is attempted through the approved channel with the PNR and journey details.
- **Given** a trip is cancelled or materially changed, **when** the disruption is recorded, **then** affected passengers are identified and notified.
- **Given** notification delivery fails, **when** the passenger returns, **then** the booking remains valid and the ticket is retrievable through the fallback path.

### US-013 — Book for multiple passengers in one transaction
**As a** passenger, **I want** to book several seats in one transaction, **so that** my group travels together.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-025 |
| AC ref | AC-12 |
| Decision | O-16 |

**Acceptance criteria**
- **Given** the approved maximum party size, **when** I request N seats, **then** the system either holds all N for my segment or clearly reports which seats are unavailable.
- **Given** the booking is confirmed, **when** it is issued, **then** it creates the correct number of seat reservations and the correct total fare.
- **Given** only some requested seats are free, **when** the policy does not allow partial fulfilment, **then** no partial booking is silently created.

> Maximum party size and partial-availability behavior are **not confirmed** (**O-16**).

### US-014 — Trust that my fare is locked at booking time
**As a** passenger, **I want** the fare I agreed to remain attached to my booking, **so that** later fare changes do not alter what I owe or what I was refunded against.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-040, FR-041 |
| AC ref | AC-19 |
| Decision | O-03, O-19 |

**Acceptance criteria**
- **Given** I confirm a booking at a quoted fare, **when** the fare table later changes, **then** my booking retains the original fare snapshot.
- **Given** a cancellation or refund is calculated, **when** the policy uses the booked fare, **then** the calculation uses the snapshot, not the current table.
- **Given** a fare change is published, **when** it is applied, **then** it takes effect only from the approved effective date and never retroactively.

---

## 4. Epic C — Counter Sales and Shift Operations

### US-015 — Sign in to my assigned counter
**As a** counter agent, **I want** to sign in and be bound to my assigned counter, **so that** every sale is attributed to the correct location and cannot be spoofed.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-052 |
| AC ref | AC-23 |
| Decision | O-08, O-09 |

**Acceptance criteria**
- **Given** valid agent credentials, **when** I sign in, **then** the session is bound to my assigned counter and active shift context from trusted server-side data.
- **Given** I am not assigned to a counter, **when** I attempt a counter sale, **then** the system blocks the sale.
- **Given** a client attempts to submit a different counter identifier, **when** the request is processed, **then** the server ignores the client value and uses the trusted assignment.

### US-016 — Open a shift with my opening cash
**As a** counter agent, **I want** to open a shift and declare my opening cash, **so that** the day's collections can be reconciled accurately.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-032 |
| AC ref | AC-13 |
| Decision | O-09 |

**Acceptance criteria**
- **Given** I am assigned to a counter, **when** I open a shift with a valid opening declaration, **then** the shift becomes active and subsequent sales are tagged to it.
- **Given** a shift is already active for that counter, **when** I try to open another, **then** the system follows the approved single-shift rule and does not create ambiguous ownership.
- **Given** the shift is open, **when** a sale is completed, **then** the sale records agent, counter, shift, payment method, and audit event.

### US-017 — See live segment availability at the counter
**As a** counter agent, **I want** live segment availability from the same inventory as online, **so that** I never sell a seat that is already taken.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-017, FR-033 |
| AC ref | AC-04, AC-07 |
| Decision | O-14 |

**Acceptance criteria**
- **Given** a valid segment and active shift, **when** I open a trip, **then** I see the same segment availability the online channel sees.
- **Given** an online passenger holds a seat for an overlapping segment, **when** I try to select it, **then** it is unavailable to me.
- **Given** shared inventory cannot be reached, **when** I open a trip, **then** I am placed in read-only mode and cannot create a sale.

### US-018 — Hold seats for a counter customer
**As a** counter agent, **I want** to hold seats for the customer's segment, **so that** the seats are protected while I collect details and payment.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-018, FR-019 |
| AC ref | AC-05, AC-06 |
| Decision | O-04 |

**Acceptance criteria**
- **Given** a free seat for the requested segment, **when** I create a hold, **then** the hold is exclusive and owned by this counter booking attempt.
- **Given** another channel holds an overlapping interval on the same seat, **when** I attempt the hold, **then** I receive a conflict and the customer is offered alternatives.
- **Given** the hold expires before payment is recorded, **when** I try to confirm, **then** the system rejects confirmation per policy and does not issue a ticket.

### US-019 — Capture passenger details at the counter
**As a** counter agent, **I want** to record the passenger details required by policy, **so that** the ticket is valid and the manifest is accurate.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-024 |
| AC ref | AC-13 |
| Decision | O-07 |

**Acceptance criteria**
- **Given** the approved field set, **when** required details are missing, **then** the system blocks ticket issue with clear errors.
- **Given** valid details, **when** I proceed, **then** the details are attached to the correct booking attempt and seat.
- **Given** the customer changes a detail before payment, **when** I save, **then** the change is recorded against the same booking attempt and audited where sensitive.

### US-020 — Record the counter payment
**As a** counter agent, **I want** to record the approved payment method and amount, **so that** the sale is financially accountable.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-034, FR-045 |
| AC ref | AC-13, AC-17 |
| Decision | O-05, O-08 |

**Acceptance criteria**
- **Given** an active hold and a valid quote, **when** I record a payment equal to the quoted amount, **then** the booking is submitted for atomic confirmation.
- **Given** the amount differs from the quote, **when** I submit, **then** the system rejects it and does not confirm.
- **Given** a duplicate payment is recorded in error, **when** it is detected, **then** it can be reversed with approval without deleting the original record.
- **Given** payment is recorded, **when** confirmation fails, **then** the money is treated as an exception, not a completed sale.

### US-021 — Print a ticket only after confirmation
**As a** counter agent, **I want** to print a ticket only after the booking is confirmed, **so that** I never hand a customer an invalid ticket.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-035 |
| AC ref | AC-13, AC-16 |
| Decision | O-10 |

**Acceptance criteria**
- **Given** a confirmed booking, **when** I choose print, **then** a ticket with PNR, trip, seat, segment, fare, and payment status is produced.
- **Given** confirmation is pending or failed, **when** I choose print, **then** printing is blocked.
- **Given** confirmation succeeds but the printer fails, **when** the failure occurs, **then** the booking remains valid and the digital ticket/PNR can still be used.

### US-022 — Reprint a ticket with an audit trail
**As a** counter agent, **I want** to reprint a ticket with a recorded reason, **so that** duplicate copies are traceable and cannot be mistaken for new sales.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-035 |
| AC ref | AC-16, AC-24 |
| Decision | O-08, O-18 |

**Acceptance criteria**
- **Given** a confirmed ticket, **when** I request a reprint within my authority, **then** a copy is produced marked as a reprint and no new booking is created.
- **Given** the reprint is produced, **when** it is recorded, **then** the audit event includes original ticket, agent, counter/device, time, and reason.
- **Given** I lack reprint authority for that booking, **when** I request it, **then** the server denies the action.

> Reprint scope and authority are **not confirmed** (**O-08**, **O-18**).

### US-023 — Cancel or refund a counter sale
**As a** counter agent, **I want** to cancel or refund within my authority, **so that** customer issues are resolved without unsafe inventory or cash changes.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-036, FR-046 |
| AC ref | AC-18 |
| Decision | O-06, O-08 |

**Acceptance criteria**
- **Given** a confirmed booking and an approved cancellation reason, **when** I cancel within my authority, **then** only that journey interval is released and a refund request is recorded.
- **Given** the refund exceeds my authority, **when** I submit, **then** it routes to an approver instead of being performed.
- **Given** a cancellation is completed, **when** the shift closes, **then** the refund appears in the shift summary with its approval trail.
- **Given** a cash refund is issued, **when** it is recorded, **then** it references the original payment and is audited.

### US-024 — Record a cash exception or duplicate payment
**As a** counter agent, **I want** to record a cash exception or duplicate payment without deleting records, **so that** the money trail stays complete and reviewable.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-038, FR-047 |
| AC ref | AC-15, AC-17 |
| Decision | O-08, O-14 |

**Acceptance criteria**
- **Given** cash was collected but confirmation failed, **when** I record the case, **then** no ticket is issued and a cash exception is created for supervisor review.
- **Given** a duplicate payment is identified, **when** it is corrected, **then** the original remains visible and the correction is audited.
- **Given** an unresolved exception exists, **when** I attempt to close the shift, **then** the exception remains visible and is not silently cleared.
- **Given** a correction requires approval, **when** I lack authority, **then** I can submit it but cannot approve it.

### US-025 — Close my shift and declare cash
**As a** counter agent, **I want** to close my shift with a closing cash declaration and summary, **so that** my accountability for the day is clear.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-039 |
| AC ref | AC-13 |
| Decision | O-09 |

**Acceptance criteria**
- **Given** an active shift, **when** I close it, **then** the system summarizes tickets, gross collections by method, refunds, voids, corrections, exceptions, and opening/closing float.
- **Given** the declared closing cash differs from the expected total, **when** I submit, **then** a variance is recorded for supervisor verification.
- **Given** unresolved exceptions exist, **when** I close, **then** they are carried forward and visible to the supervisor.

### US-026 — Operate in read-only mode during an outage
**As a** counter agent, **I want** the counter to switch to read-only mode when inventory is unreachable, **so that** I do not create an offline sale that conflicts with online inventory.

| Field | Value |
|---|---|
| Status | [C] |
| Priority | Must |
| Requirement | FR-037 |
| AC ref | AC-14 |
| Decision | O-14 |

**Acceptance criteria**
- **Given** shared inventory cannot be reached, **when** I attempt any inventory-changing action, **then** new holds, sales, confirmations, cancellations, and seat changes are blocked.
- **Given** read-only mode is active, **when** I view already-available data, **then** I may see it only where it is safe to display.
- **Given** read-only mode is active, **when** a customer asks to buy, **then** no handwritten or offline ticket is issued and the approved manual guidance is followed.
- **Given** connectivity returns, **when** the counter resumes, **then** unresolved cases are reconciled before normal selling continues.

### US-027 — Review my own shift activity
**As a** counter agent, **I want** to review the sales and exceptions in my shift, **so that** I can correct mistakes before closing.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-039, FR-049 |
| AC ref | AC-26 |
| Decision | O-09, O-22 |

**Acceptance criteria**
- **Given** my active or recent shift, **when** I open the summary, **then** I see only my shift's tickets, payments, refunds, and exceptions.
- **Given** another agent's shift, **when** I attempt to view it, **then** I am denied unless my role permits it.
- **Given** a discrepancy is visible, **when** I open the item, **then** I can see the related ticket or payment reference.

---

## 5. Epic D — Counter Supervision

### US-028 — Monitor counter sales and exceptions
**As a** counter supervisor, **I want** to monitor sales, refunds, reprints, and exceptions across my counter, **so that** I can catch problems early.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-049, FR-050 |
| AC ref | AC-24, AC-26 |
| Decision | O-08, O-22 |

**Acceptance criteria**
- **Given** I supervise a counter, **when** I open the monitor, **then** I see that counter's sales, refunds, voids, reprints, and open exceptions.
- **Given** an exception requires approval, **when** I open it, **then** I see the original transaction, reason, agent, and time.
- **Given** I open a counter outside my scope, **when** I request it, **then** access is denied server-side.

### US-029 — Approve refunds, voids, and corrections within limits
**As a** counter supervisor, **I want** to approve permitted exceptions within my limit, **so that** customer issues are resolved without escalating every case.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-036, FR-038, FR-050 |
| AC ref | AC-17, AC-24 |
| Decision | O-06, O-08 |

**Acceptance criteria**
- **Given** a request within my approved limit, **when** I approve it with a reason, **then** it is applied and audited.
- **Given** a request above my limit, **when** I attempt approval, **then** the system blocks me and routes it to a higher authority.
- **Given** I approve my own sale where self-approval is not permitted, **when** I attempt it, **then** the system denies it.
- **Given** an approval is applied, **when** the shift closes, **then** the approval appears with approver identity and reason.

### US-030 — Verify shift close and cash variance
**As a** counter supervisor, **I want** to verify shift close and cash variance, **so that** counter money is accounted for before the next shift.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-039 |
| AC ref | AC-13, AC-17 |
| Decision | O-09 |

**Acceptance criteria**
- **Given** an agent has closed a shift, **when** I review it, **then** I see expected versus declared cash, method totals, refunds, voids, and exceptions.
- **Given** a variance exists, **when** I verify it, **then** I must record a reason and the verification is audited.
- **Given** the shift is verified, **when** it is closed for the day, **then** it cannot be edited without an audited correction.

### US-031 — Extend a hold (proposed, restricted)
**As a** counter supervisor, **I want** a short, reason-coded hold extension, **so that** a genuine customer at the counter is not lost to a timer without opening the door to abuse.

| Field | Value |
|---|---|
| Status | [O] |
| Priority | Could |
| Requirement | FR-018, FR-019 |
| AC ref | AC-08 |
| Decision | O-04 |

**Acceptance criteria**
- **Given** the approved extension policy, **when** I extend a hold with a reason, **then** the extension is bounded, recorded, and attributed to me.
- **Given** no extension policy is approved, **when** the story is requested, **then** it is not implemented.
- **Given** an extension would overlap a newer reservation, **when** it is attempted, **then** it is rejected; a late payment never overrides a newer reservation.

> Stage 01 lists "supervisor-only, short, reason-coded" as a **suggested starting point only, not approved**.

---

## 6. Epic E — Operations and Master Data

### US-032 — Manage routes and ordered stops
**As an** operations manager, **I want** to maintain routes with an ordered stop sequence, **so that** valid segments and correct trips can be offered.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-002, FR-004 |
| AC ref | AC-03, AC-22 |
| Decision | O-02 |

**Acceptance criteria**
- **Given** a route, **when** I add or reorder stops, **then** the system validates a complete ordered sequence and rejects duplicates.
- **Given** a return direction is required, **when** I configure it, **then** it exists as a separate direction-specific route.
- **Given** the route is already used by trips with sales, **when** I attempt a structural change, **then** the system requires the controlled-change path and does not silently invalidate tickets.

### US-033 — Manage stop names, aliases, and official spelling
**As an** operations manager, **I want** configurable stop names and aliases, **so that** the correct official name is displayed without hard-coding.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-003 |
| AC ref | AC-01 |
| Decision | O-01 |

**Acceptance criteria**
- **Given** the official name for Bhanga/Vagga is confirmed, **when** I set it, **then** the display name updates across search, seat map, and ticket.
- **Given** aliases exist, **when** a passenger searches a valid alias, **then** the correct stop is resolved without creating a duplicate stop.
- **Given** a renamed stop, **when** an existing ticket is viewed, **then** it remains valid and understandable.

### US-034 — Manage buses and seat layouts
**As an** operations manager, **I want** to maintain buses and their physical seat layouts, **so that** sold seats match the real vehicle.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-005 |
| AC ref | AC-22 |
| Decision | O-20 |

**Acceptance criteria**
- **Given** a bus, **when** I define its layout, **then** the capacity and seat identifiers match the physical vehicle.
- **Given** a layout change on a bus with existing sales, **when** I attempt it, **then** the controlled-change workflow is required and affected passengers can be identified.
- **Given** a layout is invalid or duplicated, **when** I save, **then** the system rejects it.

### US-035 — Create and publish dated trips
**As an** operations manager, **I want** to create and publish dated trips with route, bus, and departure time, **so that** passengers can book the right departure.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-008 |
| AC ref | AC-21 |
| Decision | O-13 |

**Acceptance criteria**
- **Given** valid route, bus, date, and time, **when** I publish a trip, **then** it becomes bookable for its valid segments.
- **Given** an unpublished trip, **when** a passenger searches, **then** the trip does not appear.
- **Given** a published trip with sales, **when** I unpublish it, **then** the system requires the controlled-change path and existing tickets are not silently invalidated.

> Schedule templates and recurrence are **not confirmed**; do not assume automatic generation.

### US-036 — Manage trip operational status
**As an** operations manager, **I want** to move a trip through defined operational statuses, **so that** sales and boarding behavior match reality.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-009 |
| AC ref | AC-21 |
| Decision | O-12, O-21 |

**Acceptance criteria**
- **Given** an approved status set, **when** I change status, **then** only valid transitions are allowed and each change is audited.
- **Given** a trip is marked departed or cancelled, **when** a new sale is attempted, **then** the system blocks it.
- **Given** a status change affects confirmed passengers, **when** it is applied, **then** affected bookings are identified.

> The exact operational status set is to be finalized; this story does not invent one.

### US-037 — Handle a trip cancellation or disruption
**As an** operations manager, **I want** to cancel or disrupt a trip and remediate affected passengers, **so that** customers are not stranded or misinformed.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-011, FR-048 |
| AC ref | AC-21 |
| Decision | O-21 |

**Acceptance criteria**
- **Given** a trip must be cancelled, **when** I confirm cancellation, **then** new sales and holds stop and holds are released.
- **Given** confirmed bookings exist, **when** the trip is cancelled, **then** affected passengers are identified by segment and notified.
- **Given** remediation is required, **when** it is processed, **then** refund or rebooking follows the approved policy and is audited.
- **Given** a bus replacement rather than cancellation, **when** it is applied, **then** the controlled passenger-handling plan is used.

### US-038 — View a trip manifest by seat and segment
**As an** operations manager, **I want** a manifest listing confirmed passengers by seat and segment, **so that** boarding and capacity can be managed.

| Field | Value |
|---|---|
| Status | [O] |
| Priority | Should |
| Requirement | FR-012 |
| AC ref | AC-26 |
| Decision | O-12 |

**Acceptance criteria**
- **Given** a trip with confirmed bookings, **when** I open the manifest, **then** I see each passenger's seat, origin, destination, and booking reference.
- **Given** a seat is sold for two adjacent segments, **when** I view the manifest, **then** both passengers are visible with their respective intervals.
- **Given** boarding validation is not approved for MVP, **when** the manifest is produced, **then** it does not imply a boarding-scan feature.

---

## 7. Epic F — Finance and Customer Support

### US-039 — Reconcile online settlements
**As a** finance officer, **I want** to reconcile online provider settlements against confirmed bookings, **so that** revenue is accurate and gaps are visible.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-045, FR-047, FR-049 |
| AC ref | AC-26 |
| Decision | O-05, O-22 |

**Acceptance criteria**
- **Given** a settlement batch, **when** I reconcile it, **then** confirmed bookings, refunds, and provider references can be matched.
- **Given** a paid-but-unconfirmed or confirmed-without-payment case, **when** I review it, **then** it appears in the exception queue with its references.
- **Given** a duplicate provider callback, **when** it is reconciled, **then** it does not appear as duplicate revenue.

### US-040 — Reconcile counter collections
**As a** finance officer, **I want** to reconcile counter collections by shift and method, **so that** cash, card, and mobile money are separately accountable.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-039, FR-049 |
| AC ref | AC-13, AC-26 |
| Decision | O-09, O-22 |

**Acceptance criteria**
- **Given** verified shifts, **when** I reconcile a period, **then** gross collections are separated by method and counter.
- **Given** a variance or unresolved exception, **when** I review the period, **then** it remains visible and is not netted away silently.
- **Given** a refund was issued in cash, **when** I reconcile, **then** it reduces the correct counter's cash total.

### US-041 — Verify and approve refunds
**As a** finance officer, **I want** to verify and approve refunds within policy, **so that** passengers are repaid correctly and fraud is controlled.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-046, FR-047 |
| AC ref | AC-18 |
| Decision | O-06, O-08 |

**Acceptance criteria**
- **Given** a refund request with the approved details, **when** I verify it, **then** the amount and method match the approved policy and original payment.
- **Given** a refund above my authority, **when** I attempt approval, **then** the system blocks it and requires a higher approver.
- **Given** a refund fails at the provider, **when** the failure is recorded, **then** it is marked failed, alerted, and retried per policy.
- **Given** a refund completes, **when** I review it, **then** the passenger notification status and reconciliation entry are visible.

### US-042 — Review duplicate-payment and exception report
**As a** finance officer, **I want** a report of duplicate payments and unresolved exceptions, **so that** financial leakage is found and corrected.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-047, FR-049 |
| AC ref | AC-17, AC-26 |
| Decision | O-08, O-14, O-22 |

**Acceptance criteria**
- **Given** duplicate payments or unresolved cash exceptions exist, **when** I open the report, **then** each case shows booking, payment, counter, agent, and status.
- **Given** a case is corrected, **when** I refresh the report, **then** the original is still traceable and the correction is visible.
- **Given** no exceptions exist, **when** I open the report, **then** the empty state is explicit.

### US-043 — Look up a booking for support
**As a** customer support agent, **I want** to look up a booking by approved identifiers, **so that** I can answer passenger questions accurately.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-028 |
| AC ref | AC-11 |
| Decision | O-07, O-15 |

**Acceptance criteria**
- **Given** a PNR or approved identifier, **when** I search, **then** I see booking status, journey, payment, and refund status within my permission scope.
- **Given** I search without a valid identifier, **when** I submit, **then** the system does not return a bulk list of passengers.
- **Given** I view sensitive passenger data, **when** access occurs, **then** the access is logged.

### US-044 — Record a complaint
**As a** customer support agent, **I want** to record a complaint linked to a booking, **so that** recurring issues can be tracked and resolved.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Could |
| Requirement | FR-050 |
| AC ref | AC-24 |
| Decision | O-22 |

**Acceptance criteria**
- **Given** a booking and a complaint description, **when** I save it, **then** it is linked to the booking and attributed to me.
- **Given** a complaint is updated, **when** the change is saved, **then** the history is retained.
- **Given** I lack support authority, **when** I attempt to record or view complaints, **then** access is denied server-side.

### US-045 — Assist cancellation within policy
**As a** customer support agent, **I want** to assist a cancellation only within approved policy, **so that** I help passengers without bypassing financial controls.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-029, FR-036 |
| AC ref | AC-18 |
| Decision | O-06, O-08 |

**Acceptance criteria**
- **Given** the passenger requests help inside the approved window, **when** I submit the cancellation, **then** it follows the same policy and audit path as a passenger or counter cancellation.
- **Given** the request exceeds my authority, **when** I attempt it, **then** it routes to an approver.
- **Given** I complete an assisted cancellation, **when** it is audited, **then** my identity is recorded as the actor.

---

## 8. Epic G — Security and Administration

### US-046 — Enforce server-side permissions
**As an** administrator, **I want** every protected action authorized on the server, **so that** a hidden or manipulated UI control cannot grant access.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-051, FR-052 |
| AC ref | AC-23 |
| Decision | O-08 |

**Acceptance criteria**
- **Given** a user without permission, **when** the action is requested directly against the server, **then** it is denied.
- **Given** a valid session, **when** the user acts outside their role, **then** identity alone does not authorize the action.
- **Given** a counter action, **when** it is authorized, **then** counter, shift, and agent context come from trusted server-side data.

### US-047 — Manage users, roles, and permissions
**As an** administrator, **I want** to manage users, roles, and permissions, **so that** staff have only the access they need.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-007 |
| AC ref | AC-23 |
| Decision | O-08, O-15 |

**Acceptance criteria**
- **Given** a new staff member, **when** I assign a role and counter, **then** their access matches that role and assignment.
- **Given** a staff member leaves, **when** I deactivate the account, **then** existing sessions are no longer able to perform protected actions.
- **Given** a permission change, **when** it is saved, **then** it is audited with actor, time, and before/after.

### US-048 — Maintain the segment fare table
**As an** administrator, **I want** to maintain fares for valid origin–destination pairs, **so that** every sellable segment has an approved price.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-040, FR-043, FR-044 |
| AC ref | AC-20 |
| Decision | O-03, O-19, O-24 |

**Acceptance criteria**
- **Given** the approved fare method, **when** I save a fare for a valid pair, **then** it becomes available from the approved effective date.
- **Given** a valid pair with no fare, **when** a passenger searches, **then** the trip is not offered for that pair and the gap is reported.
- **Given** a fare change, **when** it is saved, **then** existing bookings keep their snapshots and the change is audited.
- **Given** an invalid reverse or same-stop pair, **when** I attempt to create a fare, **then** the system rejects it.

### US-049 — Configure counters, reason codes, and policy settings
**As an** administrator, **I want** to configure counters, reason codes, and approved policy settings, **so that** operational rules are consistent and auditable.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-001, FR-006, FR-050 |
| AC ref | AC-24 |
| Decision | O-08, O-09, O-14 |

**Acceptance criteria**
- **Given** a new counter, **when** I create it and assign agents, **then** counter context is available to their sessions.
- **Given** reason codes are required for refunds, voids, corrections, and reprints, **when** an action is taken, **then** a valid code is mandatory.
- **Given** a policy setting changes, **when** it is saved, **then** the change is audited and applies only from the approved point.

---

## 9. Epic H — Shared Inventory Engine

### US-050 — Compute segment availability authoritatively
**As the** system, **I want** to compute availability from active holds and confirmed bookings whose intervals overlap the requested segment, **so that** every channel receives the same truthful answer.

| Field | Value |
|---|---|
| Status | [C] |
| Priority | Must |
| Requirement | FR-016, FR-017 |
| AC ref | AC-04, AC-05, AC-06 |
| Decision | — |

**Acceptance criteria**
- **Given** a trip, seat, and requested interval `[origin, destination)`, **when** availability is computed, **then** the result considers all active holds and confirmed bookings for that trip and seat.
- **Given** intervals `[0,1)` and `[1,4)`, **when** compared, **then** they do not overlap and the seat is available for the second interval.
- **Given** intervals `[0,2)` and `[1,3)`, **when** compared, **then** they overlap and the seat is unavailable for the second interval.
- **Given** a full-route interval `[0,4)`, **when** compared with any shorter interval, **then** it overlaps every shorter interval on that seat and trip.
- **Given** a zero-length or reverse interval, **when** submitted, **then** it is rejected as invalid.

### US-051 — Create a hold atomically with the overlap check
**As the** system, **I want** hold creation and overlap checking to be one safe server-side operation, **so that** two simultaneous requests cannot both hold an overlapping segment.

| Field | Value |
|---|---|
| Status | [C] |
| Priority | Must |
| Requirement | FR-018, FR-023 |
| AC ref | AC-06, AC-07 |
| Decision | O-04 |

**Acceptance criteria**
- **Given** two concurrent hold requests for overlapping intervals on the same seat and trip, **when** both are processed, **then** exactly one succeeds and the other receives a conflict.
- **Given** an online and a counter request for the same seat and segment, **when** both arrive together, **then** exactly one wins.
- **Given** a duplicate retry of the same hold request, **when** it is processed, **then** it does not create a second conflicting hold for the same owner.
- **Given** the inventory state cannot be verified, **when** a hold is requested, **then** the request fails closed.

### US-052 — Confirm atomically with ownership and overlap validation
**As the** system, **I want** confirmation to validate hold ownership, expiry, trip status, payment, and absence of overlap in one atomic step, **so that** payment success never produces an invalid ticket.

| Field | Value |
|---|---|
| Status | [C] |
| Priority | Must |
| Requirement | FR-019, FR-020, FR-021 |
| AC ref | AC-08, AC-09, AC-10 |
| Decision | O-04 |

**Acceptance criteria**
- **Given** successful payment and a valid owned hold with no overlap, **when** confirmation runs, **then** the booking becomes confirmed exactly once and a ticket is issued.
- **Given** payment succeeded but the hold is expired, unowned, or the trip is no longer sellable, **when** confirmation runs, **then** no ticket is issued and refund/reconciliation starts.
- **Given** duplicate confirmation requests or duplicate payment callbacks, **when** processed, **then** exactly one confirmed booking and one ticket exist.
- **Given** confirmation is temporarily unavailable, **when** payment already succeeded, **then** the booking remains "payment received / confirmation pending" and is reconciled without duplication.
- **Given** any segment's confirmed occupancy, **when** calculated, **then** it never exceeds the bus's physical seat capacity.

---

## 10. Epic I — Reporting, Audit, and Notifications

### US-053 — View trip and segment occupancy
**As an** operations manager, **I want** trip and segment occupancy, **so that** I can see where capacity is used and where demand is unmet.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-049 |
| AC ref | AC-26 |
| Decision | O-22 |

**Acceptance criteria**
- **Given** confirmed bookings, **when** I open occupancy, **then** I can view occupancy by trip and by segment.
- **Given** a seat sold for two adjacent segments, **when** occupancy is calculated, **then** it is counted for each segment it actually occupies, not as two whole-trip seats.
- **Given** a cancelled booking, **when** occupancy is recalculated, **then** the cancelled interval is no longer counted.

### US-054 — View a fare snapshot report
**As a** finance officer, **I want** a fare snapshot report, **so that** I can verify what was charged at booking time regardless of later fare changes.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Should |
| Requirement | FR-041, FR-049 |
| AC ref | AC-19, AC-26 |
| Decision | O-03, O-19, O-22 |

**Acceptance criteria**
- **Given** confirmed bookings, **when** I open the report, **then** each booking shows its booked fare snapshot and segment.
- **Given** a fare table change, **when** I compare the report with the current table, **then** historical snapshots are unchanged.
- **Given** a refund calculation, **when** I review it, **then** I can see which fare basis was used.

### US-055 — Review an immutable audit log
**As an** administrator, **I want** to review an immutable audit log of sensitive actions, **so that** disputes and investigations can be resolved with evidence.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-050 |
| AC ref | AC-24 |
| Decision | O-15 |

**Acceptance criteria**
- **Given** a sensitive action such as a refund, void, correction, reprint, discount override, or trip cancellation, **when** it occurs, **then** an audit record captures actor, role, counter/device, action, time, reason, and affected records.
- **Given** an audit record exists, **when** anyone attempts to edit or delete it, **then** the system prevents it.
- **Given** I review audit history, **when** I filter by booking, payment, or counter, **then** the related sequence is reconstructable.

### US-056 — Recover from notification failure
**As a** passenger, **I want** to obtain my ticket even if the confirmation message never arrives, **so that** a delivery problem does not cost me my booking.

| Field | Value |
|---|---|
| Status | [P] |
| Priority | Must |
| Requirement | FR-031 |
| AC ref | AC-25 |
| Decision | O-10, O-17 |

**Acceptance criteria**
- **Given** a confirmed booking and a failed notification, **when** I return to the confirmation screen, **then** the ticket is still available.
- **Given** I return later, **when** I retrieve by PNR and approved verification, **then** I can access the ticket.
- **Given** notification failure, **when** operations review it, **then** the failure is visible for retry or manual follow-up.

### US-057 — Export report data
**As a** finance or operations user, **I want** to export approved report data, **so that** I can reconcile and analyze outside the app.

| Field | Value |
|---|---|
| Status | [O] |
| Priority | Could |
| Requirement | FR-049 |
| AC ref | AC-26 |
| Decision | O-22 |

**Acceptance criteria**
- **Given** an approved export format, **when** I export a report, **then** the data matches the on-screen totals.
- **Given** I lack export permission, **when** I request an export, **then** the server denies it.
- **Given** exported data contains passenger details, **when** it is produced, **then** it follows the approved privacy rules.

> Export formats, retention, and access rules are **not confirmed** (**O-15**, **O-22**).

### US-058 — Deny and audit unauthorized attempts
**As an** administrator, **I want** unauthorized attempts to be denied and recorded, **so that** privilege abuse and probing are detectable.

| Field | Value |
|---|---|
| Status | [C derived] |
| Priority | Must |
| Requirement | FR-051, FR-053 |
| AC ref | AC-23, AC-24 |
| Decision | O-08, O-15 |

**Acceptance criteria**
- **Given** a request for an action the user is not permitted to perform, **when** it reaches the server, **then** it is denied and no state change occurs.
- **Given** a repeated or suspicious unauthorized attempt, **when** it is detected, **then** it is recorded with actor, time, target, and outcome where approved.
- **Given** a denied attempt, **when** the user retries through a permitted path, **then** legitimate work is not blocked.

---

## 11. Cross-Cutting Story Rules

These apply to **every** story above and are not separate deliverables.

| Rule | Applies to | Source |
|---|---|---|
| Payment success never confirms a booking by itself. | US-008, US-020, US-052 | D-05 |
| One shared inventory; no channel quotas. | US-004, US-017, US-050 to US-052 | D-03 |
| No intentional overbooking. | US-050 to US-052 | D-04 |
| No offline counter selling; read-only outage only. | US-026 | D-06 |
| Segment-based fare and availability, not whole-trip only. | US-003 to US-005, US-014, US-050 | D-01 |
| Server-side authorization for every protected action. | US-046, US-058 | D-08 |
| Sensitive actions require reason code and audit event. | US-022, US-023, US-024, US-029, US-055 | Stage 01 §9 |
| Fare and availability decisions are never made by the UI. | US-004, US-017, US-050 | Stage 01 §7 |

---

## 12. Definition of Ready

A story is ready for implementation only when:

1. Its status is `[C]`, or it is `[P]` and has been explicitly approved.
2. Every referenced O-item that can change its behavior is resolved or explicitly deferred with a written decision.
3. Its acceptance criteria are testable and agreed.
4. Required data fields and reason codes are approved where the story depends on them.
5. The relevant FR and AC in the PRD are up to date.

## 13. Definition of Done

A story is done only when:

1. All acceptance criteria pass, including the negative and concurrency cases.
2. Business rules are enforced server-side, not only in the UI.
3. Sensitive actions emit an immutable audit event.
4. Inventory-changing operations are atomic and fail closed.
5. Idempotency is demonstrated for payment and confirmation paths.
6. The relevant tests include at least one online-vs-counter concurrency case where inventory is involved.
7. Documentation and the traceability table below are updated.

---

## 14. Traceability Summary

| Requirement area | Stories | PRD acceptance criteria |
|---|---|---|
| Search and segment validation | US-001 – US-003 | AC-01 – AC-03 |
| Segment inventory and holds | US-004, US-005, US-050 – US-052 | AC-04 – AC-10 |
| Passenger booking and ticketing | US-006 – US-014 | AC-08 – AC-12 |
| Counter sales and shift | US-015 – US-027 | AC-13 – AC-17 |
| Supervision | US-028 – US-031 | AC-13, AC-17, AC-24 |
| Operations and master data | US-032 – US-038 | AC-21, AC-22 |
| Finance and support | US-039 – US-045 | AC-18, AC-26 |
| Security and administration | US-046 – US-049 | AC-23, AC-24 |
| Reporting, audit, notifications | US-053 – US-058 | AC-24 – AC-26 |
| Fares | US-003, US-014, US-048, US-054 | AC-19, AC-20 |

## 15. Stories Awaiting Decision

| Story | Blocking decision(s) | Why it cannot be finalized yet |
|---|---|---|
| US-006, US-019, US-043 | O-07 | Minimum passenger fields and guest checkout are undefined. |
| US-007, US-014, US-048, US-054 | O-03, O-19, O-24 | Fare method, effective dates, categories, fees, and discounts are undefined. |
| US-005, US-008, US-018, US-031, US-051, US-052 | O-04 | Hold duration, grace, and extension authority are undefined. |
| US-008, US-020 | O-05 | Online provider and counter payment methods are undefined. |
| US-010, US-023, US-041, US-045 | O-06, O-08 | Cancellation/refund policy and approval limits are undefined. |
| US-015, US-016, US-025, US-030, US-040, US-049 | O-09 | Counter ownership, shift, and cash model are undefined. |
| US-009, US-012, US-021, US-056 | O-10, O-17 | Ticket format, notification channels, and failure fallback are undefined. |
| US-022 | O-08, O-18 | Reprint authority and lookup scope are undefined. |
| US-026 | O-14 | Manual outage procedure and cash-exception remediation are undefined. |
| US-038 | O-12 | Manifest and boarding validation MVP status is undefined. |
| US-037 | O-21 | Trip cancellation/disruption policy is undefined. |
| US-034, US-032 | O-20 | Bus replacement and seat-layout change handling are undefined. |
| US-003, US-035 | O-13 | Scale and schedule model are undefined. |
| US-057, US-053, US-054, US-042 | O-22 | Report catalogue, filters, and exports are undefined. |
| US-001, US-033 | O-01, O-02 | Official stop naming and return-direction requirement are undefined. |
| US-043, US-047, US-055, US-057, US-058 | O-15 | Retention, privacy, compliance, and audit access are undefined. |
