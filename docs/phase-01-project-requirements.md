# Shadhin Bus Ticket — Phase 01 Project Requirements

## Product Requirements Document (PRD) v1.0 — Finalized

| Field | Value |
|---|---|
| Project | Shadhin Bus Ticket |
| Document | Phase 01 — Project Requirements (PRD) |
| Version | 1.0 |
| Status | **Finalized Phase 01 specification — approved** |
| Date | 19 December 2026 |
| Phase status | Phase 01 complete. Phase 02 has **not** been started by this document. |
| Scope | One bus company, online passenger booking, multiple physical ticket counters, segment-based seat inventory |

> This document records the finalized Phase 01 decisions only. It does not define application code, a detailed database schema, API contracts, or a detailed system design. Those belong to later phases.

### How to read this document

| Label | Meaning |
|---|---|
| **Confirmed** | Approved in Phase 01. Must not be reinterpreted or weakened by later design work. |
| **Confirmed (derived)** | A direct, necessary consequence of a confirmed decision. |
| **Proposed** | Recommended in source material, but **not** approved as a Phase 01 policy. Values may change before implementation. |
| **Future possibility** | Not part of the MVP. It may be considered later only through a new approved decision. |
| **Not specified / Open** | No decision was recorded in the Phase 01 approval instruction or the inspected Phase 01 baseline. This PRD deliberately does not invent a value. |

### Source precedence and superseded decision

1. The Phase 01 approval decisions for this document — both directional routes, the daily schedule of two trips per direction (Morning and Afternoon, four trips in total), the 45-seat bus structure, and Future Dynamic Trip Management as a future possibility.
2. The Stage 01 v0.4 revised baseline (`Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx`), decisions D-01 (revised) to D-08.
3. The earlier v0.3 discovery draft is **historical only**. Where it conflicts with v0.4, v0.4 wins.
4. Later working drafts found in repository history (`02-Product-Requirements-Document.md`, `05-System-Architecture.md`, `08-MongoDB-Database-Design.md`, UI/UX drafts) were used only to preserve consistent Phase 01 terminology and initial catalogue items. Anything in those drafts that goes beyond a Phase 01 decision is labelled **Proposed** in this PRD, not Confirmed.

> **Superseded decision (do not implement):** the v0.3 rule "through-tickets only, one seat per trip, no segment-based seat resale" is retired. The confirmed model is segment-based booking: a passenger selects a boarding stop and a destination stop, the fare follows that segment, and the same physical seat may be sold again for a later, non-overlapping segment on the same trip.

### Inspection note

At the time of writing, the working tree contained only a minimal, pre-existing `api/` TypeScript/Express skeleton and no `docs/` folder; earlier documentation was present in repository history (`HEAD`) as unstaged deletions. The Phase 01 baseline was therefore read from repository history to preserve approved decisions. No deleted file was restored and no application code was created or modified for this document.

---

## 1. Project Overview and Objectives

### 1.1 Overview

Shadhin Bus Ticket is a ticketing and operations platform for a **single bus company** that sells tickets through two channels:

- **Online** — passenger self-service booking.
- **Physical counters** — agent-assisted selling at multiple company counters.

Both channels use **one authoritative seat inventory**, **one fare rulebook**, and **one booking lifecycle**. The product is therefore one ticketing platform with two sales front-ends, plus the back-office functions needed to run routes, trips, buses, fares, counters, shifts, refunds, reconciliation, and reporting.

The company operates a route between **Mirpur-12** and **Vagga (Bhanga)** in both directions, with separate Morning and Afternoon trips in each direction (four trips per day in total), using 45-seat buses and segment-based booking.

The project is a portfolio project, but its workflows and controls are specified to behave like a realistic single-company ticketing operation.

### 1.2 Problem statement

A seat on a trip can be used by different passengers on different, non-overlapping portions of the same journey. The system must therefore solve a harder problem than simple seat counting:

- one authoritative inventory shared by every channel, so the same seat can never be confirmed twice for overlapping travel;
- segment-based seat availability and segment fares;
- prevention of overlapping segment sales on the same seat and trip, including simultaneous online and counter demand;
- accurate counter cash and shift accountability;
- reliable payment, ticket issuance, cancellation, and reconciliation;
- safe behaviour when trips, buses, or connectivity fail.

### 1.3 Objectives

| ID | Objective | Expected outcome / success measure |
|---|---|---|
| BO-01 | Prevent overlapping seat sales | Zero confirmed bookings for overlapping journey segments on the same seat and trip. |
| BO-02 | Support segment-based travel | Passengers can select any valid forward origin–destination pair on a direction; the fare follows the selected segment. |
| BO-03 | Unify sales channels | Online and all counters read and reserve from one live, pooled inventory. |
| BO-04 | Improve counter accountability | Every sale, refund, void, correction, reprint, and shift is linked to agent, counter, and audit history. |
| BO-05 | Make booking reliable | A ticket is issued only after payment succeeds **and** atomic reservation validation passes. |
| BO-06 | Give management visibility | Trip and segment occupancy, sales, refunds, and counter activity can be reviewed. |
| BO-07 | Fail safely | If inventory cannot be verified, the system refuses new sales rather than risk a double sale. |

### 1.4 Key definitions

| Term | Definition |
|---|---|
| Route (direction-specific) | An ordered set of stops operated in one direction. Direction A and Direction B are separately configured routes. |
| Stop | A boarding or alighting point on a route. Intermediate stops are real boarding/alighting points. |
| Segment | The portion of a route between a passenger's selected origin and destination stops. |
| Valid segment | Distinct origin and destination stops on the same direction-specific route, with the origin occurring before the destination. |
| Trip | A specific bus departure on a travel date, in one direction, using one bus and one seat layout. |
| Segment fare | The fare charged for the selected origin–destination pair, not automatically the full route. |
| Seat hold | A temporary, exclusive reservation of one seat for one trip and one journey segment. |
| Overlap | Two journey segments share any travel portion between consecutive stops (see Section 8). |
| Pooled inventory | One shared seat inventory for online and all counters, with no channel quotas. |
| PNR | The unique booking reference used to retrieve and verify a booking. |
| Read-only outage mode | Counter mode when live inventory cannot be reached; no new sales or inventory changes. |
| Dynamic trip management | Future possibility (Section 5): authorised staff create and change dated trips dynamically instead of relying only on the fixed daily pattern. |

