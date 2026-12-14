# Stage 05 — UI/UX Design Overview
## Bus Ticket Booking & Counter Management System

| Field | Value |
|---|---|
| Document | Stage 05 — UI/UX Design |
| Version | 0.1 (proposed for approval) |
| Date | 13 December 2026 |
| Status | Proposed — requires approval before Stage 06 |
| Scope | Passenger, counter, and back-office user-interface design documentation only |
| Explicitly not in scope | Application code, API contracts, database schemas/models, deployment, business-policy decisions |

---

## 1. Scope

Stage 05 designs the user experience for one application with three interface areas that share one design system but not navigation, trust level, or permission assumptions. This follows ADR-002 (one Next.js application with three route groups) as documented in Stage 03 §3.1.

| Interface area | Audience | UI responsibility |
|---|---|---|
| **Passenger** (`PUB-* screens`) | Online passenger, presumed low-trust, often on a phone, possibly a guest | Segment search, segment-aware seat map, server-quoted fare review, passenger capture, payment handoff and status, confirmed-ticket display, PNR retrieval/verification, cancellation/refund request where policy allows |
| **Counter** (`CTR-* screens`) | Counter agent operating a physical counter during a shift; counter supervisor for approvals | Shift-first workflow, live segment availability, hold creation, passenger/payment capture, ticket issue/print/reprint after confirmation, booking lookup, cash-exception recording, shift close/reconciliation, explicit read-only outage mode |
| **Back office** (`ADM-* screens`) | Operations manager, finance officer, customer support, administrator — each scoped by capability, not “admin sees everything” | Routes/stops, buses/layouts, trips and manifests, segment fares, counters/assignments, booking/payment/refund support, shift and cash-exception oversight, reports, users/roles, company settings/reason codes, audit log, inventory monitoring |

The three areas are **three experiences over one shared inventory** (D-03). No screen may imply a separate online quota or counter quota, and no screen may present a whole-trip seat as unavailable when it is only unavailable for the selected segment.

### 1.1 What “screen” means here

A screen is a stable user task surface with its own purpose, states, permissions, and exit paths. Dialogs, drawers, and inline panels are documented as components or screen states, not as separate screens, unless they own a distinct decision (for example, the publish-confirmation dialog in `08`).

## 2. Objectives

1. Make segment-based booking the only booking model in the interface: origin → destination → segment fare → segment seat map → hold → payment → guarded confirmation → ticket (D-01 v0.4; FR-013–FR-018; DDR-002).
2. Make the shared-inventory rules legible: a seat can be free for one segment and taken for an overlapping segment, and adjacent half-open intervals `[originIndex, destinationIndex)` can reuse the same seat (FR-016, FR-017, AC-04–AC-07; DDR-001–DDR-003).
3. Never let the UI claim success the server has not granted: seat selection is a client-side selection, not a reservation; payment success is not confirmation; tickets appear only after server confirmation (FR-018–FR-020, FR-027; DDR-005, DDR-006; Stage 05 corrected rules 11–15).
4. Make failure recoverable and honest: concurrent-seat conflict, hold expiry, payment failure, paid-but-unconfirmed, notification failure, and counter outage each have a named screen state and a next action (FR-019, FR-023, FR-031, FR-037, FR-047; AC-07, AC-08, AC-14, AC-25).
5. Keep counter work fast, shift-bound, and accountable, and make read-only outage mode unmistakable while preserving the validity of already-confirmed tickets (FR-032–FR-039, FR-052; ADR-016; DDR-018).
6. Give each back-office role only the screens and actions its capabilities allow, with destructive actions showing blast radius, requiring a reason where the source documents require one, and producing audit evidence (FR-050, FR-051; ADR-005, ADR-015; DDR-017, DDR-019).
7. Be keyboard-operable and understandable without colour alone, especially for the seat map (NFR-10, FR-054; Stage 03 §3.4/§3.7; `10-responsive-and-accessibility.md`).

## 3. Source documents (authoritative, in priority order)

