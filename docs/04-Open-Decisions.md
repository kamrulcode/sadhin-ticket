# Open Decisions Register
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 02 — Open Decisions Register |
| Version | 0.1 |
| Date | 10 December 2026 |
| Status | Draft for approval |
| Business baseline | Stage 01 v0.4 (10 December 2026) |
| Companion documents | `02-Product-Requirements-Document.md`, `03-User-Stories.md` |
| Purpose | Record every unresolved business decision, why it matters, what must be confirmed, and what it blocks |

### Source hierarchy

1. **`Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx`** — authoritative business baseline and origin of O-01 to O-15.
2. **`Bus_Ticket_System_Flow_Diagram.md`** — booking, overlap, outage, and state-lifecycle behavior.
3. **`PRODUCT-DISCOVERY.md` v0.3** — historical only; superseded where it conflicts with v0.4.

### Important rule

This register does **not** decide policy. It frames decisions. Anything described as a "suggested starting point" is explicitly marked as **not approved** and must not be implemented as though it were a confirmed rule.

---

## 1. Status Model

| Status | Meaning | Implementation consequence |
|---|---|---|
| **Open** | Decision not made. | Do not implement the dependent behavior. |
| **In review** | Options are being evaluated by the owner. | Do not implement against a guess; prototype only with explicit approval. |
| **Deferred** | Consciously postponed; MVP uses a documented, approved workaround or excludes the feature. | The workaround must be written into the PRD before build. |
| **Closed** | Decision approved and recorded. | Requirement status may move from `[O]` to `[C]`. |

| Blocking level | Meaning |
|---|---|
| **Hard blocker** | Multiple MVP flows cannot be built or tested correctly until this is closed. |
| **Flow blocker** | One major flow is blocked or can only be built partially. |
| **Scoped blocker** | One feature or report is blocked; the rest of MVP can proceed. |
| **Non-blocking** | Needed before launch or before the relevant phase, but not before initial build. |

---

## 2. Confirmed Decisions (Reference — Do Not Reopen)

These are fixed by Stage 01 v0.4. Open decisions may refine their implementation, but may not contradict them.

| ID | Confirmed decision | Consequence |
|---|---|---|
| D-01 (revised) | Segment-based journeys; any valid forward origin–destination pair. | Fare and availability are segment-based. The old through-ticket-only rule is retired. |
| D-02 | One bus company, multiple physical counters, plus online booking. | Single-company tenant model; multiple counter locations and users. |
| D-03 | Seat inventory fully pooled across online and counters; no channel quotas. | All channels compete for the same inventory. |
| D-04 | No intentional overbooking in MVP. | Confirmed occupancy per segment never exceeds physical seat capacity. |
| D-05 | Booking lifecycle is hold → pay → confirm. | Payment success alone never confirms a ticket. |
| D-06 | No offline counter selling in MVP. | Counters go read-only when inventory is unreachable. |
| D-07 | MongoDB is the database. | Data model and concurrency design must respect its atomicity and transaction capabilities. |
| D-08 | shadcn/ui for UI components; Better Auth for authentication. | Better Auth handles identity/session; application-level RBAC remains a product responsibility. |

---

## 3. Decision Register Overview

