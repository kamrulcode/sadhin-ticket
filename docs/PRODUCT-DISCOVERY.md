# Product Discovery Document
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Status | Draft for Stage 01 approval — revised |
| Version | 0.3 |
| Date | 08 December 2026 |
| Stage | 01 — Product Discovery |
| Product owner | To be assigned |
| Scope | One bus company, online sales + multiple physical counters, shared seat inventory |
| Database | MongoDB (confirmed) |

**Revision history**

| Version | Date | Change |
|---|---|---|
| 0.1 | 06 December 2026 | Initial discovery draft |
| 0.2 | 07 December 2026 | Recorded decisions D-01 to D-05 |
| 0.3 | 08 December 2026 | Stage 01 review: resolved offline contradiction, split MVP scope into confirmed/proposed/post-MVP, clarified expired-hold and payment rules, expanded counter cash failure scenarios, added operational and Bangladesh-specific questions, corrected question references |

**How to read this document**

| Tag | Meaning |
|---|---|
| **[C]** | Confirmed in the business brief or by a recorded decision (D-xx). Not open for reinterpretation. |
| **[A]** | Assumption / proposed default. Must be approved or changed by the business. |
| **[O]** | Open question. A decision is required before the related design work starts. |

> This document intentionally contains no database schema and no code. It defines the product, the rules, and the decisions that must be settled before solution design.

### 0.1 Decision Log (confirmed 07 December 2026)

| ID | Decision | Product impact |
|---|---|---|
| **D-01** | Trips may have multiple stops, but the MVP sells **through-tickets only** (full route). No segment-based seat resale. | Inventory remains **one seat per trip**. Intermediate stops are operational stops, not separate inventory segments. |
| **D-02** | Seat inventory is **fully pooled** across online and counters. No channel quotas. | All seats are first-come, first-served; conflict handling must be excellent. |
| **D-03** | **No intentional overbooking in MVP.** Policy to be revisited after no-show data is available. | Bus capacity is a hard ceiling at launch; no denied-boarding policy is needed yet. |
| **D-04** | Booking model is **hold → pay → confirm**. | Seats are locked before payment. **Payment success is necessary but never sufficient for confirmation**; confirmation requires atomic validation of hold ownership and seat availability. Auto-refund if validation fails. Exact hold durations, grace, and extension remain open (Q-04, Q-05). |
| **D-05** | **No offline counter selling in MVP.** | On loss of inventory connectivity, counters stop selling and operate **read-only**. Existing confirmed tickets remain valid. The manual outage procedure is **not yet defined** (Q-33). |

**D-01 to D-05 are unchanged.** Version 0.3 clarifies how D-04 and D-05 must behave; it does not reopen the decisions.

These decisions supersede the corresponding proposed defaults in §12 and resolve the related high-level questions in §13. Residual details remain open where explicitly noted. Everything else remains an assumption or open question.

---

## 1. Executive Summary

The company sells bus tickets through two channels: **online (passenger self-service)** and **physical counters (agent-assisted)**. Both channels must sell from **one live seat inventory** so that the same seat can never be confirmed twice.

The product is therefore not "a website plus a counter app." It is **one ticketing and inventory platform with two sales front-ends**, plus the operational back office needed to run schedules, fares, counters, agents, refunds, reconciliation, and reporting.

The highest-risk area is **concurrent seat allocation** between online passengers and counter agents. The product must treat seat inventory as a strongly consistent, single source of truth and must fail safely (refuse a sale) rather than risk a double sale.

**Recommended sequence:** complete Stage 01 approval (§8, §12, §13), then proceed to Stage 02 (PRD and wireframes), and only then data model and architecture. Stage 02 must not begin before Stage 01 approval.

---

## 2. Business Objectives and Problems to Solve

### 2.1 Objectives

| ID | Objective | Why it matters | Example success measure |
|---|---|---|---|
| BO-1 | One seat inventory across online and counters | Prevents double-booking and customer disputes | Zero confirmed double-bookings per period |
| BO-2 | Increase seat utilization and revenue | Empty seats are lost revenue | Load factor per trip; revenue per departure |
| BO-3 | Make counter sales faster and accountable | Queues lose walk-in customers; manual records leak revenue | Average counter transaction time; cash variance per shift |
| BO-4 | Give passengers a reliable self-service channel | Reduces counter load and improves convenience | Online conversion rate; booking completion time |
| BO-5 | Provide operational and financial visibility | Management cannot manage what it cannot see | Real-time occupancy, sales, refunds, and shift reports |
| BO-6 | Handle disruptions and refunds consistently | Protects brand trust and reduces manual work | Refund turnaround time; complaint rate |
| BO-7 | Establish an auditable operating model | Deters fraud and supports reconciliation | % of transactions with complete audit trail |

### 2.2 Problems to solve

| ID | Problem | Consequence today (to validate) |
|---|---|---|
| BP-1 | Online and counter availability are not synchronized | Same seat sold twice; forced rebooking/refunds |
| BP-2 | Counter sales rely on manual logs/spreadsheets | Revenue leakage, slow reconciliation, no real-time view |
| BP-3 | No single source of truth for schedules, fares, and seat layouts | Inconsistent pricing and seat maps between channels |
| BP-4 | Refunds, cancellations, and trip disruptions are handled ad hoc | Inconsistent customer outcomes and financial loss |
| BP-5 | No role-based control over discounts, voids, and refunds | Internal fraud risk and weak accountability |
| BP-6 | Limited reporting on occupancy, channel mix, and agent performance | Weak pricing, scheduling, and staffing decisions |
| BP-7 | Peak-demand congestion at counters and online | Abandoned sales and poor customer experience |

### 2.3 Product principles

1. **Inventory consistency beats convenience.** If the system cannot verify a seat, it must not sell it.
2. **One rulebook, two channels.** Pricing, cancellation, and refund rules should not silently diverge by channel.
3. **Every financial action is attributable.** Agent, counter, time, device, and reason are recorded for sales, discounts, voids, and refunds.
4. **No silent overbooking.** Any overbooking, if ever allowed, must be an explicit business policy, not an accident.
5. **Fail visibly.** Agents and passengers must see a clear conflict message and alternative seats, never a false confirmation.

---

## 3. Target Users and Responsibilities

| User | Primary goal | Key responsibilities |
|---|---|---|
| **Passenger (online)** | Find and book a seat quickly and reliably | Search trips, compare options, select seats, pay, receive ticket, manage/cancel booking, board with valid ticket |
| **Counter agent** | Sell a ticket accurately and quickly | Verify trip and availability, capture passenger details, collect payment, issue/print ticket, handle counter cancellations within authority, close shift |
| **Counter supervisor** | Keep the counter operation correct and financially balanced | Oversee agents, approve exceptions/overrides, verify cash handover, resolve disputes, monitor counter performance |
| **Operations manager** | Run schedules and trips reliably | Create/adjust schedules and trips, assign buses, monitor occupancy, handle delays and trip cancellations, coordinate manifests |
| **Finance / reconciliation officer** | Ensure money matches tickets | Reconcile online settlements and counter cash, verify refunds, investigate variances, export accounting data |
| **Administrator** | Configure and govern the platform | Manage users/roles, routes, stops, buses, seat layouts, fare rules, policies, integrations, audit review |
| **Customer support** | Resolve passenger issues | Look up bookings, assist with changes/refunds within policy, log complaints |
| **Bus staff / conductor** *(proposed)* | Verify boarding and occupancy | View manifest, validate ticket/QR, record no-shows or boarding exceptions |