---

## 2. Confirmed Business Requirements

### 2.1 Confirmed decisions

| ID | Confirmed decision | Implication |
|---|---|---|
| D-01 (revised) | **Segment-based journeys.** Passengers select any valid forward origin and destination from the configured stops of a direction. | Fare and seat availability are calculated for the selected segment. The previous full-route, through-ticket-only rule is retired. |
| D-02 | **One bus company** with multiple physical counters and online passenger booking. | One company, one brand, one fare rulebook; multiple counter locations and users. |
| D-03 | **Seat inventory is fully pooled** across online and counters. No channel quotas. | All channels compete for the same inventory, first come, first served. |
| D-04 | **No intentional overbooking in MVP.** | Confirmed occupancy for any segment must never exceed the bus's physical capacity (45 seats). |
| D-05 | **Booking lifecycle is hold → pay → confirm.** | Payment success alone never confirms a ticket. Confirmation requires atomic validation of hold ownership, expiry policy, trip status, and absence of segment overlap. |
| D-06 | **No offline counter selling in MVP.** | If shared inventory cannot be reached, the counter stops selling and switches to read-only mode. Existing confirmed tickets remain valid. |
| D-07 | **MongoDB is the database.** | Concurrency and atomicity design must be validated against MongoDB's capabilities in the later architecture phase. |
| D-08 | **shadcn/ui** for interface components and **Better Auth** for authentication, with application-level RBAC. | Better Auth handles identity and sessions. Application authorisation and role checks remain the product's responsibility. |
| P01-01 | **Both directional routes** are in scope: Mirpur-12 → Vagga (Bhanga) and Vagga (Bhanga) → Mirpur-12 (Section 3). | Reverse-direction travel uses trips of the opposite direction; it is not a reverse segment on the wrong direction's trip. |
| P01-02 | **Daily schedule: two trips per direction** — one Morning trip and one Afternoon trip — **four trips per day in total** (Section 4). | The fixed daily pattern is the Phase 01 baseline. Exact clock times are not specified in the inspected sources (see Section 4.2). |
| P01-03 | **Bus capacity is 45 seats** (Section 6). | Every sellable bus/trip layout is a 45-seat structure unless a future approved change replaces it. |

### 2.2 Confirmed derived requirements

These follow directly from the decisions above and are equally binding:

- One authoritative inventory service. Neither the passenger UI nor the counter UI decides seat availability locally.
- Segment availability is evaluated per trip, per seat, and per requested segment.
- Hold creation and booking confirmation must atomically reject overlapping active holds or confirmed bookings for the same trip and seat.
- A fare must exist for every valid origin–destination pair offered for sale, and the backend fare quote is stored as a booking-time snapshot. Later fare changes must not alter an existing booking.
- Booking and payment operations must be idempotent under retries and duplicate callbacks; reconciliation is required for paid-but-unconfirmed and duplicate events.
- Cancellation releases only the cancelled journey interval, and only when the approved policy permits; it must not release another passenger's reservation.
- Fail closed: if inventory state cannot be verified, refuse the sale.
- Financial and inventory-sensitive actions are audit-logged (actor, role, counter/device, action, timestamp, reason, affected references).
- Route, trip, bus, or seat-layout changes after sales require controlled handling and audit; issued tickets must never be silently invalidated.

### 2.3 Explicitly not confirmed in Phase 01

The following items appear in source material only as proposals or open questions. This PRD records them as open; no value is approved here:

- Exact clock departure/arrival times for the Morning and Afternoon trips, and per-stop times.
- The physical arrangement (rows/columns) and seat-label scheme of the 45-seat layout.
- Fare amounts, fare method (configured pair fares vs. distance- or formula-based), discounts, passenger categories, fees, taxes/VAT, and rounding.
- Online payment provider(s) and supported counter payment methods.
- Hold durations, payment grace after hold expiry, and hold-extension authority. (Draft starting points in source material — online 10 minutes, counter 5 minutes, no grace initially — are **Proposed**, not approved.)
- Cancellation cutoffs, refund percentages/fees, refund method and timing.
- Guest checkout vs. mandatory passenger account, minimum passenger/contact fields, and maximum seats per booking.
- Ticket, QR, print, receipt, and notification formats and channels.
- Exact role authority limits (refund amounts, discount limits, void windows, cash-correction and reprint authority).
- Number of counters, counter ownership model, shift and cash-float rules.
- Exact localisation scope (language(s), numerals, currency display, time zone) — Bangla/English, BDT, and Asia/Dhaka appear in source material as *likely* requirements, not a finalized Phase 01 scope.
- Data retention, privacy, backup/DR targets, and compliance obligations.

---

## 3. Both Directional Routes and Stop Lists

The same five stops are served in both directions. Each direction is a separately configured, ordered route. Stop order is significant: a valid journey must start at an earlier stop and end at a later stop **within the same direction**.

### 3.1 Direction A — Mirpur-12 → Vagga (Bhanga)

| Sequence | Stop | Direction A index |
|---:|---|---:|
| 1 | Mirpur-12 | 0 |
| 2 | Mawa | 1 |
| 3 | Nowdoba | 2 |
| 4 | Pachchar | 3 |
| 5 | Vagga (Bhanga) | 4 |

Direction A route: **Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga)**

### 3.2 Direction B — Vagga (Bhanga) → Mirpur-12

| Sequence | Stop | Direction B index |
|---:|---|---:|
| 1 | Vagga (Bhanga) | 0 |
| 2 | Pachchar | 1 |
| 3 | Nowdoba | 2 |
| 4 | Mawa | 3 |
| 5 | Mirpur-12 | 4 |

Direction B route: **Vagga (Bhanga) → Pachchar → Nowdoba → Mawa → Mirpur-12**

### 3.3 Route rules

- Both directions serve the same five stops, in reverse order.
- Indexes above are **per direction**. Segment intervals (Section 8) are calculated within one direction's index sequence only.
- Stop names, aliases, and display spelling are configurable data, not hard-coded values. The baseline label used in this PRD is **"Vagga (Bhanga)"**, exactly as in the Stage 01 baseline; no different official display form is approved by this document.
- No additional stops are introduced by this PRD. Any future stop or sequence change is a controlled master-data change (see Sections 2.2 and 12).
- Intermediate stops are real boarding and alighting points. Every booking records the passenger's boarding stop and destination stop.