| ID | Decision | Owner (Stage 01) | Blocking level | Status |
|---|---|---|---|---|
| O-01 | Official stop spelling and Bhanga/Vagga display name | Product owner / operations | Scoped blocker | Open |
| O-02 | Route direction and return-direction requirement | Operations | Flow blocker | Open |
| O-03 | Fare matrix method | Product owner / finance | Hard blocker | Open |
| O-04 | Hold duration, payment grace, extension authority | Operations / finance | Hard blocker | Open |
| O-05 | Payment providers and counter payment methods | Finance | Hard blocker | Open |
| O-06 | Cancellation cutoffs, refunds, fees, timelines | Management / finance | Hard blocker | Open |
| O-07 | Guest checkout vs account; minimum passenger fields | Product owner | Hard blocker | Open |
| O-08 | Role matrix and authority limits | Management | Hard blocker | Open |
| O-09 | Counter ownership, shifts, opening/closing cash | Operations / finance | Hard blocker | Open |
| O-10 | Ticket format, QR, print size, channels, receipt/VAT | Operations / finance | Flow blocker | Open |
| O-11 | Language, numerals, currency, time zone | Product owner | Scoped blocker | Open |
| O-12 | Boarding/alighting validation and conductor manifest | Operations | Scoped blocker | Open |
| O-13 | Expected scale | Product owner / engineering | Non-blocking | Open |
| O-14 | Outage procedure and cash-collected-but-unconfirmed remediation | Operations / finance | Flow blocker | Open |
| O-15 | Retention, privacy, backups, compliance | Management / legal | Scoped blocker | Open |
| O-16 | Multi-passenger policy and party size | Product owner | Flow blocker | Open |
| O-17 | Notification failure fallback | Product owner / operations | Scoped blocker | Open |
| O-18 | Counter lookup and reprint scope | Operations | Scoped blocker | Open |
| O-19 | Fare effective dates and approval workflow | Finance | Scoped blocker | Open |
| O-20 | Bus replacement and seat-layout change handling | Operations | Flow blocker | Open |
| O-21 | Trip cancellation and disruption policy | Management / operations | Flow blocker | Open |
| O-22 | Report catalogue, filters, exports | Management / finance | Scoped blocker | Open |
| O-23 | Performance targets | Product owner / engineering | Non-blocking | Open |
| O-24 | Passenger categories, concessions, discounts, fees | Management / finance | Flow blocker | Open |

O-16 to O-24 were introduced during Stage 02 because the PRD and stories exposed gaps that Stage 01 listed only as prose bullets. They use the same register format and must be approved with the rest.

---

## 4. Detailed Decisions

### O-01 — Official stop spelling and Bhanga/Vagga display name

| Field | Detail |
|---|---|
| **Why it matters** | Stop names appear in search, seat maps, tickets, manifests, reports, and notifications. Hard-coding a name that later changes creates inconsistent tickets and passenger confusion. |
| **What must be confirmed** | The official spelling of every stop; whether the terminal is displayed as *Vagga*, *Bhanga*, *Vanga*, or another official form; whether aliases are accepted in search; which name appears on the ticket. |
| **Options** | (a) One official display name plus search aliases; (b) official name only, no aliases; (c) dual display such as "Vagga (Bhanga)". |
| **Stage 01 signal** | Stop names, aliases, and the official Bhanga/Vagga display name must be configurable, not hard-coded. No final name was chosen. |
| **Affected requirements** | FR-003; US-002, US-033; AC-01. |
| **Blocks** | Stop master data, ticket templates, and search UX. |
| **Closure evidence needed** | Written confirmation of the official name list and alias policy. |

### O-02 — Route direction and return-direction requirement

| Field | Detail |
|---|---|
| **Why it matters** | Segment validation, trip search, and fare keys all depend on direction. If return trips are required, a separate direction-specific route must exist; otherwise reverse searches must be rejected. |
| **What must be confirmed** | Whether MVP sells only the baseline forward route `Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga)`, or also a return route; if return is required, the exact stop order and whether it mirrors the forward route. |
| **Options** | (a) Forward only for MVP; (b) forward plus a separately configured return route; (c) bidirectional trips modeled as two routes from day one. |
| **Stage 01 signal** | Reverse-direction travel "requires a separately configured return-direction route/trip." Requirement itself is unconfirmed. |
| **Affected requirements** | FR-004, FR-013, FR-014; US-002, US-032; AC-03. |
| **Blocks** | Trip search, fare matrix shape, trip creation. |
| **Closure evidence needed** | Confirmed direction scope and, if applicable, the return stop sequence. |

### O-03 — Fare matrix method

| Field | Detail |
| --- | --- |
| **Why it matters** | Every sellable segment needs a price. The method determines how fares are maintained, how many records exist, how changes are applied, and whether a missing fare can block a sale. |
| **What must be confirmed** | Whether fares are manually configured per origin–destination pair, derived from distance, or derived from a segment-rate formula; rounding rules; whether a missing fare blocks sale. |
| **Options** | (a) Manual pair fare matrix per route and direction; (b) distance-based calculation; (c) segment-rate or stage-based formula; (d) hybrid with manual overrides. |
| **Stage 01 signal** | Recommended MVP approach is a configurable fare matrix with a fare for each valid pair. **Not approved.** Formula and rounding must be approved if used. |
| **Affected requirements** | FR-040 to FR-044; US-003, US-007, US-014, US-048, US-054; AC-19, AC-20. |
| **Blocks** | Search results, booking quote, counter sale, refund basis, fare reports. |
| **Closure evidence needed** | Approved method, rounding rule, and a complete fare table for all valid forward pairs. |