**[A]** Counter supervisors, finance officers, customer support, and bus staff are proposed roles. The brief confirms only passengers, counter agents, and the company's management context. The role set and approval limits require approval (**Q-21**).

---

## 4. User Roles and Permissions

### 4.1 Proposed role model

| Role | Description | Channel |
|---|---|---|
| Passenger | Self-service customer, guest or registered | Online |
| Counter Agent | Sells and services tickets at an assigned counter | Counter |
| Counter Supervisor | Supervises one or more counters; approves overrides | Counter |
| Operations Manager | Owns schedules, trips, and disruption handling | Back office |
| Finance Officer | Owns reconciliation, settlements, refund verification | Back office |
| Administrator | Full configuration and user administration | Back office |
| Customer Support | Read/assist role with limited refund authority | Back office |
| Bus Staff *(proposed)* | Manifest and boarding validation only | Mobile/back office |

### 4.2 Permission matrix (proposed)

| Capability | Passenger | Agent | Supervisor | Ops Manager | Finance | Support | Admin |
|---|---|---|---|---|---|---|---|
| Search trips and view availability | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Create own online booking | Yes | — | — | — | — | — | — |
| Sell ticket at counter | — | Yes | Yes | — | — | — | — |
| Hold/release seats | Own booking only | Yes | Yes | — | — | — | — |
| Cancel own booking | Per policy | Own counter sale, per policy | Yes | Yes | — | Yes | Yes |
| Issue refund | — | No / request only | Approve within limit | — | Verify/approve | Within limit | Yes |
| Apply discount | — | Only pre-approved rules | Approve exceptions | — | — | — | Configure rules |
| Void a ticket | — | Before issue only | Yes | — | — | — | Yes |
| Create/edit schedules and trips | — | — | — | Yes | — | — | Yes |
| Cancel a trip / bulk rebook | — | — | — | Yes | — | — | Yes |
| Manage buses and seat layouts | — | — | — | View | — | — | Yes |
| Manage counters and agents | — | — | View own counter | — | — | — | Yes |
| Reconcile shift / cash | — | Submit own shift | Verify | — | Yes | — | Yes |
| View sales and occupancy reports | — | Own shift | Own counter | Yes | Yes | Limited | Yes |
| Manage users and roles | — | — | — | — | — | — | Yes |
| View audit logs | — | — | Own counter | Limited | Limited | — | Yes |

**[A]** Exact approval limits (discount %, refund amount, void window, cash correction) are unknown and must be set by the business (**Q-21**).

### 4.3 Access rules (proposed)

- Agents are bound to a **counter and shift**; all sales inherit that context.
- Administrative and financial roles require **MFA**.
- Sensitive actions (refund, discount override, void, trip cancellation) require a **reason code** and are audit-logged.
- A user has one primary role; temporary elevated access is time-bound and logged.
- Passenger accounts are optional if guest checkout is approved (**Q-11**).

---

## 5. Passenger Online Booking Workflow

**[A] This workflow is proposed** except where D-01 (through-tickets only) applies. Payment, notification, and self-service details depend on the open questions noted below.

### 5.1 Happy path

1. **Search** — passenger enters origin, destination, travel date, and number of passengers. In MVP, only full-route through-tickets are sold (D-01); intermediate stops are not separate bookable segments.
2. **Compare trips** — sees departure time, duration, bus type, fare, and live seat availability.
3. **Select seats** — opens the live seat map; unavailable, held, and sold seats are visibly distinct.
4. **Enter details** — lead contact (name, mobile, email) and passenger details as required.
5. **Create hold** — selected seats are held exclusively for a limited time.
6. **Pay** — passenger pays through the approved online payment method(s).
7. **Confirm** — system atomically confirms the seats and issues a ticket with a unique booking reference (PNR) and QR code.
8. **Receive ticket** — on-screen confirmation plus SMS/email (channels to be approved).
9. **Manage booking** — view and cancel per policy; reschedule only if approved (post-MVP proposal).
10. **Board** — ticket/QR is validated against the trip manifest.

### 5.2 Booking state model (conceptual)

`Searching → Seats Held → Payment Pending → Payment Received / Confirmation Pending → Confirmed → Completed`  
with terminal/exception states: `Hold Expired`, `Payment Failed`, `Confirmation Failed / Refunded`, `Cancelled`, `Refunded`, `No-show`.

### 5.3 Failure and edge cases

| Scenario | Required behavior |
|---|---|
| Seat taken between display and selection | Show conflict, refresh seat map, offer alternatives; never silently substitute |
| Hold expires before payment | Release seats; inform passenger; require re-selection |
| Payment fails | Keep or release hold per policy; allow retry within hold window |
| Payment succeeds but confirmation is delayed | Show "processing"; confirm only after atomic ownership validation; reconcile automatically; never create a second booking |
| Payment succeeds after hold expiry | See §9.6. Payment success does not authorize confirmation; validate ownership/availability or auto-refund |
| Passenger double-submits | Idempotent request; one booking only |
| Multiple passengers or partial group availability | Policy decision on party size, partial acceptance, and per-passenger details (**Q-10**) |
| Duplicate payment / chargeback | Finance workflow to verify and refund |
| Trip cancelled by company | Notify passengers, auto-refund or rebook per approved policy (**Q-19**) |
| Passenger misses bus | No-show handling per policy; seat is not resold after departure unless policy allows |
| Notification fails after successful payment | Booking remains confirmed; retry and provide an alternate retrieval path per **Q-37** |

**[A]** Online payment gateway, e-ticket/QR, SMS/email notifications, guest checkout, and self-service cancellation are proposed. They require approval (**Q-11**, **Q-16**, **Q-24**, **Q-37**).

---

## 6. Counter Agent Ticket-Selling Workflow

**[A] This workflow is proposed** except where D-05 (no offline selling) applies. Role names, cash rules, and approval limits depend on the open questions noted below.

### 6.1 Shift lifecycle

1. **Open shift** — agent logs in, selects assigned counter, records opening cash float.
2. **Sell tickets** — during the shift, all sales are tagged to agent, counter, and shift.
3. **Handle exceptions** — cancellations, voids, refunds, and overrides within authority.
4. **Close shift** — system summarizes tickets, cash, card/mobile collections, refunds, and voids; agent counts cash and declares closing float.
5. **Supervisor verification** — variance is explained, approved, and recorded.

### 6.2 Sale happy path

1. **Understand request** — route, date, time, number of passengers, any concession. Only full-route through-tickets are sold in MVP (D-01).
2. **Search trip** — view live availability from the shared inventory.
3. **Select seats** — choose from the live seat map; seats are held for the transaction.
4. **Capture passenger details** — minimum required details per policy; optional registered passenger lookup.
5. **Quote fare** — system calculates fare; approved discounts only.
6. **Collect payment** — cash, card, or mobile payment per approved methods.
7. **Confirm and issue** — atomic confirmation, ticket printed and/or sent digitally.
8. **Hand over** — ticket, receipt, and boarding instructions.

### 6.3 Counter exceptions

| Scenario | Required behavior |
|---|---|
| Seat sold online moments earlier | Block sale, show conflict, offer alternatives |
| Customer abandons after seats are held | Release hold on timeout or manual cancel |
| Printer/device failure | Ticket remains valid digitally; reprint with audit trail |
| Wrong passenger details | Correct before issue; after issue, controlled correction with audit |
| Customer cancels immediately | Void before departure/issue window if allowed; otherwise refund workflow |
| Refund requested | Agent requests; supervisor/finance approves per threshold |
| Cash shortage/overage at close | Record variance, require explanation and supervisor sign-off |
| Network outage | **Do not sell.** Counters move to read-only mode per §6.4; manual procedure open (**Q-33**) |
| Duplicate ticket printed | Reprint with audit record; original remains valid (§6.5) |