### 3.4 Valid origin–destination pairs

A passenger may select any forward pair within one direction. With five stops, each direction has ten valid pairs:

- **Direction A:** Mirpur-12→Mawa, Mirpur-12→Nowdoba, Mirpur-12→Pachchar, Mirpur-12→Vagga (Bhanga), Mawa→Nowdoba, Mawa→Pachchar, Mawa→Vagga (Bhanga), Nowdoba→Pachchar, Nowdoba→Vagga (Bhanga), Pachchar→Vagga (Bhanga).
- **Direction B:** Vagga (Bhanga)→Pachchar, Vagga (Bhanga)→Nowdoba, Vagga (Bhanga)→Mawa, Vagga (Bhanga)→Mirpur-12, Pachchar→Nowdoba, Pachchar→Mawa, Pachchar→Mirpur-12, Nowdoba→Mawa, Nowdoba→Mirpur-12, Mawa→Mirpur-12.

Invalid journeys:

- Origin and destination are the same stop.
- A reverse pair requested on the wrong direction (for example, Vagga (Bhanga)→Mawa on a Direction A trip). The passenger must instead use a Direction B trip.

---

## 4. Daily Trip Schedule

### 4.1 Confirmed daily schedule — four trips per day

| Daily trip | Direction | Schedule label | Trips on this direction per day |
|---|---|---|---:|
| 1 | Direction A (Mirpur-12 → Vagga (Bhanga)) | **Morning** | 1 of 2 |
| 2 | Direction A (Mirpur-12 → Vagga (Bhanga)) | **Afternoon** | 2 of 2 |
| 3 | Direction B (Vagga (Bhanga) → Mirpur-12) | **Morning** | 1 of 2 |
| 4 | Direction B (Vagga (Bhanga) → Mirpur-12) | **Afternoon** | 2 of 2 |

- **Total: 4 trips per day** — 2 trips per direction.
- Each trip is a specific, dated departure on one direction, assigned one bus (45 seats) and one seat layout, and selling every valid segment of that direction.
- Search results list only trips that serve the passenger's selected segment on the requested date.

### 4.2 What is not specified

- **Exact clock times are not recorded here.** Neither the Phase 01 approval instruction for this PRD nor the inspected Stage 01 baseline states the Morning and Afternoon departure times, journey duration, or per-stop times. This PRD therefore does not state any clock time, and no time from illustrative examples in later drafts may be treated as the approved schedule.
- How dated trips are created from the daily pattern (manual creation vs. generated occurrences) is part of trip management: the fixed pattern above is the baseline, and dynamic creation is a future possibility (Section 5). The exact creation mechanism is not a finalized Phase 01 requirement beyond "a trip is a dated departure".

> The Morning/Afternoon clock times must be confirmed by the product owner before schedule implementation. Until then, times must not be assumed from this document or from example screens in earlier drafts.

---

## 5. Future Dynamic Trip Management

> **Status: Future possibility — not an MVP commitment.** This section describes an approved *direction for future consideration*, not a Phase 01 MVP requirement. Nothing in this section changes the fixed baseline schedule in Section 4 until a future decision explicitly approves it.

### 5.1 Concept

Today's baseline is a fixed pattern: two trips per direction per day (Morning and Afternoon). In future, Operations/Admin users may be able to manage trips **dynamically** — creating, publishing, changing, rescheduling, or cancelling dated trips through the back office instead of relying only on the fixed daily pattern. Examples of future dynamic operations include:

- adding an extra dated trip on a specific day, or removing a scheduled trip;
- changing a trip's departure time, bus assignment, or operational status;
- publishing or closing sales for a trip;
- handling a company-caused trip cancellation or disruption.

### 5.2 Rules that any future dynamic trip management must preserve

- The confirmed decisions in Section 2 still apply: segment-based booking, pooled inventory, no intentional overbooking, hold → pay → confirm, and no offline selling.
- A trip remains a dated departure on one direction, with one 45-seat bus/layout assignment, unless a future approved decision changes bus capacity.
- Changes after sales (route/stop order, bus, layout, departure time) require controlled handling and audit. Affected passengers must be identified; issued tickets must never be silently invalidated. The exact passenger-handling policy is **Open**.
- Fare snapshots on existing bookings are unaffected by later fare or trip changes.
- Every dynamic change is made by an authorised role (Section 9) and audit-logged with a reason.

### 5.3 Explicitly distinct from dynamic pricing

Dynamic trip management concerns **which trips exist and when they depart**. It does **not** imply dynamic or AI pricing, which remains out of MVP scope (Section 13). No pricing algorithm is approved or implied by this section.

---

## 6. Bus and 45-Seat Structure

### 6.1 Confirmed structure

| Item | Phase 01 decision |
|---|---|
| Bus capacity | **45 seats per bus.** |
| Seat identity | Each of the 45 seats is an individually identified, sellable seat on the seat map. |
| Trip assignment | Each trip is assigned one bus and one 45-seat layout for that departure. |
| Capacity limit | Confirmed occupancy for any single segment of a trip must never exceed 45 (no intentional overbooking, D-04). |
| Segment reuse | The same seat may be sold for a later non-overlapping segment of the same trip after the previous passenger alights (Section 8). Reuse across non-overlapping segments does not increase occupancy on either segment. |

### 6.2 Seat layout rules

- A seat layout must match the physical bus. The layout is configured master data (buses and layouts are maintainable records), not hard-coded in the UI.
- A trip pins the layout version used for that departure, so later layout edits do not rewrite trips or bookings already sold against an earlier version.
- Changing a layout, or substituting a different bus, after sales requires a controlled passenger-handling plan and audit. Passengers must not be silently reassigned or invalidated. The detailed policy is **Open** (Section 2.3).
- The seat map must show availability **for the passenger's selected segment**, distinguishing at least: available for this segment, held, and unavailable for this segment. A seat may be available for one segment and unavailable for another on the same trip.

### 6.3 What is not specified