### O-04 — Hold duration, payment grace, and extension authority

| Field | Detail |
|---|---|
| **Why it matters** | Holds protect a seat during checkout. Too long reduces sellable inventory; too short causes payment-after-expiry failures. Grace and extension rules decide whether a late payment can still confirm, which directly affects D-05 and refund volume. |
| **What must be confirmed** | Online hold duration; counter hold duration; whether any payment grace exists after expiry; who may extend a hold, for how long, and with what reason code; what happens if a late payment arrives after a newer reservation exists. |
| **Options** | (a) Fixed short hold with no grace; (b) fixed hold with a bounded grace window; (c) supervisor-only reason-coded extension; (d) channel-specific durations. |
| **Stage 01 signal** | Suggested starting points — online 10 minutes, counter 5 minutes, no grace initially, supervisor-only short extension — are explicitly **proposed and not approved**. |
| **Affected requirements** | FR-018, FR-019, FR-023; US-005, US-008, US-018, US-031, US-051, US-052; AC-06, AC-08. |
| **Blocks** | Hold engine, payment reconciliation, counter workflow. |
| **Closure evidence needed** | Approved durations, grace decision, and extension authority. A late payment must never override a newer reservation. |

### O-05 — Payment providers and counter payment methods

| Field | Detail |
|---|---|
| **Why it matters** | The booking lifecycle, reconciliation, refunds, and shift cash reporting all depend on which payment methods exist and how each is verified. |
| **What must be confirmed** | The online gateway/provider; supported counter methods (cash, card, bKash, Nagad, Rocket, other); which methods support automatic refunds; settlement timing; provider reference format. |
| **Options** | (a) One online provider, cash plus card at counter; (b) online provider plus mobile financial services; (c) multiple providers with method-specific reconciliation. |
| **Stage 01 signal** | Provider and methods explicitly open. No provider selected. |
| **Affected requirements** | FR-026, FR-034, FR-045, FR-047; US-008, US-020, US-039; AC-09, AC-10. |
| **Blocks** | Online payment, counter payment recording, refunds, settlement reconciliation. |
| **Closure evidence needed** | Approved provider list, counter method list, and refund capability per method. |

### O-06 — Cancellation cutoffs, refunds, fees, and timelines

| Field | Detail |
|---|---|
| **Why it matters** | Cancellation releases inventory and moves money. Without an approved policy, the system cannot decide whether a cancellation is allowed, how much is refunded, or who may approve it. |
| **What must be confirmed** | Cancellation cutoffs before departure; refund percentages or fee structure; whether refunds are cash, provider reversal, or credit; processing time expectations; treatment of no-shows; treatment after departure; company-caused cancellation handling. |
| **Options** | (a) Tiered refund by time before departure; (b) flat cancellation fee; (c) no refunds, credit only; (d) full refund for company-caused cancellations only. |
| **Stage 01 signal** | Policy explicitly open; no percentages or cutoffs were approved. |
| **Affected requirements** | FR-022, FR-029, FR-036, FR-046, FR-048; US-010, US-023, US-041, US-045; AC-18. |
| **Blocks** | Passenger cancellation, counter refunds, refund approval limits, finance reporting. |
| **Closure evidence needed** | Written refund table, approval thresholds, and refund method per payment type. |

### O-07 — Guest checkout versus account, and minimum passenger fields

| Field | Detail |
|---|---|
| **Why it matters** | This decides the passenger data model, retrieval verification, privacy scope, and the booking form. It also affects whether support can identify a passenger safely. |
| **What must be confirmed** | Whether an account is mandatory; the minimum fields per passenger (name, mobile, email, age/category, national ID, gender, emergency contact); which fields are required versus optional; what verification is needed to retrieve a booking. |
| **Options** | (a) Guest checkout with PNR plus mobile verification; (b) mandatory account; (c) guest checkout with optional account creation. |
| **Stage 01 signal** | Guest checkout versus mandatory account explicitly open; minimum fields open. |
| **Affected requirements** | FR-024, FR-028; US-006, US-011, US-019, US-043; AC-11. |
| **Blocks** | Booking form, ticket retrieval, privacy review, support lookup. |
| **Closure evidence needed** | Approved field list with required/optional flags, and approved retrieval verification method. |

### O-08 — Role matrix and authority limits