**[C] Confirmed (D-05):** offline counter selling is prohibited in MVP. Counters operate read-only during outages.

### 6.4 Network outage behavior (D-05 confirmed)

When a counter loses connectivity to the shared inventory:

- **Stop selling immediately.** No new holds, confirmations, ticket sales, or cash collection for new tickets.
- **Do not issue an offline or handwritten ticket as a substitute** unless a separate manual procedure is explicitly approved. No such procedure is approved today (**Q-33**).
- **Operate read-only.** Where already-confirmed booking/ticket data is available, the agent may view it, but cannot create or change bookings, holds, cancellations, refunds, or seat assignments.
- **Keep existing tickets valid.** An outage at the counter does not invalidate tickets already confirmed or issued.
- **Do not extend holds offline.** Counter-held seats continue to follow system expiry rules; any extension must follow the approved system policy, and none is available during the outage.
- **Capture the exception.** Record the outage time, counter, agent, affected customers, and any manual action taken.
- **Reconcile after restoration.** Any transaction or customer commitment made during the outage must be reviewed and recorded; unresolved cases go to a supervisor.
- **Inform the customer clearly** and follow the approved manual procedure for directing them (for example, wait, use online booking, or another counter). The specific procedure is an open business decision.

**Open business decision (Q-33):** the manual outage procedure — customer handling, whether any paper fallback is allowed, who authorizes exceptions, how transactions are later recorded, and how cash is reconciled. Until approved, the default is **no sale during an outage**.

### 6.5 Counter cash-handling and failure scenarios

| Scenario | Required product behavior | Decision status |
|---|---|---|
| **Cash collected but booking confirmation fails** | Do not issue a ticket or tell the customer the seat is confirmed. Record a cash exception with amount, customer, trip, seat, agent, counter, and time. Notify a supervisor. Recheck seat availability. Retry confirmation only if the seat is still available and policy permits; otherwise resolve by refund or approved credit. Provide the customer a written acknowledgment. | Proposed handling; remediation policy open (**Q-38**) |
| **Duplicate payment recording** | Detect the duplicate; never count it twice in the shift. Reverse or void the duplicate with supervisor approval. Refund the customer if they were charged twice. Keep both the original and correction in the audit trail. | Proposed; authority open (**Q-39**) |
| **Printer failure after confirmation** | The booking remains confirmed. PNR/digital ticket is valid. Reprint at an authorized device when available; record the reprint. Do not create a new booking or resell the seat. | Proposed; reprint policy open (**Q-36**, **Q-39**) |
| **Transaction correction and cash reversal** | Never delete or overwrite the original transaction. Create a correction/reversal event referencing the original, with reason, supervisor approval, and shift impact. Reflect the cash reversal in the shift summary. | Proposed; authority open (**Q-39**) |
| **Ticket reprinting and audit history** | Only authorized roles may reprint. Every reprint records original ticket, time, agent, counter/device, reason, and copy indicator. The original ticket remains valid; reprint does not create a second seat sale. | Proposed; role scope open (**Q-36**, **Q-39**) |

---

## 7. Admin and Manager Workflows

**[A] The workflows in this section are proposed.** Role names and approval limits remain open (**Q-21**). They do not override the confirmed decisions D-01 to D-05.

### 7.1 Operations manager

- Create and publish schedules and trips; assign bus, route, and departure time.
- Adjust capacity/seat layout only through a controlled change (not after sales without an approved passenger-handling plan).
- Monitor live occupancy, sales pace, and counter activity.
- Handle delays: update trip status and notify affected passengers.
- Cancel a trip: stop sales, identify affected bookings, trigger refund/rebooking workflow.
- View manifests and coordinate boarding.
- Approve operational exceptions within authority.

### 7.2 Administrator

- Configure company profile, routes, stops, and trip templates.
- Manage buses and seat layouts (including multi-deck/sleeper if applicable).
- Configure fare rules, fees, discounts, and cancellation/refund policies.
- Manage counters, devices, agents, supervisors, and role assignments.
- Configure notification templates and payment/integration settings.
- Review audit logs and security events.
- Manage master data: passenger categories, reason codes, holiday calendars.

### 7.3 Finance / reconciliation

- Reconcile online payments against confirmed bookings and settlements.
- Reconcile counter shift cash/card/mobile collections against issued tickets.
- Verify refunds and track refund completion.
- Investigate variances, duplicate payments, chargebacks, and orphan transactions.
- Export accounting data and produce daily/monthly settlement reports.

### 7.4 Customer support

- Look up booking by PNR, mobile, or ticket number.
- Assist with corrections, cancellations, refunds, and reschedules within policy.
- Record complaint/incident and link it to the booking.
- Escalate policy exceptions to supervisor/finance.

---

## 8. Core Features and MVP Scope

### 8.1 Confirmed requirements (fixed for MVP)

These requirements are fixed because they come from the business brief or decisions D-01 to D-05. They are not proposals.

| ID | Confirmed requirement | Source |
|---|---|---|
| C-01 | One bus company operating multiple physical ticket counters | Business brief |
| C-02 | Passengers can book tickets online | Business brief |
| C-03 | Counter agents can sell tickets directly | Business brief |
| C-04 | Online and counter bookings share the same seat inventory | Business brief |
| C-05 | MongoDB is the confirmed database | Business brief |
| C-06 | Trips may have multiple stops, but MVP sells through-tickets only; no segment-based seat resale | D-01 |
| C-07 | Seat inventory is fully pooled across channels; no channel quotas | D-02 |
| C-08 | No intentional overbooking in MVP | D-03 |
| C-09 | Booking follows hold → pay → confirm; payment success never confirms without atomic validation of hold ownership and seat availability | D-04 |
| C-10 | No offline counter selling; counters operate read-only during an inventory outage | D-05 |

### 8.2 Proposed MVP features — awaiting approval

The features below are **proposed** to deliver the confirmed requirements. **None is approved yet.** A feature becomes confirmed only when the business signs it off and the referenced open questions are resolved.

| ID | Proposed feature | Why it is needed | Approval dependency |
|---|---|---|---|
| F-01 | Authentication and role-based access control | Separate passenger, counter, and back-office access | Q-21 |
| F-02 | Route, stop, schedule, and trip management | Publish trips with fare and capacity | Q-34 |
| F-03 | Bus and seat-layout management | Seat map must reflect the actual bus | Q-35 |
| F-04 | Live shared seat availability | Implements C-04 | C-04 confirmed; feature still proposed |
| F-05 | Seat hold and atomic confirmation | Implements C-09 and prevents double-booking | Q-04, Q-05 |
| F-06 | Online search, booking, and payment | Implements C-02 | Q-10, Q-11, Q-16, Q-42 |
| F-07 | E-ticket with PNR/QR | Provides a verifiable ticket | Q-44, Q-45 |
| F-08 | Counter sale, payment capture, and ticket printing | Implements C-03 | Q-16, Q-36, Q-38, Q-39 |
| F-09 | Booking lookup, cancellation, and basic refund | Supports passenger service | Q-12, Q-13, Q-14, Q-36 |
| F-10 | Trip cancellation handling | Stops sales and handles affected bookings | Q-19 |
| F-11 | Counter shift open/close and cash declaration | Cash accountability | Q-18, Q-38, Q-39 |
| F-12 | Core reports | Sales, occupancy, refunds, and shift visibility | Q-25 |
| F-13 | Audit log | Who did what, when, and from which counter/device | Q-39 |
| F-14 | Notifications | Booking confirmation and disruption alerts | Q-24, Q-37, Q-43 |
| F-15 | Read-only outage mode | Implements C-10 during connectivity loss | Q-33 |