- **The physical arrangement of the 45 seats** (row/column configuration) and the seat-label scheme are **not specified** in the Phase 01 approval instruction or the inspected baseline. This PRD does not assume any arrangement (for example, it does not state a seats-per-row pattern), and illustrative 40-seat layouts in earlier drafts are not applicable to the confirmed 45-seat capacity.
- Bus fleet size, bus types, and registrations are not Phase 01 decisions. The system requirement is limited to maintaining bus identity, capacity (45), and a matching seat layout.

---

## 7. Online and Counter Booking System

Both channels sell from the same live inventory under the same rules. Neither channel holds its own seat quota.

### 7.1 Online passenger booking

1. **Search** — the passenger enters travel date, origin stop, destination stop, and passenger count.
2. **Validate the segment** — origin and destination must be distinct stops on the same direction, with origin before destination. Invalid pairs are rejected with a clear message.
3. **Compare trips** — the system lists only trips serving the selected segment on that date, with segment fare and live segment availability. The four daily trips (Section 4) are the baseline departures.
4. **Select seats** — the passenger opens the seat map for that exact segment and selects seats. Unavailable, held, and available-for-this-segment seats are visually and textually distinct.
5. **Enter details** — required passenger/contact details are captured. (Minimum fields and guest-vs-account policy are **Open**, Section 2.3.)
6. **Create hold** — the system creates a time-limited, exclusive hold for each selected seat and segment. (Hold duration is **Open**.)
7. **Pay** — the passenger pays through an approved online payment method. (Provider(s) are **Open**.)
8. **Atomic confirmation** — see Section 7.3. On success, the system confirms the booking and issues the ticket (unique PNR; QR/print format **Open**). On failure, no ticket is issued and the payment is reconciled/refunded under the approved policy.
9. **Retrieve and manage** — the ticket is retrievable on screen and through approved notification channels (channels **Open**). Cancellation is available only per the approved cancellation/refund policy (values **Open**).

### 7.2 Counter booking

1. **Shift context** — the agent signs in and works under an assigned counter and an active shift; every sale inherits that agent/counter/shift context from trusted server-side assignment, not from client-supplied values alone.
2. **Search and select** — the agent selects date, origin, destination, and passenger count, views the same live segment availability as online, and selects seats for the requested segment.
3. **Hold and capture** — the agent creates the hold and captures passenger details, exactly as online.
4. **Quote and collect payment** — the backend fare quote is shown; the agent records the approved payment method and amount. (Counter payment methods are **Open**.)
5. **Confirm, then issue** — only after atomic confirmation succeeds may the ticket be issued/printed. The sale is recorded against agent, counter, shift, payment method, and audit event.
6. **Shift close** — tickets, collections by method, refunds/voids, and cash variances are summarised for the shift and verified per the approved cash rules (details **Open**).

Counter exceptions that must be handled:

| Scenario | Required behaviour |
|---|---|
| Seat sold/held for an overlapping segment moments earlier | Block the sale, show the conflict, refresh availability, offer alternatives. Never silently substitute a seat. |
| Customer abandons after seats are held | Release the hold on expiry or audited manual release. |
| Cash collected but confirmation fails | Do **not** issue a ticket or claim the seat is confirmed. Record a cash exception (amount, customer, trip, seat, agent, counter, time) for supervisor review and refund/credit per policy. |
| Duplicate payment recording | Detect it; never count it twice in the shift. Reverse/void under approval and refund if the customer was charged twice. Original and correction both remain in the audit trail. |
| Printer/device failure after confirmation | The booking remains confirmed and the digital ticket/PNR remains valid. Reprint only through an authorised, audited reprint — it never creates a new booking or a second seat sale. |
| Corrections and cash reversals | Never delete or overwrite the original transaction. Create a new audited correction/reversal referencing the original, with reason and approval. |
| Network/inventory outage | **Stop selling.** No new holds, confirmations, cancellations, refunds, or seat assignments. Operate read-only where data is safely available; existing confirmed tickets remain valid; do not issue handwritten/offline tickets. Record the outage and reconcile after restoration. The manual customer-handling procedure is **Open**. |

### 7.3 Hold → pay → confirm (both channels)

1. **Hold** — seats are held exclusively for one booking attempt, one trip, and one segment, for a limited time.
2. **Pay** — payment is recorded against the quoted amount. Idempotent handling ensures duplicate callbacks/requests create no duplicate bookings or financial postings.
3. **Atomic confirm** — before issuing any ticket, the system must atomically validate all of the following:
   - a hold exists for each seat/segment;
   - the hold belongs to the same booking that paid;
   - the hold has not expired (no payment-grace policy is approved in Phase 01; expiry/grace rules are **Open**, and a late payment must never displace a newer confirmed booking);
   - no active hold or confirmed booking overlaps the requested segment on that seat and trip;
   - the trip is still open for sale.
4. **Outcome** — if every check passes, confirm once and issue the ticket. If any check fails, issue no ticket, notify the customer, and reconcile/auto-refund the payment under policy.
5. **Payment success is not confirmation.** A payment success message, client redirect, or retry never bypasses the atomic validation above.

### 7.4 Booking states (conceptual)

`Available → Held → Payment pending → Confirmed → Completed`, with exception outcomes including Hold expired, Payment failed, Confirmation pending, Confirmation failed/refund pending, Cancelled, Refunded, and No-show. Exact state names and the full transition table belong to the later design phase; the lifecycle order and failure outcomes above are the Phase 01 requirement.

---

## 8. Segment-Based Seat Booking Rules

This is the critical inventory rule of the product.

### 8.1 Segment representation

Each stop in a direction has an ordered index (Section 3). A journey is represented as a half-open interval:

- Journey segment: `[originIndex, destinationIndex)`
- Two journeys A and B **overlap** exactly when: `max(startA, startB) < min(endA, endB)`

Consequences:

- **Adjacent journeys do not overlap.** A passenger alighting at a stop and another boarding at that same stop may use the same seat.
- Nested journeys overlap.
- A full-route journey overlaps every shorter journey on the same seat and trip.
- An identical journey on a seat already held/sold overlaps and is rejected.
- A same-stop or reverse interval within one direction is invalid.

### 8.2 Availability rule