| Field | Detail |
|---|---|
| **Why it matters** | RBAC is confirmed as a design principle, but the actual limits determine who can refund, void, discount, correct cash, reprint, and override inventory. Without limits, either everyone is over-restricted or fraud controls are meaningless. |
| **What must be confirmed** | Permission for each role; monetary limits for refunds and discounts; void window; cash-correction authority; reprint authority; whether self-approval is allowed; dual approval cases; who can cancel a trip or override inventory. |
| **Options** | (a) Flat role permissions with no monetary tiers; (b) tiered limits by role; (c) tiered limits plus dual approval above a threshold. |
| **Stage 01 signal** | Exact authority limits explicitly remain configurable policy decisions. |
| **Affected requirements** | FR-007, FR-036, FR-038, FR-050 to FR-052; US-015, US-022, US-023, US-024, US-028, US-029, US-046, US-047, US-058; AC-23, AC-24. |
| **Blocks** | Every approval workflow, audit design, and admin UI. Also gates D-08 enforcement details. |
| **Closure evidence needed** | Signed role-by-capability matrix with monetary and time limits. |

### O-09 — Counter ownership, shifts, and opening/closing cash

| Field | Detail |
|---|---|
| **Why it matters** | Counter accountability depends on a clear model for which counter an agent belongs to, when a shift starts and ends, what opening float is expected, and how variances are handled. This also affects D-03 inventory attribution and audit. |
| **What must be confirmed** | Number of counters; counter ownership model; whether an agent can serve multiple counters; single active shift per counter; opening/closing cash declaration rules; expected cash calculation; variance tolerance; supervisor verification requirement. |
| **Options** | (a) One agent per counter per shift; (b) shared counter with shift handover; (c) multiple counters per supervisor with per-counter cash drawers. |
| **Stage 01 signal** | Counter ownership, number of counters, shifts, and opening/closing rules explicitly open. |
| **Affected requirements** | FR-006, FR-032, FR-039; US-015, US-016, US-025, US-030, US-040, US-049; AC-13. |
| **Blocks** | Counter sale context, shift close, cash reconciliation, finance reports. |
| **Closure evidence needed** | Approved counter list, shift rules, and cash declaration/verification procedure. |

### O-10 — Ticket format, QR, print size, notification channels, receipt/VAT

| Field | Detail |
|---|---|
| **Why it matters** | The ticket is the customer's proof of travel and the counter's printed artifact. Format decisions affect printing hardware, QR validation, notification integration, and whether a receipt is legally sufficient. |
| **What must be confirmed** | Whether a QR code is required and what it encodes; thermal print size and layout; SMS, email, WhatsApp, or another channel; receipt and VAT fields; whether a digital ticket alone is valid for boarding. |
| **Options** | (a) Digital QR plus thermal print; (b) thermal print only; (c) digital only with optional print. |
| **Stage 01 signal** | Ticket requirements, QR, print size, channels, and receipt/VAT fields explicitly open. |
| **Affected requirements** | FR-027, FR-030, FR-031, FR-035; US-009, US-021, US-056; AC-11, AC-16, AC-25. |
| **Blocks** | Ticket issuance, counter printing, notification integration, boarding verification. |
| **Closure evidence needed** | Approved ticket template, QR payload, printer spec, and channel list. |

### O-11 — Language, numerals, currency, and time zone

| Field | Detail |
|---|---|
| **Why it matters** | Display rules affect every screen and ticket. Bangla/English switching, numeral format, BDT display, and Asia/Dhaka time zone change formatting and date handling. |
| **What must be confirmed** | Required languages; Bangla versus Western numerals; currency display and rounding; time zone and date/time format; whether tickets and reports follow the same locale rules. |
| **Options** | (a) English only for MVP; (b) Bangla and English with a locale switch; (c) Bangla-first with English fallback. |
| **Stage 01 signal** | Bangla/English, numerals, BDT, and Asia/Dhaka are described as *likely* requirements; exact scope open. |
| **Affected requirements** | FR-054; AC-28. |
| **Blocks** | UI text, ticket templates, reports. |
| **Closure evidence needed** | Approved locale matrix and formatting rules. |

### O-12 — Boarding/alighting validation and conductor manifest