### 8.3 Post-MVP features (not approved for MVP)

These are deferred or explicitly outside MVP. They are **not commitments**.

- Reschedule/change booking with fare difference (**Q-15**).
- Configurable discount and concession engine (**Q-09**, **Q-22**).
- Supervisor override and approval workflows beyond MVP controls (**Q-21**).
- Passenger self-service cancellation/refund tracking (**Q-12** to **Q-14**).
- Manifest and boarding validation (**Q-30**).
- Real-time operations dashboard.
- Accounting export and settlement reports — may be promoted to MVP if required at launch (**Q-25**).
- Additional language support — may be promoted to MVP depending on **Q-44**.
- Waiting list / sold-out alerts.
- Native mobile apps.
- Loyalty, referral, and coupon marketplace.
- Dynamic/AI pricing.
- Offline counter selling — **prohibited in MVP by D-05**; not approved for any future phase without a new business decision and a conflict-resolution design.
- Parcel/cargo ticketing.
- Multi-company or franchise marketplace.
- Agent commission engine.
- Advanced BI/data warehouse.
- Third-party OTA/aggregator integrations.

### 8.4 Scope rules

1. Confirmed requirements (C-01 to C-10) are fixed for MVP.
2. Proposed features (F-01 to F-15) are **not approved** until explicitly signed off.
3. Post-MVP items are not in MVP and must not be treated as committed.
4. If an open question makes a post-MVP item necessary at launch — for example language, receipts, or accounting export — it must be explicitly promoted to MVP with approval.
5. No feature may weaken C-09 or C-10.

---

## 9. Preventing Double-Booking (Critical Design Area)

This section defines **product behavior and rules**, not schema or code. The technical mechanism will be designed later, but it must satisfy these requirements.

### 9.1 Non-negotiable principles

1. **Single inventory authority.** Online and counter channels never keep separate seat counts. Both call the same reservation capability.
2. **Exclusive hold.** A seat can be held by only one booking attempt at a time, regardless of channel.
3. **Atomic confirmation.** Confirmation succeeds only if the seat is still held by the same booking and is not sold. The check-and-confirm must be one indivisible operation.
4. **No optimistic selling.** The UI must never imply a seat is secured until the hold/confirmation response says so.
5. **Idempotency.** Retries, double-clicks, and payment callbacks must not create duplicate bookings.
6. **Fail safe.** If inventory state cannot be verified, the system refuses the sale rather than risk a double sale.
7. **Payment success is not confirmation. [C] (D-04)** A successful payment authorizes nothing until the system atomically validates that the reservation is still owned by that booking and the seat is still available.
8. **No offline fallback. [C] (D-05)** A counter that cannot reach shared inventory must stop selling; it must not create a local sale that is synchronized later.

### 9.2 Seat lifecycle

`Available → Held → Confirmed → Cancelled/Refunded → Available`

- **Held** seats are unavailable to all other users.
- Hold has an owner (booking attempt), channel, and expiry.
- Expired holds release automatically, but only after the system confirms that no ticket is already confirmed for that seat.
- Cancelled/refunded tickets release the seat only if the trip has not departed and policy allows resale.
- A trip cancellation closes the entire inventory for that trip.
- A later hold can never displace an already-confirmed ticket, even if a payment succeeds afterward.

### 9.3 Hold policy (model confirmed; durations pending)

**[C] Confirmed (D-04):** hold → pay → confirm. The values below are **[A] proposed defaults**, not approved.

| Policy | Proposed value [A] | Notes |
|---|---|---|
| Online | 10 minutes | Enough to complete payment; auto-release on expiry |
| Counter | 5 minutes | Agent is actively serving the customer |
| Payment grace | 2 minutes after expiry | **Requires approval**; may avoid penalizing slow payments but creates conflict risk |

Three separate policies must not be conflated:

1. **Hold duration** — how long a seat is exclusively held.
2. **Payment grace** — whether a payment completing just after expiry may still confirm if the seat remains free.
3. **Hold extension** — whether an agent or supervisor may prolong a hold, for how long, and with what audit trail.

D-04 confirms only the hold → pay → confirm sequence. Durations, grace, and extension remain open (**Q-04**, **Q-05**). The proposed 2-minute grace is not approved.

### 9.4 Conflict scenarios and required outcomes

| # | Scenario | Required outcome |
|---|---|---|
| DB-1 | Online passenger and counter agent select the same last seat | Exactly one gets the hold; the other sees "seat no longer available" and alternatives |
| DB-2 | Two counter agents sell the same seat simultaneously | Same as DB-1; the losing agent must not issue a ticket. If cash was already collected, follow §6.5 |
| DB-3 | Two online passengers pay for the same held seat | Only the booking that owns the hold can confirm. A second payment is rejected or auto-refunded. Payment success never transfers seat ownership. |
| DB-4 | Hold expires while payment is in progress | The system must atomically revalidate ownership and availability. If the hold is expired, payment success does not authorize confirmation. If the seat is free and an approved grace policy applies, confirmation may proceed; otherwise auto-refund. Grace is open (**Q-04**). |
| DB-5 | Payment succeeds but confirmation response is lost | System reconciles idempotently; the booking is confirmed once, never twice. If ownership cannot be validated, auto-refund. |
| DB-6 | Agent holds seats, then abandons the counter | Hold expires; supervisor can release immediately. Manual release is audited. |
| DB-7 | Ticket cancelled after departure time | Seat is not resold; cancellation may be disallowed or refund-only |
| DB-8 | Trip is cancelled while seats are held/sold | All holds released, all bookings moved to disruption workflow |
| DB-9 | Duplicate booking submission | One booking; user sees the existing confirmation |
| DB-10 | Stale seat map on a passenger's device | The system re-validates at hold and confirm; stale selection is rejected |
| DB-11 | Payment succeeds after hold expiry and the seat was resold | Auto-refund the later payer; never displace the confirmed ticket holder |
| DB-12 | Hold was extended without authorization | The extension is invalid; treat the hold as expired and apply §9.6 |

### 9.5 Payment and confirmation ordering

**[C] Confirmed (D-04):** `hold → pay → atomic confirm → ticket`. **Payment success is necessary but not sufficient.** Before issuing a ticket, the system must atomically validate all of the following:

1. A hold exists for the seat.
2. The hold belongs to the same booking/reservation that paid.
3. The hold has not expired, or a separately approved grace policy applies.
4. The seat is still available and not confirmed to another booking.
5. The trip is still open for sale.

Only if every check passes may the system confirm the seat and issue the ticket. If any check fails, the system must **not** issue a ticket; it must auto-refund (or follow the approved credit policy), notify the customer, and record the exception. A payment success message, client redirect, or retry must never bypass this validation.

Confirmation must be idempotent: repeated payment callbacks or retries produce one confirmed booking only. Exact hold durations, payment grace, and hold extension remain open (**Q-04**, **Q-05**).

Alternative `reserve → pay later` is not recommended for MVP because it increases seat blocking and non-payment risk.

### 9.6 Expired hold and payment scenarios