For a requested trip, seat, and segment, a seat is available **for that segment** only when no active hold and no confirmed booking for the same trip and seat overlaps the requested interval. The same seat can therefore be:

- unavailable for one segment, and
- available for a different, non-overlapping segment,

on the very same trip. Availability is always judged server-side by the inventory capability; the UI never decides it locally and must revalidate on hold and on confirm (a stale seat map is rejected, never honoured).

### 8.3 Worked examples (Direction A)

| Booking A | Booking B | Same seat allowed? | Reason |
|---|---|---|---|
| Mirpur-12 → Mawa | Mawa → Vagga (Bhanga) | **Yes** | Adjacent, non-overlapping segments. |
| Mirpur-12 → Nowdoba | Nowdoba → Vagga (Bhanga) | **Yes** | Adjacent, non-overlapping segments. |
| Mirpur-12 → Nowdoba | Mawa → Pachchar | **No** | The journeys overlap between Mawa and Nowdoba. |
| Mawa → Vagga (Bhanga) | Nowdoba → Vagga (Bhanga) | **No** | The journeys overlap. |
| Mirpur-12 → Vagga (Bhanga) | Mawa → Pachchar | **No** | The full-route journey overlaps the shorter segment. |
| Mirpur-12 → Mawa | Mirpur-12 → Mawa | **No** | Identical interval; the seat is already held/sold. |

The same logic applies on Direction B using Direction B indexes.

### 8.4 Atomicity, capacity, and release rules

- **Hold creation** must atomically check for overlap and create the hold. Two simultaneous requests for overlapping segments produce exactly one winner; the loser receives a conflict (never a false confirmation), on either channel.
- **Confirmation** must atomically revalidate ownership, expiry, trip status, payment, and absence of overlap (Section 7.3).
- **No overbooking:** confirmed occupancy on any one segment of a trip must never exceed the 45-seat bus capacity. A seat resold on a non-overlapping segment does not count against the other segment's occupancy.
- **Cancellation release:** only the cancelled journey interval is released, only when policy permits, and only if the trip has not departed under the approved rules. Adjacent or other passengers' intervals are never affected.
- **Fail closed:** if inventory state cannot be verified, refuse new holds and confirmations.
- **Trip cancellation:** stop sales, release that trip's holds, and move confirmed bookings into the disruption/refund workflow under the approved policy (**Open**).

### 8.5 Segment fares

- Fare is charged for the **selected segment**, not automatically the full route, and a fare must exist for every valid origin–destination pair offered for sale on a direction.
- The backend generates the fare quote and stores a booking-time snapshot (base fare, any approved fee/discount, final payable amount). The payment amount must match the quote; later fare changes never alter an existing booking.
- How fares are maintained (a configurable fare matrix per route direction and valid pair, or another approved method), fare amounts, categories, discounts, taxes/VAT, and currency/rounding rules are **Open** in Phase 01 (Section 2.3). No fare amount is stated or approved by this PRD.

---

## 9. User Roles and Permissions

### 9.1 Roles

| Role | Access area | Main responsibilities |
|---|---|---|
| Passenger | Passenger web app | Search trips, choose a valid segment and seats, pay, retrieve the ticket, request cancellation per policy. |
| Counter Agent | Counter app | Sell tickets for a requested segment from live shared inventory, record passenger/payment details, issue/reprint tickets, manage own shift. |
| Counter Supervisor | Counter / operations | Monitor counter sales, approve permitted exceptions, review cash variance, reprints, and refunds. |
| Operations Manager | Back office | Manage routes, stops, buses, seat layouts, schedules, and trips; handle disruptions and manifest/occupancy visibility. |
| Finance Officer | Back office | Reconcile online settlements and counter collections; review refunds, duplicates, and cash exceptions. |
| Customer Support | Back office | Find bookings, record complaints, assist passengers within approved permissions. |
| Administrator | Back office | Manage users, roles, counters, configuration, fare tables, policies, and audit access. |

### 9.2 Permission matrix (Phase 01 baseline)

Exact authority limits — refund amounts, discount limits, void windows, cash-correction and reprint authority — are **Open** and must be configured by approved policy. "Within limit" below means only up to a limit that Phase 01 has not yet set.

| Capability | Passenger | Agent | Supervisor | Ops Manager | Finance | Support | Admin |
|---|---|---|---|---|---|---|---|
| Search trips, view segment fare/availability | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Create own online booking | Yes | — | — | — | — | — | — |
| Sell ticket at counter | — | Yes | Yes | — | — | — | — |
| Create/release seat hold | Own booking only | Yes | Yes | — | — | — | — |
| Cancel booking | Per policy | Own sale, per policy | Yes | — | — | Within policy | Yes |
| Request refund | — | Yes | Yes | — | Yes | Yes | Yes |
| Approve refund | — | No | Within limit | — | Verify/approve | Within limit | Yes |
| Apply discount | — | Pre-approved rules only | Approve exception | — | — | — | Configure rules |
| Void ticket | — | Before issue only | Within limit | — | — | — | Yes |
| Reprint ticket | Own booking | Yes | Yes | — | — | Yes | Yes |
| Record cash exception | — | Yes | Yes | — | Yes | — | Yes |
| Approve cash correction/reversal | — | No | Within limit | — | Verify | — | Yes |
| Create/edit routes, stops, buses, layouts | — | — | — | Yes | — | — | Yes |
| Create/publish/cancel trips and disruptions | — | — | — | Yes | — | — | Yes |
| Manage counters and assignments | — | — | View own counter | — | — | — | Yes |
| Open/close own shift; reconcile cash | — | Submit own shift | Verify | — | Yes | — | Yes |
| View sales/occupancy reports | — | Own shift | Own counter | Yes | Yes | Limited | Yes |
| Manage users and roles | — | — | — | — | — | — | Yes |
| View audit logs | — | Own actions | Own counter | Limited | Limited | — | Yes |

### 9.3 Access rules

- **Authentication is not authorisation.** Better Auth establishes identity and sessions; every protected operation must additionally enforce server-side, application-level role/permission checks.
- Counter context (agent, counter, shift) is derived from trusted server-side assignment/session, never from client-supplied values alone.
- Sensitive actions — refunds, discount overrides, voids, corrections, reprints, inventory overrides, trip cancellations — require a reason code and an audit event.
- Principles of least privilege apply to all roles. Stronger authentication for administrative/financial roles is a proposed safeguard; the exact requirement (for example MFA) is **Open**.