| Field | Detail |
|---|---|
| **Why it matters** | Segment-based seats make boarding validation harder: the same seat has different passengers on different segments. A conductor manifest may be operationally necessary, but scanning or validation is a separate feature with device and offline implications. |
| **What must be confirmed** | Whether a trip manifest is required in MVP; whether conductors validate boarding; whether validation is online-only; whether a no-show affects the seat's later segment; whether the manifest is printed or digital. |
| **Options** | (a) Printed/digital manifest only, no validation; (b) manifest plus online QR validation; (c) manifest plus offline-capable validation (not compatible with D-06 for sales, but not the same as sales). |
| **Stage 01 signal** | Explicitly open whether boarding/alighting validation and conductor manifest are MVP or post-MVP. |
| **Affected requirements** | FR-012, FR-009; US-036, US-038; AC-21, AC-26. |
| **Blocks** | Manifest feature, conductor tooling, no-show handling. |
| **Closure evidence needed** | Approved MVP/post-MVP classification and manifest format. |

### O-13 — Expected scale

| Field | Detail |
|---|---|
| **Why it matters** | Scale determines performance targets, concurrency testing depth, index strategy, and capacity planning. It does not change business rules, but it changes whether the design is adequate. |
| **What must be confirmed** | Number of buses; seats per bus; number of routes; trips per day; number of counters; peak concurrent users; peak bookings per minute. |
| **Options** | (a) Portfolio-scale single route; (b) small operator with several routes; (c) larger operator with many daily trips. |
| **Stage 01 signal** | Explicitly open; performance targets deferred until scale is known. |
| **Affected requirements** | NFR-04, NFR-05; US-001, US-035; AC-27. |
| **Blocks** | Performance targets (**O-23**), load testing, capacity design. |
| **Closure evidence needed** | Written scale assumptions with peak figures. |

### O-14 — Outage procedure and cash-collected-but-unconfirmed remediation

| Field | Detail |
|---|---|
| **Why it matters** | D-06 prohibits offline selling, but it does not say what the agent tells the customer, how long the counter stays read-only, or what happens when cash was already taken and confirmation later failed. Without this, staff improvise and cash disputes follow. |
| **What must be confirmed** | What the agent may display in read-only mode; the customer guidance script; whether customers are redirected to online booking; how cash-collected-but-unconfirmed cases are recorded, approved, refunded, or credited; who reconciles after restoration; outage logging fields. |
| **Options** | (a) Full stop with redirect to online; (b) read-only lookup plus manual callback list; (c) read-only lookup plus supervisor-approved exception queue. |
| **Stage 01 signal** | Read-only mode and no offline tickets are confirmed; the manual procedure and cash remediation are open. |
| **Affected requirements** | FR-037, FR-038, FR-047; US-024, US-026, US-042; AC-14, AC-15, AC-17. |
| **Blocks** | Counter outage UX, cash exception workflow, shift close. |
| **Closure evidence needed** | Written outage runbook and cash-exception remediation procedure. |

### O-15 — Data retention, privacy, backups, audit retention, and compliance

| Field | Detail |
|---|---|
| **Why it matters** | Passenger PII, payment references, and audit records need retention rules. Backups and restore targets affect reliability claims. Bangladesh transport, tax, consumer-protection, and data obligations may impose specific requirements. |
| **What must be confirmed** | Retention period for bookings, PII, payment records, and audit logs; who may access sensitive records; backup frequency; RPO/RTO; applicable legal and tax obligations; whether audit logs are exportable for regulators. |
| **Options** | (a) Minimum practical retention for a portfolio project; (b) operator-grade retention aligned to accounting periods; (c) formal compliance program. |
| **Stage 01 signal** | Explicitly open; no retention periods or RPO/RTO approved. |
| **Affected requirements** | NFR-07, NFR-12, NFR-16, NFR-18; US-043, US-047, US-055, US-058; AC-24. |
| **Blocks** | Privacy review, backup design, audit access, data export. |
| **Closure evidence needed** | Approved retention schedule, access policy, backup targets, and compliance checklist. |

### O-16 — Multi-passenger policy and party size