| # | Scenario | Required outcome |
|---|---|---|
| EH-1 | Payment completes before hold expiry; ownership and seat valid | Atomic validation passes; confirm and issue ticket |
| EH-2 | Payment completes after expiry; seat is free; no approved grace | No confirmation. Auto-refund and notify. Seat remains available for others |
| EH-3 | Payment completes after expiry; seat is free; approved grace applies | Atomic validation passes within the approved grace; otherwise auto-refund |
| EH-4 | Payment completes after expiry; seat was sold to someone else | Auto-refund the later payment; never displace the confirmed ticket holder |
| EH-5 | Payment succeeds twice or callback is duplicated | One confirmation only; duplicate payment is refunded |
| EH-6 | Payment succeeds; confirmation service is temporarily unavailable | Record "payment received / confirmation pending"; reconcile; do not issue a ticket until validation succeeds; no duplicate booking |
| EH-7 | Hold was extended without authorization | Extension invalid; treat as expired under EH-2 or EH-4 |
| EH-8 | Payment succeeds; notification fails | Booking remains confirmed; retry and provide alternate retrieval path (**Q-37**) |

**Unresolved:** whether any grace period exists, its length, and whether holds may be extended remain business decisions (**Q-04**, **Q-05**). The default in this document is **no grace and no extension** until approved.

### 9.7 Operational safeguards

- Real-time monitoring of hold volume, confirmation failures, and payment/booking mismatches.
- Scheduled reconciliation for: paid-but-unconfirmed, confirmed-without-payment, expired-but-still-blocked, duplicate tickets, and duplicate payments.
- Alerts when payment succeeds after hold expiry, or when a payment cannot be matched to a booking.
- Alerts when a trip's confirmed seats exceed capacity (should be impossible; alert if it happens).
- Manual inventory override only by authorized admin, with reason and audit trail.
- Every hold extension, manual release, reprint, correction, and cash reversal is audited.
- Daily integrity report per trip: capacity vs held vs sold vs cancelled.
- Daily counter reconciliation report: tickets issued, cash collected, refunds/voids, unresolved cash exceptions.

### 9.8 Segment complexity (decided)

**[C] Confirmed (D-01):** trips may include intermediate stops, but the MVP sells **through-tickets only** (full route). A seat is therefore sold **once per trip**; intermediate stops do not create separate inventory segments.

If partial-journey/segment sales are introduced later (e.g., A→C and B→C on the same bus), a seat may be legitimately sold more than once for **non-overlapping segments**. That would change the entire inventory model, availability logic, and conflict handling, and must be treated as a major product decision — not a minor feature.

---

## 10. Business Rules and Operational Challenges

**[A] Rules in this section are proposed unless marked [C], [O], or tied to a decision.** They do not override D-01 to D-05 and are not approved until signed off.

### 10.1 Booking and ticketing rules (proposed unless tagged)

| ID | Rule | Status |
|---|---|---|
| BR-01 | One active ticket per seat per trip. Segment-based reuse is not supported in MVP. | [C] confirmed (D-01) |
| BR-02 | A ticket is valid only for the specified trip, date, and seat | [A] |
| BR-03 | Passengers must provide a valid mobile number for the lead booking | [A] |
| BR-04 | Maximum seats per online booking (proposed 6) | [A] |
| BR-05 | Counter booking limit may be higher, with supervisor approval above threshold | [A] |
| BR-06 | Guest checkout allowed; account optional | [A] |
| BR-07 | Ticket transfer/name change is not allowed in MVP | [A] |
| BR-08 | Fare is calculated by the system; manual price override only with authority | [A] |
| BR-09 | Online and counter base fares are identical unless channel pricing is approved | [A] |
| BR-10 | Discounts require a configured rule or supervisor approval | [A] |
| BR-11 | Seats are not resold after trip departure | [A] |
| BR-12 | Boarding requires a valid ticket/QR; no ticket, no boarding | [A] |
| BR-13 | Cancellation/refund is allowed only before the cutoff | [A] |
| BR-14 | Refunds return to the original payment method where possible | [A] |
| BR-15 | Counter cash refunds require supervisor approval above a threshold | [A] |
| BR-16 | All sales, discounts, voids, refunds, and overrides are audit-logged | [A] |
| BR-17 | A trip cannot be deleted after sales; it can only be cancelled | [A] |
| BR-18 | Seat layout cannot be changed after sales without an approved passenger-handling plan | [A] — Q-35 |
| BR-19 | System time zone and travel-date cutoffs must be explicit | [O] — Q-41 |
| BR-20 | Taxes/fees, if any, must be shown separately on the ticket | [O] — Q-45 |
| BR-21 | Payment success never confirms a booking without atomic validation of hold ownership and seat availability | [C] confirmed (D-04) |
| BR-22 | No offline selling; counters stop selling and operate read-only during an inventory outage | [C] confirmed (D-05) |
| BR-23 | An expired hold cannot be confirmed unless an approved grace policy applies and atomic validation passes | [A] — Q-04 |
| BR-24 | A reprint does not create a new ticket or seat sale; every reprint is audited | [A] — Q-36, Q-39 |
| BR-25 | Cash collected without a confirmed booking is recorded as an exception, not as a sale | [A] — Q-38 |
| BR-26 | Corrections and cash reversals never delete the original transaction; they are new audited events with approval | [A] — Q-39 |
| BR-27 | Multiple passengers in one booking, partial group acceptance, and per-passenger details require an approved policy | [O] — Q-10 |
| BR-28 | Boarding/alighting and destination rules under the through-ticket model require an approved policy | [O] — Q-34 |
| BR-29 | Bus replacement after tickets are sold requires an approved passenger-handling policy | [O] — Q-35 |

### 10.2 Pricing rules

- Base fare by route/trip/bus type.
- Passenger categories (adult/child/infant) — definitions and fares unknown (**Q-22**).
- Optional fees (booking fee, cancellation fee) — unknown (**Q-12**).
- Counter discounts and promotional codes — authority unknown (**Q-09**).
- Fare parity across channels — unknown (**Q-08**).
- Currency, rounding, and tax display — unknown; Bangladesh-specific confirmation required (**Q-40**, **Q-45**).
- Through-ticket fare and intermediate-stop rules — unknown (**Q-34**).

### 10.3 Cancellation and refund rules (to be defined)

Open decisions: **Q-12**, **Q-13**, **Q-14**, and **Q-19**. Must decide:
- Cutoff times (e.g., 24h/12h/6h before departure).
- Refund percentage or flat fee by window.
- Whether counter and online policies are identical.
- Refund method and expected completion time.
- Who can approve exceptions.
- Treatment of no-shows, missed trips, and company-caused cancellations.
- Whether reschedule is allowed instead of refund, and how fare differences are handled.

### 10.4 Counter and cash rules

- Every sale belongs to an open shift and a counter.
- Opening/closing cash float is recorded.
- Cash, card, and mobile collections are reported separately.
- Cash is collected only after a fare quote and within an active seat hold.
- If cash is collected but confirmation fails, the amount is recorded as an exception, not a sale. No ticket is issued until confirmation is valid; remediation follows **Q-38**.
- Duplicate payment records are detected and reversed; they are never counted twice in a shift.
- Voids, refunds, corrections, and cash reversals require a reason and reduce the shift total.
- Transaction corrections are new auditable events; agents cannot delete or overwrite the original.
- Reprinting an existing ticket does not create a new booking; every reprint is logged with reason.
- Cash variances require supervisor sign-off.
- Unresolved cash exceptions remain visible at shift close and must be carried forward.
- Counter devices should be identifiable (for audit and troubleshooting).