---

## 10. Technology Stack and System Architecture

### 10.1 Confirmed technology direction

| Layer | Phase 01 decision | Status |
|---|---|---|
| Database | **MongoDB**, used as the single transactional store for inventory, bookings, payments, and audit | Confirmed (D-07) |
| Authentication | **Better Auth** — identity, credentials linkage, and sessions | Confirmed direction (D-08) |
| Authorisation | Application-level RBAC owned by this product, enforced server-side on every protected operation | Confirmed (D-08; Section 9.3) |
| User interface components | **shadcn/ui** as the UI component foundation for passenger, counter, and back-office interfaces | Confirmed direction (D-08) |
| Business logic placement | Fare, inventory, payment, ticket, and permission rules live in server-side application services. The UI calls these services; it never decides availability, fares, or permissions locally. | Confirmed (derived) |

### 10.2 Phase 01 logical architecture

This is a logical view for Phase 01 alignment only. Framework selection, deployment topology, API design, and the exact MongoDB concurrency mechanism (transactions and/or conditional atomic updates) belong to the later architecture phase and are **not** decided by this PRD.

```mermaid
flowchart TB
    P["Passenger web app"] --> S["Application services"]
    C["Counter app"] --> S
    B["Back office (Admin / Ops / Finance / Support)"] --> S
    BA["Better Auth (identity & sessions)"] --> S
    S --> INV["Shared segment inventory<br/>hold → pay → atomic confirm"]
    S --> FARE["Segment fare quote & snapshot"]
    S --> PAY["Payment recording & reconciliation<br/>(provider to be confirmed)"]
    S --> TKT["Ticket / PNR issuance"]
    S --> DB[("MongoDB")]
    INV --> DB
    FARE --> DB
    PAY --> DB
    TKT --> DB
    S --> AUD["Append-only audit events"]
    AUD --> DB
```

### 10.3 Architecture principles (binding, implementation-independent)

- **One inventory authority:** online, every counter, and back office use the same reservation capability. There are no per-channel seat counters.
- **Atomic segment safety:** overlap checking and hold/confirmation writes are one safe server-side operation per seat and trip, so concurrent online/counter requests cannot both win overlapping segments. Race-condition testing with concurrent requests is required before the reservation behaviour is considered correct.
- **Fail closed:** if the inventory or its atomic checks cannot be verified, refuse new sales and put counters into read-only mode.
- **Idempotency and reconciliation:** retries, double submissions, and duplicate payment callbacks produce one booking and one financial posting; paid-but-unconfirmed and duplicate cases are detected and reconciled.
- **Snapshot integrity:** trips pin their route-direction, bus, and layout versions; bookings pin their fare quote, passenger segment, and payment references. Later master-data changes do not rewrite sold history.
- **Client-supplied context is untrusted:** counter/shift/agent context, fares, availability, and permissions are always derived or verified server-side.
- **Secrets and payment credentials stay server-side.** Raw card data is never stored by this system; online payment processing is delegated to an approved provider (selection **Open**).

### 10.4 Current repository note

At inspection, the working tree contained a minimal pre-existing `api/` TypeScript/Express skeleton (`api/src/api/server.ts`) that returns a placeholder response and implements no Phase 01 functionality. It was not modified for this document. That skeleton is **not** recorded here as an approved Phase 01 architecture decision: the confirmed stack is the direction in Section 10.1, and the final application framework and deployment design are later-phase decisions. A fuller single-application design (for example, a Next.js-based proposal in later working drafts) remains **Proposed**, not Phase 01-confirmed.

---

## 11. Initial Database Collections

MongoDB is confirmed (D-07). The collections below are the **initial logical catalogue** for Phase 01: they name the records the confirmed domain requires. Detailed fields, validators, indexes, and transaction strategy belong to the later database-design phase and are not specified here.

### 11.1 Authentication collections (Better Auth–owned)

Better Auth persists its own identity collections in the same MongoDB deployment. Exact names/fields depend on its adapter and version; application code must not write them directly outside the Better Auth API. Domain records reference the Better Auth user identity (as a string `userId`); no database foreign-key constraint is assumed.

| Collection (typical) | Owner | Responsibility |
|---|---|---|
| `user` | Better Auth | Identity anchor (email/phone, verification and credential linkage) |
| `session` | Better Auth | Server-side session, expiry, revocation |
| `account` | Better Auth | Credential and provider linkage |
| `verification` | Better Auth | Verification and reset tokens |

### 11.2 Initial domain collections

| Collection | Responsibility |
|---|---|
| `staff_profiles` | Staff identity extension: employment state, assigned roles, primary counter. Authoritative for "what may this staff member do"; never the auth provider's role field alone. |
| `passenger_profiles` | Optional registered-passenger profile. Booking must not depend on this existing (guest checkout policy is **Open**). |
| `roles` | Role definitions with capability bundles, scopes, and (once approved) monetary/time limits. |
| `counters` | Physical or logical sales counters. |
| `counter_assignments` | Which staff may operate which counter, and when. Time-bounded and auditable. |
| `shifts` | Counter shift: opening float, sales/collections summary, closing declaration, variance, verification. |
| `cash_exceptions` | Cash variance, duplicate payment, correction, and reversal records (originals are never deleted). |
| `stops` | Canonical stop identity, display name, and aliases (for example, the baseline label "Vagga (Bhanga)"). |
| `routes` | Direction-specific, versioned, ordered stop sequences (Direction A and Direction B, Section 3). Immutable once used by a trip. |
| `buses` | Physical buses, including the confirmed 45-seat capacity. |
| `seat_layouts` | Versioned 45-seat layouts matching a physical bus. Immutable once used by a trip. |
| `trips` | Dated departures pinning direction/route version, bus, layout version, schedule label (Morning/Afternoon), status, and stop times. Supports the four-trip daily baseline and, in future, dynamically managed trips (Section 5). |
| `company_settings` | Singleton company profile and approved policy values. |
| `reason_codes` | Controlled vocabulary for exceptions, cancellations, refunds, corrections, and overrides. |
| `fare_versions` | Versioned segment fare tables per direction, with effective range and publish state. |
| `fare_entries` | One fare amount per valid origin–destination pair (per direction) and passenger category, within a fare version. |
| `fare_quotes` | Server-generated, expiring fare offers; the booking-time snapshot source. |
| `seat_inventory` | One record per trip and seat, holding reservation intervals and guarding against overlapping holds/confirmations for that seat. |
| `bookings` | Commercial booking record: passengers, segment, fare snapshot, payment references, lifecycle state. |
| `tickets` | Per-passenger travel artifact: PNR/ticket reference, QR token hash, void/reprint state. |
| `payments` | Payment attempts: amount, method, channel, provider reference, normalised status. |
| `payment_events` | Verified, de-duplicated provider callback events. |
| `refunds` | Refund request, approval, execution, and failure records. |
| `audit_events` | Append-only audit trail for sensitive actions and denials. Application roles must not update or delete these records. |
| `notifications` | Outbound notification intent and delivery outcome (booking, disruption, refund status). |