| Priority | Source | Used for |
|---|---|---|
| 1 | `Bus_Ticket_Product_Discovery_Stage_01_v0.4.docx` — decisions D-01–D-08 | Segment model (D-01 revised), pooled inventory (D-03), no overbooking (D-04), hold→pay→confirm (D-05), no offline selling (D-06), MongoDB (D-07), shadcn/ui + Better Auth + application RBAC (D-08) |
| 2 | `02-Product-Requirements-Document.md` — FR-001–FR-054, NFR-01–NFR-18, AC-01–AC-28 | Functional behaviour, permission matrix (§3.2), booking/counter/inventory/fare/payment rules (§6–§10), error table (§13), MVP scope (§14) |
| 3 | `03-User-Stories.md` — US-001–US-058 | Actor goals and behavioural acceptance per epic (A passenger discovery, B booking, C counter sales, D supervision, E operations, F finance/support, G administration, H inventory engine, I reporting/audit) |
| 4 | `04-Open-Decisions.md` — O-01–O-24 | Every unresolved business policy that must remain configurable or neutral in the UI (`12-unresolved-design-decisions.md`) |
| 5 | `05-System-Architecture.md` — esp. §3 frontend, §6 RBAC, §9–§14 lifecycles; `06-Architecture-Diagrams.md`; `07-Architecture-Decision-Records.md` ADR-001–ADR-018 | Route groups, server-authoritative state, no optimistic confirmation, seat-map behaviour, counter binding/shift, capability catalogue, fail-closed inventory, audit/outbox behaviour as observable UX |
| 6 | `08-MongoDB-Database-Design.md`; `09-Database-Relationship-Diagrams.md`; `10-Database-Indexes-and-Query-Strategy.md`; `11-Database-Decision-Log.md` DDR-001–DDR-022 | Booking/payment/ticket/refund/shift state machines (§13 of `08`), availability and expiry semantics, transaction boundaries as user-visible outcomes only, retention classes (not screen behaviour except archive-related read-only states) |
| 7 | `Bus_Ticket_System_Flow_Diagram.md` (Markdown Mermaid) | Passenger/counter flow, overlap examples, outage and lifecycle flows, cross-checked against the documents above |

**Historical only — must not be used as a source of rules:** `PRODUCT-DISCOVERY.md` v0.3. Its through-ticket-only D-01 is retired by v0.4 (PRD §“Source hierarchy”; Stage 01 v0.4 revision note). Where v0.3 and v0.4 disagree, v0.4 wins.

**Known source gap:** `Bus_Ticket_System_Flow_Diagram.mmd` is absent from the workspace (already recorded in `02` and `05`). Stage 05 uses the Mermaid source inside `Bus_Ticket_System_Flow_Diagram.md` and fabricates no `.mmd` content.

## 4. Design principles