### 10.5 Trip disruption rules

- Delay: update status, notify affected passengers, keep tickets valid.
- Cancellation: stop sales, release holds, notify all bookings, refund or rebook per policy (**Q-19**).
- **Bus substitution after tickets are sold:** the passenger-handling policy is unresolved (**Q-35**). Proposed behavior is to preserve seat numbers where possible and notify affected passengers; this is not approved.
- Overcrowding/denied boarding: escalation and compensation policy required.

### 10.6 Operational challenges

| Challenge | Risk | Proposed mitigation |
|---|---|---|
| Concurrent online/counter demand | Double-booking | Exclusive holds + atomic confirmation + conflict UX |
| Payment gateway latency/failure | Seats blocked or paid without ticket | Hold expiry, idempotency, auto-refund reconciliation |
| Counter network outage | Agents tempted to sell offline | D-05 read-only mode; no sale until connectivity returns; manual procedure open (**Q-33**) |
| Cash collected but confirmation fails | Customer paid without a ticket; cash mismatch | Exception record, supervisor review, recheck availability, refund/credit per **Q-38** |
| Duplicate payment recording | Overstated shift, customer overcharged | Duplicate detection, reversal with approval, audit trail (**Q-39**) |
| Printer failure after confirmation | Customer lacks a printed ticket | Digital ticket remains valid; authorized reprint with audit (**Q-36**, **Q-39**) |
| Notification failure after payment | Customer unaware of confirmed booking | Retry and alternate retrieval path (**Q-37**) |
| Cash reconciliation errors | Revenue leakage, disputes | Shift-based cash declaration and supervisor verification |
| Discount/refund abuse | Financial loss | Role limits, reason codes, approvals, audit |
| Stale seat maps | False availability | Server-side validation at every transition |
| Trip disruptions | Mass refunds and complaints | Bulk disruption workflow and notifications |
| Peak load (holidays) | Slow search/booking | Performance targets, load testing, queueing if needed |
| Multiple counters, one trip | Agents compete for seats | Same inventory authority; no counter-specific quotas unless approved |
| Duplicate passenger bookings | Seat hoarding | Booking limits, hold TTL, monitoring |
| Printing/device failure | Boarding disputes | Digital ticket fallback, reprint audit |
| Data retention/privacy | Compliance risk | Retention policy, PII minimization, access control |

---

## 11. Non-Functional Requirements

| Area | Requirement | Status / dependency |
|---|---|---|
| **Database** | MongoDB | **[C] Confirmed** |
| **Inventory consistency** | Strong consistency for seat hold/confirm; zero tolerated double-sales | [C] derived from C-04; [A] technical target |
| **Availability** | 99.9% during operating hours; planned maintenance outside peak | [A] — Q-32 |
| **Performance** | Trip search p95 < 2s; seat map p95 < 1.5s; confirmation p95 < 3s excluding payment provider | [A] — Q-32 |
| **Scalability** | Support peak online concurrency and all counters simultaneously; horizontal scaling | [A] — Q-26, Q-32 |
| **Reliability** | Automatic retry/reconciliation; no lost paid bookings; graceful degradation to read-only | [C] derived from C-09/C-10; [A] targets |
| **Security** | RBAC, MFA for privileged roles, encryption in transit/at rest, PCI DSS handled by payment provider, OWASP controls | [A] — Q-21 (roles); security controls to be confirmed |
| **Auditability** | Immutable audit trail for financial and inventory actions; retained per policy | [A] — Q-28, Q-39 |
| **Privacy** | Collect minimum PII; defined retention; access logging; consent where required | [A] — Q-23, Q-28 |
| **Backup/DR** | Proposed RPO ≤ 15 min, RTO ≤ 1 hour; restore tested regularly | [A] — Q-32 |
| **Observability** | Centralized logs, metrics, alerts for booking failures, inventory mismatches, payment errors | [A] |
| **Accessibility** | WCAG 2.1 AA for passenger web | [A] |
| **Localization** | Language(s), currency, date/time format, and time zone | [O] — Q-29, Q-40, Q-41, Q-44 |
| **Payments** | Local online and counter methods, settlement, and refunds | [O] — Q-16, Q-42 |
| **Notifications** | SMS/email delivery, sender identity, fallback, and cost bearer | [O] — Q-24, Q-37, Q-43 |
| **Receipts** | Thermal/digital ticket and tax/VAT receipt content | [O] — Q-45 |
| **Compatibility** | Modern mobile/desktop browsers; 80mm thermal printers at counters | [A] |
| **Maintainability** | Clear module boundaries; configuration over code for fares/policies | [A] |
| **Compliance** | Bangladesh transport, tax/invoice, consumer-protection, and data regulations | [O] — Q-27, Q-46 |

**[O]** Concrete targets for availability, latency, concurrency, RPO/RTO, and retention need business/technical approval (**Q-28**, **Q-32**).

---

## 12. Assumptions and Resolved Decisions Register

> **Resolved on 07 Dec 2026:** A-01, A-02, A-05, and A-11 are now confirmed decisions (D-01, D-02, D-04, D-05). A-03 is confirmed for MVP only; overbooking policy is deferred. Rows are retained for traceability. **Added in v0.3:** A-25 to A-34 capture the review findings; they are either confirmed or explicitly open.

| ID | Assumption | Why it matters | Proposed default | Status |
|---|---|---|---|---|
| A-01 | Trips may have multiple stops, but only through-tickets (full route) are sold in MVP | Defines whether inventory is per trip or per segment | Through-tickets only; one seat per trip | **Confirmed — D-01** |
| A-02 | Inventory is fully pooled; no online/counter quota | Affects fairness and channel strategy | Fully pooled | **Confirmed — D-02** |
| A-03 | No intentional overbooking in MVP; revisit after no-show data | Affects revenue and disruption policy | Zero overbooking for now | **Confirmed for MVP — D-03** |
| A-04 | Online hold = 10 min; counter hold = 5 min | Prevents seat blocking | As stated | Open — Q-04 |
| A-05 | Payment before confirmation | Avoids unpaid reservations | Hold → pay → confirm | **Confirmed — D-04** |
| A-06 | Online payment via a third-party gateway | Security and reconciliation | Gateway-hosted payment | Open — Q-16, Q-42 |
| A-07 | Guest checkout is allowed | Conversion vs data capture | Allowed | Open — Q-11 |
| A-08 | Max 6 seats per online booking | Prevents hoarding | 6 | Open — Q-10 |
| A-09 | Base fare is identical online and at counter | Customer fairness | Identical | Open — Q-08 |
| A-10 | Agents can apply only pre-approved discounts | Fraud control | Rule-based only | Open — Q-09 |
| A-11 | Counter sales require live inventory connectivity; no offline mode | Inventory integrity | No offline selling | **Confirmed — D-05** |
| A-12 | Refunds go to the original payment method where possible | Finance and customer expectations | Original method | Open — Q-14 |
| A-13 | Cancellation cutoffs and fees are configurable | Policy flexibility | Tiered by time before departure | Open — Q-12 |
| A-14 | Counter cash refunds need supervisor approval | Fraud control | Above a threshold | Open — Q-21 |
| A-15 | Ticket is digital with QR; print is optional at counter | Boarding and cost | QR + print | Open — Q-45 |
| A-16 | Notifications via SMS and email | Reach and cost | SMS + email | Open — Q-24 |
| A-17 | Passengers can cancel online | Convenience | Yes, per policy | Open — Q-12 |
| A-18 | Reschedule is post-MVP | Scope control | Post-MVP | Open — Q-15 |
| A-19 | Conductor/boarding validation is post-MVP | Scope control | Post-MVP | Open — Q-30 |
| A-20 | English + one local language, single currency | UX and compliance | Confirm language/currency | Open — Q-29 |
| A-21 | One company, one brand, one fare rulebook | Confirmed scope | Yes | **Confirmed** |
| A-22 | Counters are company-operated, not franchises | Cash and control model | Company-operated | Open — Q-17 |
| A-23 | Admin can manually override inventory only with audit | Operational safety | Restricted + audited | Open — Q-21 |
| A-24 | Trip cancellation triggers refund or rebooking per policy | Customer protection | Refund by default | Open — Q-19 |
| A-25 | Counters stop selling and operate read-only during an inventory outage | Protects shared inventory | Read-only; no local sale | **Confirmed — D-05** |
| A-26 | A manual counter outage procedure is required | Agents need a consistent customer-handling path | No sale until procedure is approved | Open — Q-33 |
| A-27 | Multiple passengers may book together; party size and partial acceptance may be limited | Affects booking UX and group handling | 6 online max; partial policy TBD | Open — Q-10 |
| A-28 | Through-tickets only, but boarding/alighting at intermediate stops may be allowed | Affects passenger rules and seat maintenance | Policy TBD | Open — Q-34 |
| A-29 | Bus replacement after tickets are sold may be required | Affects seat maps and passenger rights | Policy TBD | Open — Q-35 |
| A-30 | Agents may look up and reprint bookings only within an approved scope | Fraud and privacy control | Scope TBD | Open — Q-36 |
| A-31 | Notification failure after payment needs a fallback | Customers must retrieve tickets | Retry + alternate path | Open — Q-37 |
| A-32 | Cash collected but unconfirmed needs a remediation policy | Financial and customer impact | Exception + supervisor review | Open — Q-38 |
| A-33 | Correction, cash reversal, and reprint authority needs limits | Fraud and audit control | Supervisor approval | Open — Q-39 |
| A-34 | Bangladesh-specific locale, payment, SMS, receipt, and regulatory rules are unknown | Launch compliance and UX | No assumptions | Open — Q-40 to Q-46 |