### 11.3 Initial platform collections (to be confirmed in the data/architecture phase)

These support the confirmed reliability and idempotency requirements. Their inclusion is the initial proposal carried from later working drafts; the final mechanism is a later-phase decision.

| Collection | Responsibility |
|---|---|
| `idempotency_records` | Stored outcome per actor, operation, and idempotency key, so retries return the original result instead of duplicating work. |
| `outbox_events` | Durable record of side effects (for example notifications) committed together with the business change. |
| `jobs` | Leased background work, for example hold-expiry processing, reconciliation runs, and archival. Hold expiry correctness must not rely on background timing alone. |

### 11.4 Initial data rules

- Versioned references (routes, seat layouts, fare versions) are immutable once used by a trip or booking; changes create new versions.
- Bookings and trips store name/segment/fare snapshots so later master-data or fare changes never rewrite sold history.
- Financial artifacts (booking, ticket, payment, refund) are separate records with separate lifecycles; corrections are new records referencing originals, never edits that erase history.
- No channel-specific inventory collection or quota exists, mirroring the pooled-inventory decision (D-03).

---

## 12. Functional and Non-Functional Requirements

### 12.1 Functional requirements

| Area | Requirement | Status |
|---|---|---|
| Company & configuration | Maintain the single company profile and approved operating/policy configuration. | Confirmed (D-02) |
| Routes & stops | Maintain direction-specific routes with ordered stops (Direction A and Direction B, Section 3), stop display names/aliases as configurable data, and sequence validation. | Confirmed |
| Buses & layouts | Maintain buses (45-seat capacity) and matching, versioned seat layouts; control changes after sales. | Confirmed capacity; arrangement Open |
| Daily trip operations | Provide the four daily trips — Morning and Afternoon in each direction (Section 4) — as dated departures with route direction, bus/layout assignment, status, and stop handling. | Confirmed pattern; clock times Open |
| Trip changes & disruption | Stop sales on a cancelled/closed trip, release holds, identify affected bookings, and handle passengers under the approved disruption policy. | Confirmed principle; policy Open |
| Search | Search by date, origin, destination, and passenger count; validate forward pairs; list only trips serving the segment, with segment fare and availability. | Confirmed (derived) |
| Segment seat map | Show availability for the exact requested segment (45 seats), distinguishing available, held, and unavailable-for-this-segment, with text/icon states that do not rely on colour alone. | Confirmed (derived) |
| Hold & confirm | Exclusive, time-limited segment holds; atomic confirmation validating ownership, expiry, trip status, payment, and non-overlap; idempotent retries. | Confirmed (D-05); durations Open |
| Segment fares | Backend quote per valid pair with a booking-time snapshot; charge matches quote; later fare changes are forward-only. | Confirmed (derived); amounts/method Open |
| Online booking & ticketing | Capture required details, collect payment via an approved provider, issue a uniquely referenced ticket after confirmation, and support retrieval. | Confirmed channel; fields/provider/format Open |
| Counter operations | Shift-bound selling from live inventory, payment capture, issue/reprint, cash-exception handling, shift reconciliation summary. | Confirmed channel; methods/rules Open |
| Counter outage | Read-only mode with no new sales or inventory mutations; existing tickets stay valid; outage is recorded and reconciled. | Confirmed (D-06); manual procedure Open |
| Cancellation & refunds | Policy-based, audited cancellation/refund workflow releasing only the cancelled interval; company-caused cancellation handling. | Confirmed principle; policy values Open |
| Reports | Trip/segment occupancy, sales by channel/counter/agent/trip, payment/refund totals, and shift/cash-variance reporting. | Proposed baseline; catalogue Open |
| Audit | Immutable audit events for sensitive actions and denials, including actor, role, counter/device, timestamp, reason, and affected references. | Confirmed (derived) |
| Notifications | Booking, disruption, and refund-status notifications with a fallback retrieval path if delivery fails after payment. | Proposed; channels Open |
| Access control | Server-side RBAC on every protected operation; trusted counter/shift context; reason codes for sensitive actions. | Confirmed (D-08, derived) |

### 12.2 Non-functional requirements