| Field | Detail |
|---|---|
| **Why it matters** | A segment seat map can have partial availability across seats. The product must decide whether a group booking is all-or-nothing, what the maximum party size is, and how one passenger's cancellation affects the others. |
| **What must be confirmed** | Maximum passengers per booking; whether all requested seats must be held together; behavior when only some seats are free; whether seats must be adjacent; whether one booking can span multiple segments. |
| **Options** | (a) All-or-nothing up to a fixed maximum; (b) partial fulfilment with explicit confirmation; (c) separate bookings per passenger but one payment. |
| **Stage 01 signal** | Not defined in Stage 01; introduced in Stage 02. |
| **Affected requirements** | FR-025; US-005, US-013; AC-12. |
| **Blocks** | Group booking, seat hold batch behavior, fare total. |
| **Closure evidence needed** | Approved party-size limit and partial-availability behavior. |

### O-17 — Notification failure fallback

| Field | Detail |
|---|---|
| **Why it matters** | A ticket must remain accessible even when SMS or email fails. Without a fallback, a paying passenger can be left without a usable ticket. |
| **What must be confirmed** | Channels attempted; retry policy; whether the confirmation screen and PNR lookup are sufficient fallback; whether support can resend; how failures are surfaced to operations. |
| **Options** | (a) On-screen plus PNR lookup fallback; (b) automatic retry plus support resend; (c) multi-channel fallback chain. |
| **Stage 01 signal** | Not defined; introduced in Stage 02 as a reliability gap. |
| **Affected requirements** | FR-030, FR-031; US-012, US-056; AC-25. |
| **Blocks** | Notification design, support tooling. |
| **Closure evidence needed** | Approved fallback and retry behavior. |

### O-18 — Counter lookup and reprint scope

| Field | Detail |
|---|---|
| **Why it matters** | Counters may need to look up bookings made online or at another counter. Reprinting another counter's ticket is a fraud and reconciliation risk if not scoped. |
| **What must be confirmed** | Whether an agent can look up any booking or only their counter's; reprint authority; whether online tickets can be reprinted at a counter; whether a reprint fee applies; what copy marking is required. |
| **Options** | (a) Own-counter only; (b) any counter within the company with audit; (c) supervisor-only cross-counter reprint. |
| **Stage 01 signal** | Not defined; introduced in Stage 02. |
| **Affected requirements** | FR-035; US-022; AC-16. |
| **Blocks** | Counter lookup, reprint workflow. |
| **Closure evidence needed** | Approved lookup and reprint scope. |

### O-19 — Fare effective dates and approval workflow

| Field | Detail |
|---|---|
| **Why it matters** | Fare changes must not retroactively alter existing bookings. The system needs to know when a new fare applies and who may publish it. |
| **What must be confirmed** | Whether fares change by immediate publish, future effective date, or scheduled window; who approves; whether a change can be reversed; whether in-flight holds keep the old fare. |
| **Options** | (a) Immediate publish with audit; (b) future-dated publish; (c) dual-control publish for material changes. |
| **Stage 01 signal** | Fare changes require an approved effective date and audit; workflow not defined. |
| **Affected requirements** | FR-043; US-014, US-048, US-054; AC-19. |
| **Blocks** | Fare administration, booking quote integrity. |
| **Closure evidence needed** | Approved effective-date and approval rule. |

### O-20 — Bus replacement and seat-layout change handling

| Field | Detail |
|---|---|
| **Why it matters** | A bus change can invalidate seat assignments. The confirmed rule is that tickets are never silently invalidated, but the remediation path is undefined. |
| **What must be confirmed** | Whether a bus can be swapped after sales; how seat mapping works if layouts differ; whether passengers are reseated automatically or manually; notification and consent rules; refund option. |
| **Options** | (a) Block swap if layouts differ; (b) map seats where possible and notify affected passengers; (c) cancel affected bookings and refund. |
| **Stage 01 signal** | Explicitly open; controlled change and audit required, no silent invalidation. |
| **Affected requirements** | FR-010; US-034, US-032; AC-22. |
| **Blocks** | Trip change workflow, passenger remediation. |
| **Closure evidence needed** | Approved bus-change and seat-remap procedure. |

### O-21 — Trip cancellation and disruption policy

| Field | Detail |
|---|---|
| **Why it matters** | A cancelled trip affects many bookings at once. The system must stop sales, release holds, notify passengers, and decide between refund and rebooking. That decision cannot be improvised per case. |
| **What must be confirmed** | Who may cancel a trip; whether passengers get refund, rebooking, or choice; compensation rules; notification timing; treatment of partially travelled segments; audit requirements. |
| **Options** | (a) Full refund only; (b) rebooking on next available trip, refund if none; (c) passenger choice of refund or rebooking. |
| **Stage 01 signal** | Company-caused cancellation handling explicitly open. |
| **Affected requirements** | FR-011, FR-048; US-036, US-037; AC-21. |
| **Blocks** | Disruption workflow, refund engine, notifications. |
| **Closure evidence needed** | Approved disruption policy and authority. |