---

## 13. Questions Register (Open and Resolved)

**Question ID reference map.** All IDs are defined once below; this table is a lookup aid, not a second set of questions. These six IDs are the ones most often cross-referenced in the document; v0.3 corrects earlier references that pointed to unrelated questions.

- **Q-21** — Roles and approval limits: role set, discounts, refunds, voids, cash corrections.
- **Q-22** — Seat and fare rules: gender/ladies seats, child/infant fares, family seating.
- **Q-24** — Notification channels: SMS, email, WhatsApp, push, cost bearer.
- **Q-25** — Reports and exports: sales, occupancy, refunds, shift, accounting export.
- **Q-29** — Locale: language, currency, time zone (with Q-40, Q-41, Q-44).
- **Q-32** — NFR targets: availability, latency, concurrency, RPO/RTO.

> **Resolved on 07 Dec 2026:** Q-01 (D-01), Q-02 (D-02), Q-03 (D-03, MVP only), Q-06 (D-04), and Q-20 (D-05). **Q-04's payment model is confirmed (D-04); exact durations, grace, and hold extension remain open.** Q-21, Q-22, Q-24, Q-25, Q-29, and Q-32 are unique and correctly scoped.

### 13.1 Critical — blocks inventory and booking design

| ID | Question | Why it matters | Proposed default / status |
|---|---|---|---|
| Q-01 | Do trips have intermediate stops where the same seat can be sold for non-overlapping segments? | Determines whether inventory is per trip or per segment; major scope impact | **Resolved:** multiple stops, through-ticket only (D-01) |
| Q-02 | Is inventory fully pooled, or do counters/online get quotas? | Fairness, channel strategy, and conflict behavior | **Resolved:** fully pooled (D-02) |
| Q-03 | Is any overbooking allowed (e.g., 2–5% like airlines)? | Revenue vs disruption risk | **Resolved for MVP:** no overbooking; revisit later (D-03) |
| Q-04 | What are the exact online and counter hold durations, the payment grace period, and the grace behavior after expiry? | Directly affects double-booking, abandoned carts, and refunds | Model confirmed (D-04); durations/grace open. Proposed 10/5 min + 2 min grace; default **no grace** until approved |
| Q-05 | Can agents/supervisors extend a hold? Under what limit, with what approval and audit? | Prevents abuse and seat blocking | Proposed: supervisor only, max +5 min, audited; open |
| Q-06 | If payment succeeds after hold expiry and the seat is taken, is the policy auto-refund? | Customer experience and finance | **Resolved:** auto-refund + notify (D-04) |
| Q-07 | Are seat numbers mandatory, or is auto-assignment allowed? | UX and inventory complexity | Passenger selects; auto-assign optional; open |

### 13.2 High — blocks pricing, refunds, and counter operations

| ID | Question | Why it matters | Proposed default / status |
|---|---|---|---|
| Q-08 | Are online and counter fares identical? | Channel conflict and customer trust | Identical base fare; open |
| Q-09 | Who can give discounts, and up to what percentage? | Fraud and margin control | Pre-approved rules; supervisor exceptions; open |
| Q-10 | Multiple passengers within one booking: what is the maximum party size online and at counter, how is partial availability handled, and what details are required per passenger? | Affects group sales, hold size, booking UX, and passenger records | 6 online; higher at counter with approval; partial-group policy TBD; open |
| Q-11 | Is guest checkout allowed? | Conversion vs account data | Yes; open |
| Q-12 | Cancellation cutoff windows and refund percentages/fees? | Core policy and finance | Tiered: 24h/12h/6h; open |
| Q-13 | Are counter and online cancellation policies identical? | Consistency vs operational reality | Identical; open |
| Q-14 | Refund method and expected completion time? | Customer expectations and reconciliation | Original method, 5–10 business days; open |
| Q-15 | Can a booking be rescheduled? Fee/fare-difference rules? | Scope and policy | Post-MVP; open |
| Q-16 | What are the accepted online and counter payment methods? | Integrations and cash handling | Online: card/mobile wallet; counter: cash/card/mobile; confirm local methods in **Q-42** |
| Q-17 | Are counters company-owned or franchise/agent-owned? | Cash control, commissions, permissions | Company-owned; open |
| Q-18 | What are the shift opening float, closing, and variance rules? | Financial control | Mandatory float + supervisor sign-off; open |
| Q-19 | How should company-caused trip cancellations be handled — refund, rebook, compensation? | Customer protection and cost | Refund by default; rebook if possible; open |
| Q-20 | Is offline counter selling allowed in MVP? | Inventory integrity vs resilience | **Resolved:** no offline selling in MVP (D-05) |

### 13.3 Medium — needed before build or launch