| Area | Requirement | Status |
|---|---|---|
| Inventory consistency | No overlapping confirmed reservations for the same seat/trip; conflict check and reservation are atomic. Zero tolerated double-sales. | **Confirmed — non-negotiable** |
| Concurrency | Simultaneous online/counter requests for overlapping segments produce exactly one winner and a clear conflict for the others. Concurrency tests are required (same seat, same/adjacent/nested/full-route segments, hold expiry during payment, duplicate callbacks, cancellation racing a new hold). | Confirmed (derived) |
| Fail-closed availability | If inventory cannot be verified, refuse new sales; counters go read-only. Existing confirmed tickets remain valid. | **Confirmed (D-06)** |
| Performance | Search, seat-map, and confirmation must feel responsive; measurable latency targets are set after expected scale is known. | Open — no target approved in Phase 01 |
| Scalability | Support the approved numbers of trips/day (baseline: four), counters, buses, and peak concurrent users. | Open — scale figures not approved in Phase 01 |
| Security | Secure sessions, server-side RBAC, input validation, least privilege, secrets management, and protection against IDOR, privilege escalation, and replay. Payment card data is handled by the payment provider, never stored here. | Confirmed (derived); specifics Open |
| Privacy | Collect minimum passenger PII, restrict access by role, and log access to sensitive records. Retention periods are to be approved. | Proposed; retention Open |
| Reliability | Idempotent booking/payment operations; automatic reconciliation of paid-but-unconfirmed, confirmed-without-payment, duplicate, and refund-failure cases; notification retry with an alternate retrieval path. | Confirmed (derived) |
| Auditability | Immutable audit trail for financial and inventory-sensitive actions, retained per approved policy. | Confirmed (derived); retention Open |
| Accessibility | Keyboard-operable forms and seat selection, clear text/icon status indicators (never colour alone), and accessible component patterns. | Proposed baseline |
| Localisation | Language(s), numerals, currency, date/time display, and time zone governing trip times and cut-offs. Source material treats Bangla/English, BDT, and Asia/Dhaka as *likely*; the exact scope is not finalized. | Open |
| Backup / recovery | Automated backups with a tested restore process. | Required to plan; RPO/RTO targets Open |
| Observability | Structured logs and metrics/alerts for holds, expiries, conflicts, payment events, refunds, outages, and inventory-integrity anomalies. | Proposed baseline |
| Compatibility | Modern mobile/desktop browsers for passengers; counter ticket-print format to be approved. | Proposed; print format Open |
| Maintainability | Business rules isolated from UI components; routes, stops, fares, layouts, and policies held as configuration/data, not hard-coded behaviour. | Proposed baseline |
| Compliance | Applicable Bangladesh transport, tax/invoice, consumer-protection, and data obligations to be confirmed before launch. | Open |

---

## 13. MVP Scope and Future Features

### 13.1 MVP scope — confirmed for Phase 01

- One bus company selling through **online passenger booking and multiple physical counters**, both using one pooled, live seat inventory with no channel quotas.
- **Both directions** of the Mirpur-12 ↔ Vagga (Bhanga) route (Section 3), with all valid forward origin–destination pairs per direction.
- **Segment-based booking** (Section 8): segment fares, per-segment availability, non-overlapping seat reuse, no intentional overbooking, and atomic hold → pay → confirm.
- The **fixed daily baseline of four trips**: Morning and Afternoon in each direction (Section 4).
- **45-seat buses** with configured, versioned seat layouts matched to the physical bus (Section 6).
- Counter operations on live inventory only: shift context, payment capture, ticket issue/reprint, cash-exception handling, and **read-only outage mode with no offline selling**.
- Backend segment fare quotes with booking-time snapshots; audited cancellation/refund handling in principle.
- Application-level RBAC with Better Auth identity/sessions and shadcn/ui interfaces (Section 10).
- Immutable auditability for financial and inventory-sensitive actions.
- MongoDB as the database, with the initial logical collections in Section 11.

### 13.2 MVP items still requiring an approved decision before implementation

These are needed to build the MVP but are **not** decided by Phase 01. Each must be explicitly approved and added to the requirements before related implementation; none may be filled in by assumption:

- Morning/Afternoon clock departure times, journey durations, and per-stop times.
- Physical arrangement and labelling of the 45 seats.
- Fare amounts and fare-maintenance method; passenger categories, discounts/concessions, fees, taxes/VAT, currency, and rounding.
- Online payment provider(s) and counter payment methods.
- Hold durations, payment-grace and hold-extension rules.
- Cancellation cut-offs, refund percentages/fees/method/timing, and company-caused cancellation remedies.
- Guest checkout vs. mandatory account; minimum passenger/contact fields; maximum seats per booking.
- Ticket/QR/print/receipt formats and notification channels, including any boarding or conductor-manifest scope.
- Role authority limits (refunds, discounts, voids, cash corrections, reprints) and stronger-authentication requirements.
- Number/ownership of counters, shift and cash-float rules, and the manual outage procedure.
- Localisation scope, performance/scale targets, backup/DR targets, retention, and compliance obligations.
- Official display form for "Vagga (Bhanga)" beyond the baseline label used here (the name remains configurable data).

### 13.3 Future features — not in MVP

These are future possibilities only. They are not commitments, and none may weaken a confirmed decision:

- **Dynamic Trip Management** (Section 5): dynamically creating, changing, rescheduling, or cancelling dated trips instead of relying only on the fixed four-trip daily pattern.
- Reschedule / change-booking with fare difference.
- Configurable discount and concession engine beyond MVP controls; waiting lists or sold-out alerts.
- Conductor boarding/alighting validation and mobile manifest tooling.
- Passenger self-service features beyond the MVP baseline, native mobile apps, and additional languages beyond any approved MVP scope.
- Real-time operations dashboards, accounting exports/settlement automation beyond MVP reporting, and advanced BI/data warehousing.
- Third-party OTA/aggregator integrations, multi-company or franchise marketplace, agent commission engine, loyalty/referral/coupon programmes, parcel/cargo ticketing.
- Dynamic or AI pricing (distinct from dynamic trip management, Section 5.3).
- Offline counter selling — prohibited in MVP (D-06); any future consideration requires a new business decision and a conflict-resolution design.

### 13.4 Scope rules

1. Confirmed decisions (Sections 2–8) are fixed for MVP and cannot be weakened by any feature.
2. Proposed and Open items (Sections 12–13.2) are not approved values; implementation must wait for explicit approval.
3. Future features (Section 13.3) require a separate approved decision and a requirements update before they enter scope.
4. This PRD completes Phase 01 documentation only. It does not start Phase 02, and approval of Phase 01 does not automatically approve every proposed feature or open policy listed above.

---

## Appendix A — Superseded and illustrative material (not requirements)

To prevent older drafts from being misread as Phase 01 decisions:

- The v0.3 **through-ticket-only** model is superseded by segment-based booking (D-01 revised).
- Illustrative examples in later drafts — including 40-seat layout examples, example clock times, example fares, example bus registrations, and example PNRs — are **not** Phase 01 requirements. The confirmed capacity is 45 seats; confirmed schedule labels are Morning/Afternoon with clock times still to be approved; no fare amount is approved in this PRD.
- The pre-existing minimal `api/` Express skeleton in the working tree implements no Phase 01 functionality and is not an approved architecture decision (Section 10.4).