### O-22 — Report catalogue, filters, and exports

| Field | Detail |
|---|---|
| **Why it matters** | Reporting is needed for operations, finance, and audit, but an unbounded report requirement is unbuildable. The catalogue determines data retention, query design, and export permissions. |
| **What must be confirmed** | Which reports are MVP; required filters; export formats; refresh expectations; who may view or export; whether reports include passenger PII. |
| **Options** | (a) Fixed MVP report set with CSV export; (b) dashboard plus scheduled exports; (c) full ad-hoc reporting (post-MVP). |
| **Stage 01 signal** | Report areas listed; exact catalogue, filters, formats, and refresh expectations open. |
| **Affected requirements** | FR-049; US-027, US-028, US-039, US-040, US-042, US-053, US-054, US-057; AC-26. |
| **Blocks** | Reporting UI, exports, finance reconciliation. |
| **Closure evidence needed** | Approved MVP report list with filters and formats. |

### O-23 — Performance targets

| Field | Detail |
|---|---|
| **Why it matters** | "Responsive" is not testable. Search, seat-map, hold, and confirmation need measurable targets, especially because confirmation must be atomic under concurrency. |
| **What must be confirmed** | p95 latency for search, seat map, hold, and confirmation; throughput at peak; acceptable timeout behavior; whether targets differ for counter and online. |
| **Options** | (a) Internal portfolio targets; (b) operator-grade targets; (c) targets derived from measured baseline. |
| **Stage 01 signal** | Targets explicitly deferred until scale is known. |
| **Affected requirements** | NFR-04; AC-27. |
| **Blocks** | Performance testing and capacity sign-off. Depends on **O-13**. |
| **Closure evidence needed** | Approved measurable targets. |

### O-24 — Passenger categories, concessions, discounts, and fees

| Field | Detail |
|---|---|
| **Why it matters** | Categories and discounts change the fare, the required passenger fields, and the approval workflow. Fees change the displayed total. Without this, the fare breakdown cannot be finalized. |
| **What must be confirmed** | Child/infant categories and age rules; student/senior/other concessions; who may grant a discount and up to what limit; online versus counter fee parity; any service fee; whether discounts stack. |
| **Options** | (a) No categories or discounts in MVP; (b) fixed child fare only; (c) category-based concessions with supervisor-approved manual discounts. |
| **Stage 01 signal** | Explicitly open; online and counter fare parity is the proposed default. |
| **Affected requirements** | FR-042, FR-044; US-007, US-048; AC-19, AC-20. |
| **Blocks** | Fare breakdown, counter discount workflow, reporting. |
| **Closure evidence needed** | Approved category table, concession rules, discount authority, and fee policy. |

---

## 5. Decision Dependency Map

Some decisions cannot be closed independently. Resolve in this order where possible.

```
O-02 (direction) ──► O-03 (fare matrix) ──► O-19 (effective dates) ──► O-24 (categories/fees)
        │                    │
        │                    └──► O-13 (scale) ──► O-23 (performance targets)
        │
        └──► O-01 (stop naming)

O-09 (counter/shift) ──► O-08 (role limits) ──► O-14 (outage/cash exceptions)
        │                        │
        │                        └──► O-18 (lookup/reprint)
        │
        └──► O-06 (refunds) ──► O-21 (trip cancellation)

O-04 (hold policy) ──► O-05 (payment methods) ──► O-17 (notification fallback)
        │
        └──► O-16 (multi-passenger)

O-07 (passenger fields) ──► O-10 (ticket/notification) ──► O-15 (retention/privacy)
O-12 (manifest) ──► O-10 (ticket format)
O-20 (bus change) ──► O-21 (disruption)
```

### Minimum set to unblock core MVP build

| Order | Decisions | Why first |
|---|---|---|
| 1 | O-01, O-02, O-03, O-07, O-08, O-09 | Master data, direction, fares, passenger fields, permissions, and counter model shape everything else. |
| 2 | O-04, O-05, O-06 | Hold, payment, and refund policies complete the booking and money loop. |
| 3 | O-10, O-14, O-16 | Ticket format, outage handling, and group booking complete the operational flows. |
| 4 | O-11, O-12, O-13, O-17, O-18, O-19, O-20, O-21, O-22, O-23, O-24 | Needed before launch or before the relevant feature; can trail core build. |
| 5 | O-15 | Needed before production data is collected. |