| # | Principle | UI consequence |
|---|---|---|
| P-01 | **The segment is the unit of sale.** | Every search, fare, seat map, hold, ticket, and manifest is scoped to one validated `[originIndex, destinationIndex)` interval on one trip. The UI always names origin, destination, and date together; it never shows a bare “trip” price or a whole-trip seat state as the answer (FR-013–FR-017). |
| P-02 | **The server decides availability; the screen explains it.** | Seat states come from the server for the exact segment. The client never computes overlap locally beyond disabling an invalid origin/destination pair in the picker (Stage 03 §3.4; DDR-001–DDR-003). |
| P-03 | **Selection ≠ reservation ≠ confirmation ≠ ticket.** | Four words, four states, never merged. Selected seats are outlined “selected by you”; held seats show a countdown; paid-but-unconfirmed shows “Payment received — confirming…”; only `Confirmed` shows a ticket view (FR-018–FR-020, FR-027). |
| P-04 | **Money is quoted, never typed by the user.** | The payable amount is the server quote snapshot with its breakdown. Payment controls enable only against that quote; a mismatched or expired quote stops the flow instead of inviting an edit (FR-041, FR-042; ADR-011; DDR-016). |
| P-05 | **Conflict is a first-class outcome, not an error afterthought.** | Losing a seat race refreshes the map, keeps other valid selections where the server allows, and offers alternatives. The UI never silently substitutes a seat (PRD §13; AC-07). |
| P-06 | **One inventory, two channels, same truth.** | Online and counter seat maps use identical states and vocabulary for the same trip/segment. Channel is metadata, not a quota or a different truth (D-03; FR-033). |
| P-07 | **Counter speed with visible accountability.** | Counter, agent, and shift context are persistent and server-derived; sale, payment, issue, and reprint are separate explicit steps; exceptions are reachable in-flow but approvals are not granted to the agent (FR-032–FR-039, FR-052; Stage 03 §3.5). |
| P-08 | **Fail closed, read-only, and proud of it.** | When inventory cannot be verified, mutating controls are disabled with a plain-language reason, confirmed-ticket lookup/print remains available, and no offline-sale affordance is offered (D-06; FR-037; ADR-016). |
| P-09 | **Permissions shape navigation; the server shapes truth.** | Hidden/disabled actions are a usability aid only. Every restricted screen still handles “denied” as a normal state with a signposting message (FR-051, US-046, US-058; ADR-005). |
| P-10 | **History is immutable in the UI too.** | Confirmed bookings, fare snapshots, tickets, and audit views are read-only after the fact. Corrections are new records linked to the original, never in-place edits presented as edits (FR-038, FR-050; DDR-008–DDR-010, DDR-019). |
| P-11 | **No colour-only meaning, no mouse-only task.** | Seat and status meaning is always paired with a text label/icon; every task, including seat selection, is completable by keyboard (NFR-10; `10-responsive-and-accessibility.md`). |
| P-12 | **Unapproved policy stays visibly unapproved.** | Hold duration, refund terms, discount rules, notification channels, and similar O-dependent values are shown as configuration-driven placeholders with a neutral state — never invented numbers (O-04, O-06, O-24; `12-unresolved-design-decisions.md`). |

## 5. Constraints inherited from approved stages

| Constraint | Source | Design consequence |
|---|---|---|
| Segment-based journeys only; full-route-only retired | D-01 v0.4; FR-016, FR-017; DDR-002 | No “whole trip” booking mode, no full-route default; a full-route ticket is just the widest segment `[0, stopCount)` when the user selects first→last |
| Pooled inventory, no quotas | D-03; FR-033 | Identical seat states online/counter; no “online seats” legend |
| No intentional overbooking | D-04; FR-021 | Sold/conflicting seats are never offered as bookable; no waitlist affordance is designed (none is approved) |
| Hold → pay → confirm; payment ≠ confirmation | D-05; FR-020; ADR-009 | Payment-result screens are separated from confirmation screens; paid-but-unconfirmed is a distinct, non-ticket state with a refund path (FR-047) |
| No offline counter selling | D-06; FR-037; ADR-016 | Read-only mode disables holds/payments/issues; confirmed tickets stay viewable/printable |
| Server-authoritative availability and fares | ADR-007, ADR-011, ADR-018; DDR-001, DDR-016 | No client-side availability cache is presented as truth; stale maps are labelled and revalidated at hold/confirm |
| Better Auth identity + application RBAC | D-08; FR-051, FR-052; ADR-004, ADR-005 | Sign-in is identity only; counter/shift context is server-derived; role checks repeated server-side |
| shadcn/ui on Tailwind/Radix direction | D-08; Stage 03 §1.5/§3 | Design system in `01` specifies shadcn/ui-style primitives and semantic tokens; no custom component library is invented |
| Append-only audit, reason codes for sensitive actions | FR-050; ADR-015; DDR-019 | Refund approve, void, trip cancel, fare publish, reprint, correction etc. require reason selection in-dialog before the action enables |
| Integer minor-unit money | ADR-011; DDR-012 | All amounts render from integer minor units with currency; no decimals are typed or edited by users |
| Business date + UTC instants; business time zone rendering | DDR-013; Stage 03 §3.7 | `serviceDate` and departure times render in the configured business zone on operational screens (zone value itself is O-11) |