| ID | Question | Why it matters | Proposed default / status |
|---|---|---|---|
| Q-21 | Which roles exist, and what approval limits apply to discounts, refunds, voids, cash corrections, and reprints? | RBAC, fraud control, and workflow design | As proposed in §4; open |
| Q-22 | Are gender/ladies-only seats, child/infant fares, or family seating rules required? How are they defined and enforced? | Seat map and fare logic | Configurable, off by default until confirmed; open |
| Q-23 | What passenger details are mandatory (NID, age, gender)? | Privacy and compliance | Name + mobile; others optional; open |
| Q-24 | Notification channels: SMS, email, WhatsApp, push? Who pays? | Cost and reach | SMS + email; open |
| Q-25 | What reports and accounting exports are required at launch? | Finance operations | Sales, occupancy, refunds, shift summary; open |
| Q-26 | What are the expected launch scale: routes, trips/day, counters, peak concurrent users? | Performance and architecture | To be provided; open |
| Q-27 | What are the general tax/invoice and regulatory requirements? | Compliance and ticket format | Confirm with finance/legal; Bangladesh-specific detail in **Q-45**, **Q-46** |
| Q-28 | Data retention period for bookings, PII, and audit logs? | Compliance and storage | 7 years for financial records; open |
| Q-29 | Which language(s), currency, and time zone should the product use? | UX and correctness | Confirm; Bangladesh-specific detail in **Q-40**, **Q-41**, **Q-44** |
| Q-30 | Is conductor boarding validation in MVP? | Scope and operations | Post-MVP; open |
| Q-31 | Are there existing systems (accounting, SMS, payment) to integrate? | Integration scope | None assumed; open |
| Q-32 | What availability/latency/concurrency/RPO/RTO targets does the business require? | NFR and cost | As proposed in §11; open |

### 13.4 Operational questions identified in review

| ID | Question | Why it matters | Proposed default / status |
|---|---|---|---|
| Q-33 | What is the approved manual procedure when a counter loses inventory connectivity? | D-05 prohibits offline selling, but customer handling, paper fallback, authorization, recording, and reconciliation are undefined | No sale during outage; direct customer to online/another counter; supervisor logs; open |
| Q-34 | Under the through-ticket model, can passengers board or alight at intermediate stops? Is the fare always full-route? What destination data is captured? | Defines passenger rules while preserving one seat per trip (D-01) | Full-route only; intermediate stops operational; no partial boarding until approved; open |
| Q-35 | If a bus must be replaced after tickets are sold, how are seats remapped, passengers notified, and refunds/rebookings handled? | Protects passenger rights and prevents seat-map conflicts | Preserve seat numbers where possible; notify; detailed policy TBD; open |
| Q-36 | Can counter agents look up and reprint any booking, or only their own counter/shift? What identity checks and reprint limits apply? | Fraud, privacy, and operational flexibility | Own counter/shift only; supervisor broader; audited; open |
| Q-37 | If SMS/email fails after a successful payment, what fallback ensures the passenger can retrieve the ticket? | Prevents "paid but no ticket" support incidents | Booking remains confirmed; retry, on-screen PNR, and alternate retrieval path; open |
| Q-38 | If cash is collected but confirmation fails, what is the approved remediation and customer receipt? | Protects cash accuracy and customer trust | Record exception; supervisor review; refund or approved credit; open |
| Q-39 | Who may correct a transaction, reverse cash, void a ticket, or reprint, and what audit/approval is required? | Prevents fraud and unreconciled cash | Supervisor approval; no deletion; full audit; open |

### 13.5 Bangladesh-specific discovery questions

No answers are assumed. Examples are illustrative only. These questions refine **Q-27** and **Q-29**; business, finance, and legal must answer them.

| ID | Question | Why it matters | Proposed default / status |
|---|---|---|---|
| Q-40 | Which currency or currencies must be supported, and what rounding, tax display, and cash-change rules apply? | Pricing, payments, receipts, and accounting | No assumption; open |
| Q-41 | Which time zone should govern trip times, sales cutoffs, and reports (for example, Asia/Dhaka)? How should trips crossing midnight be handled? | Prevents date/time and cutoff errors | No assumption; open |
| Q-42 | Which local payment methods and providers must be supported online and at counters — mobile financial services (for example, bKash, Nagad, Rocket), debit/credit cards, bank payments, cash — and what settlement/refund rules apply? | Payment integration, refunds, and reconciliation | No assumption; open |
| Q-43 | Which SMS sender ID/aggregator, delivery reliability, language, cost bearer, and fallback channel are required? | Ticket delivery and customer communication | No assumption; open |
| Q-44 | Which languages and numerals must the passenger and counter interfaces support (for example, Bangla, English, Bangla numerals), and what content requires translation? | Accessibility, adoption, and support cost | No assumption; open |
| Q-45 | What receipt and ticket formats are required (thermal print, digital, VAT/tax invoice), and what mandatory fields must appear? | Compliance, boarding, and customer proof of purchase | No assumption; open |
| Q-46 | Which Bangladesh transport, tax, consumer-protection, data-protection, and e-ticket regulations apply, and what retention, manifest, or reporting obligations follow? | Legal launch readiness and audit obligations | No assumption; open |

---

## 14. Recommended Next Steps

1. **Approve Stage 01** and confirm that D-01 to D-05 remain unchanged.
2. **Resolve the remaining inventory and payment questions:** Q-04, Q-05, and Q-07. Q-01, Q-02, Q-03, and Q-06 are closed.
3. **Resolve the operational review questions:** Q-33 to Q-39, especially the manual outage procedure, cash-collected-but-unconfirmed remediation, and reprint/correction authority.
4. **Lock pricing, cancellation, and refund policy:** Q-08 to Q-19.
5. **Resolve Bangladesh-specific questions:** Q-40 to Q-46 with finance, operations, and legal.
6. **Confirm launch scale and integrations:** Q-26 and Q-31.
7. **Only after Stage 01 approval**, proceed to Stage 02 (PRD and wireframes for the two sales channels and back office).
8. **After Stage 02**, design the data model and concurrency approach against §9, and run a double-booking test strategy with concurrent online/counter simulations.

### 14.1 Stage 01 approval gate

Stage 01 is ready for approval when:

- D-01 to D-05 are accepted without change.
- The confirmed requirements C-01 to C-10 are accepted.
- Proposed features F-01 to F-15 are understood as **not approved** until separately signed off.
- Open questions have named owners and target decision dates.
- No unresolved contradiction remains in the document.

**Recommendation:** approve Stage 01 with the open questions tracked as discovery actions. The document is structurally complete, the confirmed decisions are preserved, and no material contradiction remains. Approval should not be read as approval of the proposed features or open-question defaults.

**Stage 02 must not begin until written Stage 01 approval is received.**

---

## Appendix — Definitions

| Term | Meaning |
|---|---|
| Trip | A specific bus departure on a date/time for a route |
| Schedule | Recurring template from which trips are generated |
| Seat hold | Temporary exclusive reservation of a seat before payment/confirmation |
| Hold expiry | The moment a hold stops being valid; the seat returns to available after validation |
| Payment grace | An optional, unapproved period after hold expiry in which a payment may still confirm if the seat is free |
| Hold extension | An optional, unapproved prolongation of a hold, subject to authority and audit |
| Through-ticket | A ticket for the full route; intermediate stops are not separate bookable segments in MVP |
| PNR | Unique booking reference |
| Counter | Physical sales location |
| Read-only outage | Counter mode during loss of inventory connectivity: view only, no selling (D-05) |
| Shift | An agent's working session with opening/closing cash reconciliation |
| Manifest | List of confirmed passengers for a trip |
| Segment | A portion of a route between two stops. Not used for inventory in MVP under D-01; relevant only if segment sales are later approved |
| Void | Cancelling a ticket before it is issued/finalized |
| Refund | Returning money for a confirmed, cancelled ticket |
| Cash exception | Cash collected without a confirmed ticket, or a cash discrepancy requiring supervisor review |
| Cash reversal | An audited correction that reverses a previously recorded cash transaction without deleting it |
| Reprint | A new copy of an existing ticket; it does not create a new booking or seat sale |