---

## 6. Impact on Confirmed Decisions

| Confirmed decision | Open decisions that refine it | Constraint that cannot be broken |
|---|---|---|
| D-01 segment-based journeys | O-01, O-02, O-03, O-24 | Fares and availability must remain segment-based. |
| D-02 one company, multiple counters | O-08, O-09 | No multi-company tenancy in MVP. |
| D-03 pooled inventory | O-09, O-04 | No channel quotas or counter-only inventory. |
| D-04 no overbooking | O-04, O-16 | Confirmed occupancy per segment never exceeds capacity. |
| D-05 hold → pay → confirm | O-04, O-05 | Payment success never confirms without atomic validation. |
| D-06 no offline selling | O-14 | No handwritten or offline ticket may be issued. |
| D-07 MongoDB | O-13, O-23 | Concurrency and atomicity must be validated, not assumed. |
| D-08 shadcn/ui + Better Auth | O-08, O-11 | Authentication is not authorization; RBAC is enforced server-side. |

---

## 7. Sign-Off Table

A decision is closed only when this table is completed and the requirement statuses in the PRD are updated.

| ID | Decision | Approved choice | Approved by | Date | Notes |
|---|---|---|---|---|---|
| O-01 | Stop naming | | | | |
| O-02 | Route direction | | | | |
| O-03 | Fare method | | | | |
| O-04 | Hold/grace/extension | | | | |
| O-05 | Payment methods | | | | |
| O-06 | Cancellation/refund | | | | |
| O-07 | Guest checkout/fields | | | | |
| O-08 | Role limits | | | | |
| O-09 | Counter/shift/cash | | | | |
| O-10 | Ticket/notification/receipt | | | | |
| O-11 | Localization | | | | |
| O-12 | Manifest/boarding | | | | |
| O-13 | Scale | | | | |
| O-14 | Outage/cash exception | | | | |
| O-15 | Retention/privacy/compliance | | | | |
| O-16 | Multi-passenger | | | | |
| O-17 | Notification fallback | | | | |
| O-18 | Lookup/reprint scope | | | | |
| O-19 | Fare effective dates | | | | |
| O-20 | Bus/seat change | | | | |
| O-21 | Trip cancellation | | | | |
| O-22 | Report catalogue | | | | |
| O-23 | Performance targets | | | | |
| O-24 | Categories/discounts/fees | | | | |

---

## 8. Decisions That Still Require Product-Owner Approval

The following are the decisions that most directly change what gets built. All must be approved before the related flow is considered implementation-ready.

| Priority | Decision | Question the product owner must answer |
|---|---|---|
| 1 | O-03 | How are segment fares determined, and what happens when a pair has no fare? |
| 2 | O-04 | How long does a hold last, and can a late payment still confirm? |
| 3 | O-04 | Who may extend a hold, and for how long? |
| 4 | O-06 | When can a passenger cancel, and how much is refunded? |
| 5 | O-07 | Must passengers create an account, and which fields are mandatory? |
| 6 | O-08 | What may each role do, and what are the money and time limits? |
| 7 | O-09 | How many counters, how are shifts run, and how is cash declared? |
| 8 | O-05 | Which online provider and which counter payment methods are supported? |
| 9 | O-16 | How many passengers per booking, and is partial availability allowed? |
| 10 | O-14 | What does the counter do during an outage, and how is taken cash resolved? |
| 11 | O-02 | Is a return-direction route required for MVP? |
| 12 | O-10 | What does the ticket look like, and which notification channels are used? |
| 13 | O-01 | What is the official name and spelling of each stop, including Bhanga/Vagga? |
| 14 | O-20 / O-21 | How are bus changes and trip cancellations handled for affected passengers? |
| 15 | O-24 | Are there child fares, concessions, discounts, or service fees? |
| 16 | O-13 / O-23 | What scale and latency must the system meet? |
| 17 | O-22 | Which reports are required at launch, and in what format? |
| 18 | O-11 / O-12 / O-15 / O-17 / O-18 / O-19 | Localization, manifest, retention, notification fallback, reprint scope, and fare effective dates. |