## 6. Out of scope for Stage 05 (and mostly MVP)

From PRD §14.3 and Stage 03 assumptions — listed here so no screen is designed for them:

- Native mobile apps; public/partner/OTA API surfaces (A-12, AQ-15). The passenger web UI must simply be responsive.
- Offline counter selling, local sale queues, deferred confirmation (prohibited by D-06; A-09).
- Multi-company/franchise marketplace; loyalty/referral/coupon marketplace; dynamic/AI pricing; parcel/cargo ticketing; agent commission engine; advanced BI/warehouse.
- Reschedule/change booking — not approved; the cancellation flow is the only self-service change path designed, and even that is policy-gated by O-06.
- Conductor boarding/alighting validation screens — deferred pending O-12/AQ-08. The ticket screen shows the QR artifact only; no scanning workflow is designed.
- Native counter-printer/device integration design (A-08, AQ-07, AQ-18) — printing is browser print/PDF of a server-rendered ticket; a device-registration affordance is shown only as the neutral `devicePolicy` placeholder already in the Stage 04 model.
- Any API contract, payload, header, error-envelope field, database field list beyond what is needed to describe displayed data, or deployment/runbook content. Those belong to later stages.

## 7. How to read this Stage 05 set

| File | Question it answers |
|---|---|
| `01-design-system.md` | What does it look, feel, and behave like? Tokens, typography, spacing, components (shadcn/ui primitives), status language, accessibility baseline |
| `02-information-architecture.md` | Where does everything live? Navigation per area/role and the sitemap |
| `03-screen-inventory.md` | What screens exist, for whom, with which actions, rules, states, and requirement references? |
| `04-user-flows.md` | How do tasks move between screens, including decision points, error branches, and alternatives? (Mermaid) |
| `05-passenger-wireframes.md` / `06-counter-wireframes.md` / `07-admin-wireframes.md` | What does each screen actually contain, on desktop and mobile? Concrete low-fidelity layouts |
| `08-component-specifications.md` | What reusable components exist, their conceptual data needs, states, interaction, and accessibility? No API contracts |
| `09-interaction-and-state-specifications.md` | What does every state (loading/empty/error/pending/expired/read-only/…) look and do, including seat/payment/booking/shift state presentation? |
| `10-responsive-and-accessibility.md` | How does it adapt and how is it operated without a mouse or colour vision? |
| `11-requirements-traceability.md` | Which approved FR/NFR/AC/US/ADR/DDR each screen and interaction satisfies — verified IDs only |
| `12-unresolved-design-decisions.md` | Which O/A/AQ items change the UI, what neutral/configurable state is designed meanwhile, and what is approved vs proposed vs unresolved? |

### Conventions used throughout Stage 05

- **Screen IDs:** `PUB-nn` passenger, `CTR-nn` counter, `ADM-nn` back office. IDs are Stage 05 design identifiers, not requirement IDs.
- **`[C]` / `[P]` / `[O]`:** confirmed / proposed / open, matching the labelling habit of Stages 02–04. A `[P]` or `[O]` visual element must not be read as approved behaviour.
- **Money examples** use BDT paisa rendered as taka values purely as illustrative formatting (O-11/A-16 remain open); amounts are never user-editable.
- **Stop names** use the Stage 01 baseline route `Mirpur-12 → Mawa → Nowdoba → Pachchar → Vagga (Bhanga)`. Official display spelling is O-01; aliases are a search aid, not a second identity (`stops` canonical identity, Stage 04 §4.1).
- **No reference ID is invented.** Every FR/NFR/AC/US/ADR/DDR/O/A/AQ cited in Stage 05 was verified against Stages 01–04 inventories during the final validation pass.

## 8. Approval gate

Stage 05 ends with this set **proposed**. Implementation (Stage 06+) must not begin until the reviewer approves this design or records changes. Open business policies listed in `12` remain open regardless of UI approval: approving a screen layout does not approve a hold duration, refund percentage, discount rule, or notification channel.
