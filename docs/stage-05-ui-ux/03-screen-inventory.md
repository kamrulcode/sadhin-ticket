# 03 — Screen Inventory

| Field | Value |
|---|---|
| Document | Stage 05 — Screen Inventory |
| Status | Proposed |
| Screen ID scheme | `PUB-*` passenger · `CTR-*` counter · `ADM-*` back office (Stage 05 design IDs, not requirement IDs) |

Each entry gives: role, purpose, components, actions, permissions, business rules, states, responsive behaviour, and verified requirement references. State names are defined in `09`; layouts in `05`–`07`; reusable components in `08`. “Server-provided” means the value/state originates server-side and is only rendered client-side (Stage 03 §3.3–§3.4).

---

## Passenger screens

### PUB-01 — Search trips (segment entry)

- **Role:** Passenger (guest allowed; account optional per O-07)
- **Purpose:** Capture a valid forward journey segment — origin, destination, travel date (`serviceDate`), passenger count — and start search (FR-013, FR-014).
- **Components:** StopPicker origin + destination (ordered pair, swap affordance), date picker, passenger-count stepper, Search button, route/stop summary line, inline pair-validation message.
- **Actions:** Select origin → destination becomes constrained to later stops on that route; Swap (re-validates); Search (disabled until pair+date valid, with reason text).
- **Permissions:** None required to search. No account wall (neutral state pending O-07; if O-07 later requires accounts for purchase, search stays public — that is a product choice to record, not assumed here).
- **Business rules:** Origin ≠ destination and origin precedes destination on the same published route version (FR-013; AC-02). Reverse pairs are never auto-reversed; a return trip exists only via a separately configured return route (O-02). Stop display/aliases per O-01 (canonical stop identity unchanged).
- **States:** Initial; pair-invalid (inline error, Search disabled); loading results; no-route-for-pair (explains no published route serves that ordered pair).
- **Responsive:** Single column; pickers full-width; sticky Search button on mobile.
- **Refs:** FR-013, FR-014, FR-054; US-001, US-002; AC-01, AC-02, AC-03; ADR-011, ADR-018; DDR-002, DDR-013, DDR-014.

### PUB-02 — Trip search results

- **Role:** Passenger
- **Purpose:** List only trips serving the selected segment on the date, each with segment fare and segment availability summary (FR-014, FR-015).
- **Components:** Segment summary header (origin → destination, date, passengers), result cards (departure/arrival in business zone, bus/layout descriptor, segment fare with “for Mawa → Vagga” scoping, seats-available-for-this-segment indicator, sales status), filter/sort controls (departure time; additional filters only if approved — O-13/O-22 family, none invented), empty state.
- **Actions:** Open trip → `PUB-03`; Change search (`PUB-01`); retry on stale/error.
- **Permissions:** Public read. Availability shown is server-provided for the segment (advisory read; hold revalidates).
- **Business rules:** Only trips whose pinned route version contains both stops in order and whose sales are open for that segment (FR-015; AC-01). “Seats available” counts availability *for this interval*, not whole-trip emptiness (FR-017). Sold-out-for-segment trips are shown as unavailable for the segment or omitted per approved presentation — never as bookable.
- **States:** Loading (skeleton cards preserving fare/count space); results; empty (no trips for segment/date + alternative-date guidance per PRD §13); error (retry); stale-data notice if refreshed (availability is re-checked at hold).
- **Responsive:** Cards stack on mobile; fare + availability remain in-card; no horizontal scroll.
- **Refs:** FR-014, FR-015, FR-017; US-001, US-003; AC-01, AC-04; ADR-007, ADR-018; DDR-001, DDR-002.

### PUB-03 — Seat selection for the exact segment

- **Role:** Passenger
- **Purpose:** Render the server-provided seat map **for `[originIndex, destinationIndex)`**, let the passenger select seats client-side, then request a server hold (FR-016, FR-018).
- **Components:** Trip/segment header (trip code, departure, origin → destination named), SeatMap (layout from pinned trip), legend (fixed vocabulary, `01` §1.2), selected-seats summary, passenger count vs selection count, “Hold selected seats” primary action, Refresh availability.
- **Actions:** Toggle available seats (client selection only — labelled “Selected by you”, never “Reserved”); Hold → server hold for all selected seats or none; on conflict, refreshed map + alternatives.
- **Permissions:** Selection public; hold requires the booking attempt context created server-side. Hold ownership is enforced server-side (FR-019).
- **Business rules:** Per-seat state is one of Available / Held by another / Sold-conflicting / Held by you / Not sellable **for this segment** (FR-016, FR-017; AC-04–AC-06). Adjacent reuse is visible: a seat sold `[0,1)` can appear Available for `[1,4)` and vice versa — the legend must explain this with a concrete example line (“A seat alighting at Mawa can be sold again from Mawa”). Multi-seat hold is all-or-nothing server-side; the UI never holds a subset silently (FR-018, FR-023; AC-07, AC-12).
- **States:** Loading map; available; conflict-after-hold (map refreshed, conflicted seat marked, user re-selects — never auto-substituted); hold-created → `PUB-04` with countdown; inventory-unavailable (fail-closed notice, no hold action); trip no longer sellable.
- **Responsive:** Map scrolls within its card on small screens with ≥44 px seat buttons; summary becomes sticky bottom bar (Hold action + count).
- **Refs:** FR-016–FR-021, FR-023; US-004, US-005, US-013, US-050, US-051; AC-04–AC-08, AC-12; ADR-007, ADR-018; DDR-001–DDR-007.

### PUB-04 — Passenger and contact details

- **Role:** Passenger (buyer)
- **Purpose:** Capture booking-contact and per-passenger details for the held seats (FR-024, FR-025).
- **Components:** Contact block (name, mobile, email-if-required), per-passenger cards (name, category if O-24 enables it, mobile/age/gender only if O-07 requires), seat label per passenger (read-only, from selection), hold countdown banner.
- **Actions:** Edit contact/passenger fields; Continue to review (server-validated); Back (hold continues until expiry — countdown keeps running and says so).
- **Permissions:** Buyer-owned attempt only. Details are never pre-filled from another booking without the user’s retrieval verification.
- **Business rules:** Minimum fields are O-07 (design assumes name + mobile required, email/ID only if approved — neutral/optional rendering per `12` UIX-02). Passenger count must equal held-seat count (O-16 party policy bounds it; no partial fulfilment assumed — AQ-06). Category fields render only when O-24 categories exist.
- **States:** Editing; validation errors (summary + inline); hold-expiring warning; hold-expired (→ recovery state preserving typed data where safe, requiring re-selection); session-expired re-auth note.
- **Responsive:** One passenger card per section; sticky Continue + countdown on mobile.
- **Refs:** FR-024, FR-025; US-006, US-013; AC-12; DDR-008. Decisions: O-07, O-16, O-24.

### PUB-05 — Review and pay

- **Role:** Passenger
- **Purpose:** Show the server quote snapshot (segment fare breakdown + total), hold status, and start payment for exactly that amount (FR-041, FR-042).
- **Components:** Segment/trip summary, passenger/seat list, fare breakdown lines (base per segment, plus discount/fee lines **only if** O-24 approved), total in currency, quote-expiry + hold-expiry timers, payment-method entry (provider UI per O-05 — placeholder panel, no invented provider), Pay button (“Pay [total]”).
- **Actions:** Pay (creates/continues the payment attempt server-side; button locks while pending); Back to details (before payment starts); abandon (hold releases on expiry — stated plainly).
- **Permissions:** Hold owner only (FR-019). Amount/currency are never editable fields.
- **Business rules:** Total = quote snapshot; client cannot change price, seats, or segment here without invalidating the quote (which re-prices as a new quote — DDR-016). Payment success alone does not confirm (FR-020). Idempotent submit: double-click/retry returns the same attempt outcome (FR-023; AC-10).
- **States:** Active quote+hold; quote expired (re-quote required); hold expired (→ `PUB-03` recovery); payment pending (→ `PUB-06`); payment failed (retry within hold if policy allows, else reselection — O-04); inventory/trip no longer sellable.
- **Responsive:** Fare summary sticky right rail (desktop) / bottom sheet-bar (mobile); breakdown always reachable without opening payment.
- **Refs:** FR-020, FR-023, FR-026, FR-041, FR-042, FR-045; US-007, US-008, US-014; AC-09–AC-11, AC-19; ADR-009, ADR-011; DDR-006, DDR-010, DDR-012, DDR-016.

### PUB-06 — Payment status / confirmation pending

- **Role:** Passenger
- **Purpose:** Honestly separate *payment* outcome from *booking confirmation*: pending → received → confirming → confirmed, or failed-refund path (FR-026, FR-045, FR-047).
- **Components:** Status timeline (Hold held · Payment · Confirmation · Ticket), current-state message, PNR (once created server-side, shown as reference — not as proof of confirmation), support/retrieval guidance.
- **Actions:** “Check status” refresh (safe, idempotent read); on confirmed → `PUB-07`; on confirmation-failed-after-payment → `PUB-11` refund-pending view; on payment failed → back to `PUB-05` retry-or-release explainer.
- **Permissions:** Attempt owner (or verified retrieval) only.
- **Business rules:** “Payment received” must never render ticket/QR/print actions. Confirmation requires the guarded server validation (ownership, expiry, overlap, trip sellable, amount match) — FR-020; AC-11. Duplicate callbacks/retries collapse to one outcome (AC-10).
- **States:** Pending (spinner + words); PaymentReceived/Confirming (warning pill, no ticket); Confirmed (auto-advance offer to `PUB-07`); ConfirmationFailed/RefundPending (→ `PUB-11`); PaymentFailed; Expired.
- **Responsive:** Timeline stacks vertically; status words never colour-only.
- **Refs:** FR-020, FR-026, FR-045, FR-047; US-008, US-009; AC-09–AC-11; ADR-008, ADR-009; DDR-005, DDR-006, DDR-010.

### PUB-07 — Confirmed ticket

- **Role:** Passenger (buyer); viewable via verified retrieval
- **Purpose:** Present the issued per-passenger tickets with PNR, ticket numbers, QR artifact, segment, seats, and fare — only after server confirmation (FR-027).
- **Components:** Ticket card(s) (server-rendered artifact: passenger, seat, origin → destination, departure, PNR/ticket no., QR image/token area), fare-paid line, print/save actions (browser print/PDF), “ticket also retrievable by PNR” note, disruption/contact line if configured.
- **Actions:** Print/save (no state change); Retrieve later (`PUB-08`); Cancel request (`PUB-10`, if policy exposes it).
- **Permissions:** Owner/verified viewer. QR raw value is rendered fresh from the server artifact; the UI never stores it as a reusable credential.
- **Business rules:** One ticket per passenger (unique per booking+passenger server-side). Ticket exists only in `Confirmed` (FR-020, FR-027; AC-11). Print size/format/VAT fields are O-10 — artifact slots are reserved neutrally (see `12` UIX-04); no legal claim is designed.
- **States:** Issued; voided (shown with “Voided — see refund status”, no QR presented as travel proof); reprinted-marker (counter actions audit this; passenger view at most notes “Reprinted” if the server exposes it).
- **Responsive:** Ticket card full-width; QR large enough to scan on mobile print; print stylesheet isolates the ticket.
- **Refs:** FR-027–FR-031, FR-035; US-009, US-011, US-012, US-056; AC-11, AC-16, AC-25; ADR-010, ADR-015; DDR-009, DDR-019, DDR-020. Decisions: O-10, O-17.

### PUB-08 — Retrieve ticket / booking

- **Role:** Passenger (unauthenticated retrieval allowed with verification)
- **Purpose:** Find a booking by PNR + approved verification factor and open its detail/ticket (FR-028, FR-031).
- **Components:** PNR input, verification input (mobile/OTP/token per O-07-approved method — selector rendered neutrally), Retrieve button, error/rate-limit notice.
- **Actions:** Retrieve → `PUB-09` (and `PUB-07` if confirmed); failed attempts show generic guidance without revealing whether a PNR exists.
- **Permissions:** Verification-gated read. Support-assisted retrieval is `ADM-13`, not this screen.
- **Business rules:** Retrieval must work when notifications fail (FR-031; AC-25). Responses show masked payment references only (Stage 04 §8.4). Enumeration resistance (rate limiting) is a server concern surfaced as a calm wait message, never as a hint about valid PNRs.
- **States:** Entry; verifying; not-found-or-unverified (indistinguishable wording); rate-limited; found (→ detail); booking in non-confirmed states (→ `PUB-11` explainer where relevant).
- **Responsive:** Single narrow column; inputs ≥44 px.
- **Refs:** FR-028, FR-031; US-011, US-056; AC-25. Decisions: O-07, O-17.

### PUB-09 — Booking detail

- **Role:** Passenger (owner/verified)
- **Purpose:** Single read view of booking status, segment, passengers/seats, fare snapshot, payment summary, ticket links, and history (FR-027, FR-028).
- **Components:** Status pill + timeline, segment/trip block, passengers table, fare snapshot breakdown, payment summary (state + masked ref), ticket buttons (if confirmed), history list (status changes with business-zone times).
- **Actions:** View ticket (`PUB-07`); Request cancellation (`PUB-10` when available); Print; Contact-support guidance (copy provided by configuration, O-10/O-17 family — placeholder slot only).
- **Permissions:** Owner/verified only. No editing of fare/passengers/seats after confirmation is offered anywhere.
- **Business rules:** Snapshot values are historical (fare version, stop names, departure as sold — DDR-008, DDR-014). A later fare/route change never rewrites this screen.
- **States:** Confirmed; Cancelled/RefundPending/Refunded; Completed/NoShow (labels exposed only per O-06 presentation decision); ConfirmationFailed (→ `PUB-11`); HoldExpired/PaymentFailed (no ticket, retry guidance).
- **Responsive:** Stacked cards; fare breakdown collapsible on mobile but total always visible.
- **Refs:** FR-027, FR-028, FR-045, FR-046; US-009–US-012; AC-19, AC-25; DDR-008–DDR-010.

### PUB-10 — Cancellation / refund request (passenger)

- **Role:** Passenger (owner)
- **Purpose:** Request cancellation of the traveller’s own booking/segment and show the policy-derived outcome (FR-029, FR-046). **Policy-gated:** if O-06 has no approved policy, this screen renders the neutral “Cancellation is not available for this booking” state instead of inventing terms.
- **Components:** Booking/segment summary, affected passengers/seats selector (only where policy allows partial cancellation — otherwise whole booking), reason-code select (+note if required), policy explainer slot (cutoff/fee/refund amount **only from server-provided policy result**), confirm dialog, resulting refund status link.
- **Actions:** Submit request (idempotent); view refund status (`PUB-11`/`PUB-09`); back without cancelling.
- **Permissions:** Owner only, within the policy window the server reports. The UI never computes eligibility, fees, or refund amounts itself.
- **Business rules:** Cancellation releases only the cancelled interval on each seat (FR-022; AC-18). Refund amount/status come from the refund record (FR-046). Sensitive-action audit + reason apply (FR-050).
- **States:** Eligible (policy result shown); not-eligible (reason from server, plainly); requested → RefundPending; rejected/failed refund (visible trail, next step); already-cancelled (idempotent no-op message).
- **Responsive:** Policy result is a sticky summary on mobile before the confirm button.
- **Refs:** FR-022, FR-029, FR-046, FR-050; US-010, US-045; AC-18. Decisions: O-06 (blocking), O-08/O-14 for assisted cases.

### PUB-11 — Paid-but-unconfirmed and refund status

- **Role:** Passenger (owner/verified); also the landing target from `PUB-06` failure and `ADM-13` referrals
- **Purpose:** Explain “paid but not confirmed” and track the refund obligation without issuing any ticket (FR-047).
- **Components:** Plain-language explainer (“Your payment was received, but your seats could not be confirmed, so no ticket was issued.”), payment reference (masked), refund status pill + expected next step (server-provided wording; timelines are O-06/O-05 and are not invented), retrieval/PNR reference, support guidance slot.
- **Actions:** Refresh status; retrieve booking (`PUB-08`); start a new search (`PUB-01`) — clearly separated from the failed attempt.
- **Permissions:** Owner/verified. No “retry confirmation” button is offered (confirmation is guarded server-side; a retry affordance would imply the user can force it).
- **Business rules:** Payment state ≠ booking state (FR-020, FR-045–FR-047; AC-17 family for duplicates). The original payment record is never described as edited/deleted; refund is its own record (DDR-010).
- **States:** ConfirmationFailed → RefundPending → Refunded; RefundFailed (retry is staff/system-side, shown as “refund needs attention” + support guidance); duplicate-payment variant (“duplicate payment detected — refund in progress”) using the same layout.
- **Responsive:** Single column; status pill + next-step text always above the fold.
- **Refs:** FR-045–FR-047; US-010, US-041 (staff side); AC-17. Decisions: O-05, O-06, O-14, AQ-02, AQ-17.

### PUB-12 — Sign-in / account (optional surface)

- **Role:** Passenger (if O-07 approves accounts)
- **Purpose:** Authenticate an optional passenger account. **Neutral design:** rendered only if O-07 resolves to account-based checkout; guest checkout (search/hold/pay/retrieve without account) remains the default flow in all other screens.
- **Components:** Sign-in form (Better Auth surfaces), optional register link, “Continue as guest” escape, session-expired variant.
- **Actions:** Sign in/out; continue guest; re-authenticate returning to the preserved task.
- **Permissions:** Identity only — signing in grants no booking/payment authority beyond ownership scoping (FR-051).
- **Business rules:** No passenger capability (discounts, stored cards, history) is designed beyond booking ownership/retrieval until approved (O-07, O-24).
- **States:** Signed-out; signing-in; denied (generic); session-expired (return-to-task).
- **Responsive:** Narrow centred card.
- **Refs:** FR-024, FR-028, FR-051; US-011. Decisions: O-07, AQ-12 (step-up is staff-side; passenger MFA is not asserted).

---

## Counter screens

### CTR-01 — Sign in and counter binding

- **Role:** Counter Agent / Counter Supervisor (staff session)
- **Purpose:** Establish identity (Better Auth) and display the server-derived counter binding before any sale (FR-052).
- **Components:** Sign-in form, bound-counter card (counter code/name, assignment state), agent identity + roles, binding-error guidance.
- **Actions:** Sign in; proceed to shift (`CTR-02`/`CTR-03`) only when binding is present; sign out.
- **Permissions:** Staff capability required. Counter/agent/shift are never user-typed selectors for attribution (a counter *picker* for assignment management is `ADM-11`, administrator-side).
- **Business rules:** Identity ≠ authorization (FR-051). Session-valid but unassigned staff land on an explanatory state, not a sale screen (US-015, AC-23).
- **States:** Signed-out; binding present; binding missing/revoked (explanation + contact-admin guidance); denied-generic.
- **Responsive:** Centred card; context bar appears on all subsequent counter screens.
- **Refs:** FR-051, FR-052; US-015, US-046; AC-23; ADR-004, ADR-005; DDR-017. Decisions: O-08, O-09, AQ-12, AQ-18 (device binding placeholder only).

### CTR-02 — Open shift

- **Role:** Counter Agent (own shift); Supervisor may open own shift too
- **Purpose:** Open the shift with opening-float declaration so sales can be attributed (FR-032).
- **Components:** Counter/agent header (server-derived), opening-float amount entry (money input in minor-unit terms rendered as currency — the only place a user types an amount, and it is a declaration, not a fare), reason/note if configured (O-09), Open-shift confirm.
- **Actions:** Declare opening cash → Open; Cancel (no shift, no sale path).
- **Permissions:** `shift.open` capability + assigned counter. One open shift per counter is the proposed default (DDR-018) — if O-09 chooses shared counters, this screen’s copy/constraint changes per `12` UIX-06; until then a second opener gets “A shift is already open at this counter.”
- **Business rules:** No sale, hold, or payment capture exists before this completes (FR-032, FR-052; AC-13). Opening float is recorded, never inferred.
- **States:** No shift; opening (form); already-open (→ `CTR-03`); open-failed (retry-safe, idempotent).
- **Responsive:** Single column; amount + confirm sticky on mobile.
- **Refs:** FR-032, FR-052; US-016; AC-13; DDR-018. Decisions: O-09.

### CTR-03 — Shift home / counter dashboard

- **Role:** Counter Agent (own shift); Supervisor sees counter scope
- **Purpose:** Operational home during a shift: context, quick actions, today’s counters, connectivity state (FR-032, FR-039).
- **Components:** Persistent context bar, shift summary card (sales count/total so far, refunds/voids today — server-derived), quick actions (New sale, Lookup, Exception), connectivity/read-only indicator, open-exceptions count (own counter).
- **Actions:** Start sale (`CTR-04`); lookup (`CTR-09`); record exception (`CTR-11`); close shift (`CTR-12`).
- **Permissions:** Agent = own shift/counter; supervisor = assigned counters, read + approval entry points (CTR-14).
- **Business rules:** Totals here are informational; the authoritative reconciliation is `CTR-12` derived from payment/refund records (FR-039). During outage this screen becomes `CTR-13` (mutation actions removed; confirmed-ticket lookup/print retained).
- **States:** Open shift; read-only outage; shift closed (→ summary/verify states); no-shift (→ `CTR-02`).
- **Responsive:** KPI cards stack; quick actions remain thumb-reachable.
- **Refs:** FR-032, FR-037, FR-039; US-027; ADR-016. Decisions: O-09, O-14.

### CTR-04 — Counter segment search

- **Role:** Counter Agent / Supervisor (with open shift)
- **Purpose:** Find trips for the customer’s segment with live segment availability — same inventory/vocabulary as online (FR-033).
- **Components:** StopPicker pair + date (compact, keyboard-first), results list (departure, bus/layout, segment fare, seats-available-for-segment, sales status), Refresh.
- **Actions:** Search; open trip → `CTR-05`; change segment.
- **Permissions:** Requires open shift for sale path. Search-as-information still requires staff session; in read-only mode results may display with a stale/read-only banner but cannot proceed to hold (see CTR-13).
- **Business rules:** Identical segment/availability semantics to `PUB-02` (FR-013–FR-017). Channel never changes availability (D-03).
- **States:** Pair-invalid; loading; results; empty; error/retry; read-only (informational only).
- **Responsive:** Desktop two-pane (search+results left, summary right); mobile stacked with sticky segment summary.
- **Refs:** FR-013–FR-017, FR-033; US-017; AC-01, AC-04, AC-13; ADR-007. Decisions: O-02, O-03 (fare display), O-14.

### CTR-05 — Counter seat selection and hold

- **Role:** Counter Agent
- **Purpose:** Select seats for the exact segment and place the shared-inventory hold quickly at the counter (FR-018, FR-033).
- **Components:** SeatMap (server states for segment), legend with adjacent-reuse example, selected summary, fare estimate line (server quote basis — labelled estimate until quoted), Hold action, hold-countdown banner after hold.
- **Actions:** Toggle seats; Hold seats (all-or-nothing); Refresh on conflict; Clear selection.
- **Permissions:** Open shift + counter assignment (server-derived). Agent holds on behalf of the counter customer; ownership/attribution recorded server-side (counterId/shiftId server-derived, FR-052).
- **Business rules:** Same atomic overlap rule as online (FR-018–FR-021; AC-06, AC-07, AC-13). Hold duration display is configuration-driven (O-04); a proposed extension affordance for supervisors is `CTR-14`/US-031 state, not an agent button.
- **States:** Map loading; selectable; holding (progress); held (countdown + continue); conflict (refreshed map, alternatives, no silent substitution); hold-expired (reselect); inventory-unavailable → `CTR-13`.
- **Responsive:** Dense grid on desktop; mobile keeps ≥44 px seats in a scrollable map card + sticky Hold bar.
- **Refs:** FR-016–FR-021, FR-023, FR-033; US-017, US-018, US-050–US-052; AC-04–AC-08, AC-13; ADR-007; DDR-001–DDR-007. Decisions: O-04, O-09, O-14.

### CTR-06 — Counter passenger capture

- **Role:** Counter Agent
- **Purpose:** Capture passenger/contact details for the held seats at counter speed (FR-024, FR-025 as applied at counter; US-019).
- **Components:** Contact fields, per-passenger rows (name; category/mobile only if O-07/O-24 require), seat chips (read-only), hold countdown.
- **Actions:** Complete details → `CTR-07`; Back to seats (selection preserved client-side; server hold continues to expiry).
- **Permissions:** Shift-bound agent. No passenger account is required of the walk-in customer by default (O-07 neutral).
- **Business rules:** Same minimum-data neutrality as `PUB-04`. Party-size bound O-16 applies identically.
- **States:** Editing; validation errors; hold expiring/expired (reselect path); read-only (form disabled with explanation — no offline capture-to-print path exists).
- **Responsive:** Compact rows; sticky continue.
- **Refs:** FR-024, FR-025; US-019; DDR-008. Decisions: O-07, O-16, O-24.

### CTR-07 — Record payment and confirm (counter)

- **Role:** Counter Agent
- **Purpose:** Record the approved payment method/amount against the server quote, then trigger guarded confirmation — as two visible steps (FR-026 counter analogue via FR-034, FR-045; ADR-009).
- **Components:** Fare breakdown (server quote), payment-method selector (methods per O-05 — cash/card/MFS slots rendered only as configured; provider entries remain provider-hosted), amount display (read-only from quote; cash tendered/change is a local arithmetic aid only if shown, never stored as the fare), Record-payment action, confirmation status area.
- **Actions:** Record payment → server confirmation attempt → on success `CTR-08`; on confirmation failure → exception/recovery panel (no ticket; `CTR-11` cash exception pre-linked, refund path per O-06/O-14).
- **Permissions:** Shift-bound agent. Approval of any resulting exception/refund is not available here (supervisor/finance, CTR-14/ADM-15).
- **Business rules:** Recorded amount/method must match the quote (FR-034). Cash collected but unconfirmed ⇒ no ticket + exception + remediation workflow (PRD §13; O-14/AQ-17) — the screen must say this before payment (“If confirmation fails, no ticket is issued and this payment goes to exception handling.”). Duplicate recording is detected, not double-counted (FR-038, FR-047; AC-15, AC-17).
- **States:** Awaiting payment; recording; payment-recorded-confirming; confirmed (→ print); confirmation-failed (exception path); payment-failed (retry within hold per O-04); read-only (whole screen replaced by `CTR-13` notice).
- **Responsive:** Method selector as large radio cards; confirm/print never implied by payment success alone.
- **Refs:** FR-020, FR-034, FR-038, FR-045, FR-047; US-020; AC-13, AC-15, AC-17; ADR-009; DDR-006, DDR-010. Decisions: O-04, O-05, O-06, O-14.

### CTR-08 — Issue, print, and reprint ticket

- **Role:** Counter Agent (issue/print/reprint); passenger sees the same artifact in `PUB-07`
- **Purpose:** After confirmation only: present the server-rendered ticket, print via browser/PDF, and reprint with audit (FR-027, FR-035).
- **Components:** Ticket artifact preview (per passenger), Print button, reprint action with reason (reprint is audited; original ticket number unchanged), “printer failed? reprint” recovery note.
- **Actions:** Print; Reprint (reason dialog when required by configuration/O-18); New sale; Lookup.
- **Permissions:** Print follows confirmation. Reprint scope is O-18 (default design: own-counter/shift sales; supervisor wider — CTR-14/ADM-13). Reprint never creates a booking or changes inventory.
- **Business rules:** No ticket object exists before confirmation to print (FR-020; US-021). Printer failure after confirmation leaves the digital ticket valid; reprint is the recovery (AC-16). QR raw token handling overlays are not designed (hash-only storage, DDR-009).
- **States:** Ready-to-print (confirmed); printing (browser dialog is OS-level; screen shows “sent to print” only as local feedback, never as ticket truth); printed; voided-ticket view (no valid print action); read-only mode: confirmed tickets remain printable (CTR-13 explicitly preserves this).
- **Responsive:** Preview dialog centres the artifact; print stylesheet isolates ticket(s).
- **Refs:** FR-027, FR-035, FR-050; US-021, US-022; AC-13, AC-16; DDR-009, DDR-019. Decisions: O-10, O-17, O-18, AQ-07, AQ-18.

### CTR-09 — Counter booking lookup

- **Role:** Counter Agent (own counter/shift sales by default); Supervisor (counter scope)
- **Purpose:** Find a booking/ticket for reprint, status explanation, or cancellation assistance (FR-028 counter analogue; FR-035, FR-036).
- **Components:** Lookup inputs (PNR, ticket number, mobile — as configured), result summary (status pill, segment, seats, passengers), ticket actions (view/print/reprint), cancel entry (`CTR-10` when policy/capability allows).
- **Actions:** Search; open result; reprint (`CTR-08`); request cancel/refund (`CTR-10`); record exception (`CTR-11`).
- **Permissions:** Scoped lookup (O-18). Cross-counter/company lookup is supervisor/admin/support scope (`ADM-13`), not an agent free search. Every lookup of another customer’s booking is permission-checked server-side.
- **Business rules:** Lookup is read-only with respect to inventory; it never releases or re-holds seats. Sensitive views/actions audit under FR-050.
- **States:** No query; searching; found (any booking state, explained); not-found (generic); out-of-scope (denied wording without leaking existence beyond approved scope); read-only (lookup/print remain available — this is a CTR-13 lifeline screen).
- **Responsive:** Results as cards; actions as labelled buttons.
- **Refs:** FR-028, FR-035, FR-036, FR-050, FR-051; US-022, US-023; AC-16, AC-23. Decisions: O-17, O-18.

### CTR-10 — Counter cancellation / refund request

- **Role:** Counter Agent (request; own sale, per policy); Supervisor approves within limits (CTR-14)
- **Purpose:** Request cancellation/refund for a counter sale per approved policy (FR-036, FR-046).
- **Components:** Booking summary, affected-seat/passenger selector (policy-dependent), reason-code select (+note when required), server policy result slot (eligibility/amount — never computed here), submit + refund-status link.
- **Actions:** Submit request → RefundPending visibility; Escalate/record exception when cash handling is involved (`CTR-11`).
- **Permissions:** Agent requests only; approval capability (`refund.approve`) is supervisor/finance/admin per O-08 matrix. Separation of duties is enforced server-side and reflected by hiding approve actions from the requester.
- **Business rules:** Releases only the cancelled interval (FR-022; AC-18). Cash refunds follow the approved manual-evidence path only when O-06/O-14 define it; the UI reserves an evidence-reference slot without inventing procedure.
- **States:** Eligible; not-eligible (server reason); submitted/refund-pending; approved/rejected (supervisor side); succeeded/failed refund.
- **Responsive:** Policy result pinned above confirm on mobile.
- **Refs:** FR-022, FR-036, FR-046, FR-050; US-023, US-029, US-041; AC-18. Decisions: O-06, O-08, O-14.

### CTR-11 — Record cash exception

- **Role:** Counter Agent (records); Supervisor/Finance approves (CTR-14/ADM-12)
- **Purpose:** Record variance, duplicate payment, correction, reversal, or cash-collected-but-unconfirmed without altering originals (FR-038).
- **Components:** Exception type selector, linked sale/payment/shift context (auto-attached where known), amount (declaration/context per type), reason-code select + note, evidence slot (neutral, O-14).
- **Actions:** Submit (pending) → appears in supervisor queue; link from `CTR-07` failure is pre-filled.
- **Permissions:** Recording is agent-capable; approval/correction authority is never rendered for the recorder (US-024, US-029; AC-15, AC-17).
- **Business rules:** Original payment/booking records are never edited by this screen (FR-038). A reversal is a new exception, not an overwrite (DDR-010 family).
- **States:** Draft; submitted-pending; approved/rejected (read-back); read-only outage: recording is unavailable if it requires server write — queued-offline exception capture is **not** designed (D-06; procedure is O-14).
- **Responsive:** Type as radio cards; amount fields labelled as declarations.
- **Refs:** FR-038, FR-047, FR-050; US-024; AC-15, AC-17; DDR-010, DDR-019. Decisions: O-08, O-14, AQ-17.

### CTR-12 — Close shift and reconcile

- **Role:** Counter Agent (close own); Supervisor/Finance verifies
- **Purpose:** Declare closing cash, show derived expected cash + variance, and submit for verification (FR-032, FR-039).
- **Components:** Shift summary (sales/refunds/voids/corrections counts and totals by method — server-derived), declared-closing amount entry, expected-cash display, variance display + reason-code requirement when non-zero (O-09), pending-exceptions list, Close & submit action.
- **Actions:** Close shift; verify (supervisor/finance capability, same screen state); reopen only via audited admin path if O-09 allows (default: no agent reopen).
- **Permissions:** Agent closes own; verification requires `shift.verify`-class capability (Stage 03 catalogue). Verified shifts are immutable in UI (corrections via CTR-11).
- **Business rules:** Expected cash is computed from immutable records, never from typed totals (Stage 04 §3.6). Unresolved exceptions block or flag closing per O-09 — the screen renders the server’s blocking/flagging result verbatim, it does not choose.
- **States:** Open; closing-declaration editing; closed-unverified; verified (terminal); reopen-requested (only if policy exposes it).
- **Responsive:** Summary table collapses to stacked totals; variance callout stays visible.
- **Refs:** FR-032, FR-038, FR-039; US-025, US-027, US-030; AC-13, AC-15; DDR-018, DDR-019. Decisions: O-08, O-09.

### CTR-13 — Read-only outage mode

- **Role:** Counter Agent / Supervisor (counter area, inventory unreachable)
- **Purpose:** Fail-closed operating mode: no holds, payments, issues, cancels, or exception writes; confirmed information stays accessible (FR-037; D-06; ADR-016; AC-14).
- **Components:** Persistent outage banner (lock icon + “Read-only — inventory unavailable”), explanation (what is unavailable and why sales are stopped), last-known context disclaimer (any displayed availability is stale and labelled with its time), confirmed-ticket lookup/print entry (`CTR-09`/`CTR-08`), shift status (view), procedure slot (O-14 manual procedure reference — text/link configured, not authored here).
- **Actions:** Lookup confirmed tickets; print confirmed tickets; refresh/retry connection; exit only when the server reports inventory reachable again.
- **Permissions:** All roles in counter area. Mutation controls are absent and deep links land here with the explanation (server also rejects mutations — UI hiding is never the control).
- **Business rules:** Confirmed tickets remain valid during outage (corrected rule 18). No offline sale, offline hold, or “sell now, sync later” affordance exists anywhere (D-06, A-09). Cash-collected-but-unconfirmed remediation is an O-14 procedure surfaced as guidance, not a screen flow that issues tickets.
- **States:** Entered (auto on inventory-unreachable signal from server context); still-outage; recovered (banner clears, mutation nav returns, with a “re-check availability before selling” note because cached views are stale — ADR-018).
- **Responsive:** Banner sticky top; lookup remains fully usable one-handed.
- **Refs:** FR-037, FR-052; US-026; AC-14; ADR-016; DDR-005, DDR-021. Decisions: O-14, AQ-17.

### CTR-14 — Supervisor approvals (counter supervision)

- **Role:** Counter Supervisor (within assigned counters and monetary limits — O-08)
- **Purpose:** Approve/reject refunds, voids, corrections, cash exceptions; verify shifts; review reprints (FR-036, FR-038, FR-039, FR-046, FR-050).
- **Components:** Queue list (type, amount, requester, counter/shift, age, reason), detail panel (original transaction, policy/limit context from server, requester ≠ approver enforced), Approve/Reject with reason dialog, limit-exceeded notice routing upward (finance/admin).
- **Actions:** Approve; reject with reason; verify shift (`CTR-12` state); extend hold **only if** O-04/US-031 is approved (reserved disabled-with-reason state until then — see `12` UIX-03).
- **Permissions:** `refund.approve` / `correction.approve` / `shift.verify`-class capabilities, scoped + limited server-side. The requester never sees their own approval buttons (separation of duties).
- **Business rules:** Every decision audits with actor/reason (FR-050; AC-24). Amounts above limit are not approvable here — the screen says who can decide instead of offering a half-action.
- **States:** Queue empty; pending; approved; rejected; escalated/out-of-limit; already-decided (idempotent read-back).
- **Responsive:** Queue stacks above detail on mobile; decision buttons sticky.
- **Refs:** FR-036, FR-038–FR-040, FR-046, FR-050, FR-051; US-028–US-031; AC-15, AC-17, AC-23, AC-24; ADR-005, ADR-015; DDR-017–DDR-019. Decisions: O-04, O-08, O-14.

---

## Back-office screens

### ADM-01 — Dashboard (role-scoped)

- **Role:** Operations / Finance / Support / Administrator / Supervisor (widgets per capability)
- **Purpose:** At-a-glance operational/financial posture without granting cross-role data (FR-049).
- **Components:** Widget cards (today’s departures/sales, occupancy alerts, pending approvals, open shifts, reconciliation exceptions, inventory-integrity alerts) — each linking to its owning screen; no widget renders data the role cannot open.
- **Actions:** Drill into owning screen; refresh.
- **Permissions:** Widget visibility = capability visibility (`report.*`, oversight scopes). A finance widget never appears for support, etc. (PRD §3.2).
- **Business rules:** Dashboard numbers are entry points, not records; every figure resolves to ADM-16/ADM-14/ADM-20 detail. Integrity alerts (Stage 04 §14.7) are shown as incidents requiring investigation, never auto-repaired in UI.
- **States:** Loading skeletons; empty (no data yet today); partial (some sources unavailable — labelled, not zero-filled silently).
- **Responsive:** Widget grid 4→2→1 columns.
- **Refs:** FR-049, FR-051; US-053, US-055; AC-26; ADR-013 (read models), ADR-016. Decisions: O-13, O-22, O-23.

### ADM-02 — Trips list

- **Role:** Operations Manager; Administrator (config/introspection)
- **Purpose:** Find dated trips by date/route/status/sales state and open management (FR-008, FR-009).
- **Components:** Filters (serviceDate, route, direction, status, salesStatus), table (trip code, route/direction, departure, bus, layout version, status/sales pills, confirmed count for segment context), New trip action.
- **Actions:** Filter; open → `ADM-03`/`ADM-04`; create-trip entry.
- **Permissions:** `trip.create` family for create/edit; list visibility per ops scope.
- **Business rules:** A trip pins route version + layout version + bus (DDR-014); the list shows versions so “which layout is selling?” is never ambiguous. Duplicate-departure prevention is server-side (Stage 04 trips unique tuple); UI surfaces the server rejection plainly.
- **States:** Loading; empty; error; stale (refresh affordance).
- **Responsive:** Table → cards under tablet; filters collapse.
- **Refs:** FR-008, FR-009, FR-010; US-035, US-036; AC-22; DDR-014. Decisions: O-13, O-20.

### ADM-03 — Create / edit / publish trip

- **Role:** Operations Manager
- **Purpose:** Compose a dated trip (route version, direction, stop times, bus, layout version) and publish it for sale, triggering inventory seeding (FR-008; DDR-004).
- **Components:** Route + version selector (published versions only), direction, serviceDate + departure, stop-times editor (ordered, from pinned route), bus selector (active only), layout selector (published version), publish-impact panel (seat count to be seeded, fare coverage readiness), Publish dialog (blast radius: “creates N seat inventories; sales open after seeding check”).
- **Actions:** Save draft; publish (dialog + reason/audit); unpublish/suspend sales where the lifecycle allows (FR-008/FR-009 states).
- **Permissions:** `trip.create`/`trip.publish` capabilities. Editing after sales exist is constrained (FR-010): fields become read-only with “locked — N confirmed bookings” explanation; changes route to the O-20 workflow (ADM-04), never silent in-place edits.
- **Business rules:** Stop indexes here are the authoritative interval indexes for the trip (Stage 04 §5.1). Sales open only after inventory count check passes (DDR-004) — the publish outcome message distinguishes “published, sales open” from “published, seeding incomplete” (fail-closed).
- **States:** Draft; validation errors (incomplete stop times, unpublished dependencies, capacity mismatch); publishing; published sales-open; sales-suspended/closed.
- **Responsive:** Editor single-column; stop-times table scrolls horizontally inside its card only.
- **Refs:** FR-005, FR-008–FR-010; US-034–US-036; AC-22; DDR-004, DDR-014. Decisions: O-02, O-13, O-20.

### ADM-04 — Trip detail, status, manifest, disruption

- **Role:** Operations Manager (status/disruption); Supervisor/Finance (read manifest per scope)
- **Purpose:** Operate one trip: lifecycle status, sales control, cancellation/disruption with remediation, and the passenger manifest (FR-009, FR-011, FR-012, FR-048).
- **Components:** Trip header (pinned versions, stop times), status/sales controls, cancellation object (reason, remediation state — O-21), manifest table (seat, passenger, segment, ticket no., status), segment-occupancy mini-view (“for each leg, seats confirmed” derived display — labels it as per-leg occupancy, explained in `09`).
- **Actions:** Advance status (scheduled→boarding→departed→completed guards); suspend/resume sales; cancel trip (reason dialog, shows affected bookings; stops sales, releases holds server-side, starts refund/rebook per O-21 — UI does not choose amounts); export manifest (per O-22 export rules).
- **Permissions:** `trip.cancel`/`trip.disrupt` capabilities; manifest read scoped. Financial remediation approvals live in ADM-15, not here.
- **Business rules:** Cancellation never deletes bookings/tickets (Stage 04 §5.1). Post-sale route/layout/bus changes are blocked here with the O-20 explanation (FR-010; AC-22).
- **States:** Each lifecycle state (see `09` §6); cancelled (remediation pending/result); completed (read-only); integrity-alert overlay if inventory incomplete.
- **Responsive:** Manifest table → stacked passenger cards on mobile; controls remain labelled buttons.
- **Refs:** FR-009–FR-012, FR-048; US-036–US-038; AC-21, AC-22; DDR-014. Decisions: O-20, O-21, O-22.

### ADM-05 — Routes

- **Role:** Operations Manager; Administrator
- **Purpose:** Maintain versioned, direction-specific ordered stop sequences (FR-002, FR-004).
- **Components:** Routes list (code, direction, version, status, effective window), sequence editor (ordered stop rows with index badges, display-name snapshot preview), publish/retire actions, checksum/coverage hints from server.
- **Actions:** Create draft version; reorder/add/remove stops (draft only); publish (dialog — new version, prior published version’s trips unaffected); retire.
- **Permissions:** `route.manage`. Published versions are immutable in UI (any change = new version — DDR-014).
- **Business rules:** Indexes contiguous from 0; same stop twice in one direction rejected server-side and shown inline. Return direction is its own route document (O-02); the editor never offers “reverse this route” as a publish action.
- **States:** Draft editing; published; retired; publish-blocked (overlap/incomplete).
- **Responsive:** Sequence editor drag is enhancement only — every reorder is also a keyboard-operable move-up/down button action (see `10`).
- **Refs:** FR-002–FR-004, FR-010; US-032, US-033; AC-03; DDR-014. Decisions: O-01, O-02.

### ADM-06 — Stops

- **Role:** Operations Manager; Administrator
- **Purpose:** Maintain canonical stop identity, display name, aliases, geography (FR-003).
- **Components:** Stops table (code, canonical name, display name, aliases, status), edit form (display name + aliases editable; code/stable identity read-only after creation), retire action with reference warning.
- **Actions:** Create/edit display+aliases; retire (blocked while a published route references it — server reason shown).
- **Permissions:** `stop.manage`.
- **Business rules:** Renaming display text never rewrites historical trips/bookings/tickets (snapshots — DDR-014); the editor warns: “New trips will show the new name; sold tickets keep the name they were sold with.” Alias collisions across stops are server-rejected (Stage 04 §4.1).
- **States:** Active; retired; validation errors.
- **Responsive:** Table→cards; alias chips wrap.
- **Refs:** FR-003; US-033; DDR-014. Decisions: O-01.

### ADM-07 — Buses

- **Role:** Operations Manager; Administrator
- **Purpose:** Maintain physical vehicles and capacity truth (FR-005).
- **Components:** Fleet table (registration, code, type, capacity, status), edit form (status, default layout reference), retire-with-future-trips warning.
- **Actions:** Create/edit; set maintenance/retire (blocked while future published trips reference it — server reason).
- **Permissions:** `bus.manage`.
- **Business rules:** `seatCapacity` must match the assigned layout’s sellable count (server-validated). A bus does not own the selling layout — trips pin layout versions (DDR-014); the UI must not imply editing a bus re-layouts sold trips.
- **States:** Active; maintenance; retired; capacity-mismatch error.
- **Responsive:** Cards on mobile.
- **Refs:** FR-005, FR-010; US-034; AC-22; DDR-014. Decisions: O-20.

### ADM-08 — Seat layouts

- **Role:** Operations Manager; Administrator
- **Purpose:** Maintain versioned seat maps defining stable `seatId`s (FR-005).
- **Components:** Layout list (code, version, bus type, total sellable), seat-grid editor/preview (seatId, label, row/column, type, sellable toggle), publish dialog.
- **Actions:** Create draft version; edit seats (draft only); publish (immutable thereafter); retire.
- **Permissions:** `layout.manage`.
- **Business rules:** Published layout immutability mirrors routes (DDR-014). Preview renders the *same* seat language as `PUB-03` so ops sees what passengers see. Post-sale layout change is O-20 workflow territory (ADM-04), never an edit here (FR-010; AC-22).
- **States:** Draft; published; retired; validation errors (duplicate label/seatId, capacity mismatch).
- **Responsive:** Grid editor scrolls within card; sellable toggles are switches with text labels.
- **Refs:** FR-005, FR-010; US-034; AC-22; DDR-014. Decisions: O-20.

### ADM-09 — Fare versions list

- **Role:** Operations Manager / Finance / Administrator (per O-08/O-19 split)
- **Purpose:** Oversee versioned segment fare tables by route/direction and their lifecycle (FR-040, FR-043).
- **Components:** Table (route, direction, version, method, currency, status, effective window, entry coverage indicator), New-version action.
- **Actions:** Open version (`ADM-10`); filter by status/effective date.
- **Permissions:** `fare.read` to view; edit/publish capabilities separate (Stage 03 §6.3).
- **Business rules:** One published version covers a given instant per route/direction (server-enforced overlap rejection shown plainly). Method (pair matrix vs distance/formula) is O-03 — the list displays the configured method per version, it does not default the business choice.
- **States:** Draft / pending-approval / published / retired rows.
- **Responsive:** Cards on mobile.
- **Refs:** FR-040, FR-043; US-048; AC-20; ADR-011; DDR-012, DDR-015. Decisions: O-03, O-19.

### ADM-10 — Fare version editor and publish/approval

- **Role:** Fare editor (ops/admin) + approver (second person per O-19 workflow)
- **Purpose:** Build/verify complete pair coverage and publish a fare version separably from creating it (FR-040–FR-044).
- **Components:** Pair-matrix grid (origin×destination cells, category selector per O-24 — adult-only until categories approved), amount entries (integer minor units rendered as currency), coverage checklist (every valid ordered pair × active category), rounding-rule display, effective-window fields, approval/publish dialog (approver ≠ editor where O-19 requires; reason/notes).
- **Actions:** Edit draft entries; run coverage validation (server result displayed); submit for approval; approve+publish; retire (never while referenced — server reason).
- **Permissions:** `fare.edit` vs `fare.publish` are distinct. Self-approval is hidden/disabled when separation is configured.
- **Business rules:** Entries immutable once published; corrections are new versions (DDR-015). Applicability (booking-time vs travel-date) is a configuration value shown as resolved by the server (O-19/AQ-05); quote snapshots on bookings are historical (FR-041, FR-044; AC-19, AC-20).
- **States:** Draft; incomplete-coverage (missing pairs listed); pending-approval; published; retired; publish-conflict (effective-window overlap).
- **Responsive:** Matrix grid scrolls inside its card; coverage checklist mirrors it. Amount entry is numeric with currency adornment — the only fare-typing surface, staff-only.
- **Refs:** FR-040–FR-044; US-048, US-054; AC-19, AC-20; ADR-011; DDR-012, DDR-015, DDR-016. Decisions: O-03, O-19, O-24, AQ-05.

### ADM-11 — Counters and assignments

- **Role:** Administrator (manage); Supervisor (view own)
- **Purpose:** Maintain counter locations and which staff may operate them, time-bounded (FR-006).
- **Components:** Counters table (code, name, status, device-policy placeholder per AQ-18), assignments editor (staff, counter, valid-from/to, status), deactivate-counter guard (blocked with open shift).
- **Actions:** Create/deactivate counter; assign/revoke staff (revoke requires reason); end assignment.
- **Permissions:** `counter.manage`. Assignment changes audit (FR-050 family).
- **Business rules:** Assignment is authorization context, not identity (FR-052). Device-policy display is neutral until AQ-18 resolves (session-only default in Stage 04 model — shown as configuration fact, not a new rule).
- **States:** Active/inactive counter; active/ended/revoked assignment.
- **Responsive:** Cards on mobile.
- **Refs:** FR-006, FR-052; US-047, US-049; AC-23; DDR-017, DDR-018. Decisions: O-08, O-09, AQ-18.

### ADM-12 — Shifts and cash exceptions (oversight)

- **Role:** Counter Supervisor (own counters), Finance (verify/reconcile), Administrator
- **Purpose:** Monitor shifts/cash and decide exceptions company- or counter-scoped (FR-038, FR-039, FR-046).
- **Components:** Shift list (counter, agent, opened/closed, variance pill, verification state), shift detail (summary by method, declared vs expected, linked exceptions), exceptions queue (same objects as CTR-14, wider scope), approve/reject dialogs with limits.
- **Actions:** Verify shift; approve/reject exception; record reversal as new exception (never edit originals).
- **Permissions:** Scoped by capability+limit (O-08). Agent-originated and agent-approved must remain different people (server-enforced; UI hides self-approval).
- **Business rules:** Verified shift immutable in UI (Stage 04 §3.6); corrections are new `cash_exceptions`. Duplicate-payment records link to refund path (ADM-15) rather than deleting the capture (FR-038, FR-047; AC-15, AC-17).
- **States:** Open/Closed/Verified; exception pending/approved/rejected; variance-flagged.
- **Responsive:** Queue/detail stack on mobile.
- **Refs:** FR-032, FR-038, FR-039, FR-046, FR-047, FR-050; US-028–US-030, US-040, US-042; AC-13, AC-15, AC-17; DDR-018–DDR-020. Decisions: O-08, O-09, O-14.

### ADM-13 — Booking support lookup

- **Role:** Customer Support (scoped read + complaint), Supervisor/Finance (their scopes), Administrator
- **Purpose:** Find any booking in scope to explain status and assist (FR-028 support analogue; FR-050).
- **Components:** Lookup (PNR/ticket/mobile), booking detail (same read model as PUB-09 plus internal refs: payment state, refund state, audit mini-history), complaint recorder (US-044 — see note), assist-cancel entry (routes to ADM-15/CTR-10 objects, never an inline issue/refund by support unless capability+policy grant it).
- **Actions:** Search; open booking; record complaint note (creates support record/audit — no complaint entity was specified in Stage 04, so this is designed as an audited note surface; see `12` UIX-09); start assisted cancellation/refund request within policy.
- **Permissions:** `booking.read.any`-class scoped/sensitive (Stage 03 catalogue). Financial approval is not implied by read access (FR-051).
- **Business rules:** Masked payment data; full PII minimised (NFR-07). Every sensitive view/assist audits.
- **States:** Found (any lifecycle state explained in business words); not-found generic; out-of-scope denial.
- **Responsive:** Lookup card + detail stack.
- **Refs:** FR-028, FR-029, FR-046, FR-050, FR-051; US-043–US-045, US-058; AC-23, AC-24; DDR-019. Decisions: O-06, O-08, O-15, O-18.

### ADM-14 — Payments and reconciliation

- **Role:** Finance Officer (reconcile/verify); Administrator (read)
- **Purpose:** Reconcile provider settlements against bookings, surface paid-but-unconfirmed, duplicates, and refund failures (FR-045–FR-047).
- **Components:** Payment list/filter (status, method/provider, age, booking ref), payment detail (attempt, provider refs, state history, linked events summary — provider event dedupe is server-side; UI shows “2 events received, 1 applied” style facts only as server presents them), reconciliation queues (pending-aged, paid-unconfirmed, duplicate, refund-failed).
- **Actions:** Filter/open; mark reconciliation outcome via approved actions only (no editing amounts/states inline); hand duplicates to refund/exception objects (ADM-15/ADM-12).
- **Permissions:** Financial read/reconcile capability; no fare/route editing from here.
- **Business rules:** Payment success never displays as booking confirmation here either (FR-020). Originals immutable; corrections are new records (DDR-010). Provider choice/settlement cadence is O-05/AQ-02 — provider names render as configured values.
- **States:** Initiated/Pending/Succeeded(+partially-refunded/refunded display)/Failed/Expired/Cancelled payment pills; unmatched/aged flags.
- **Responsive:** Queues as cards with counts; detail stacks.
- **Refs:** FR-045–FR-047; US-039, US-041, US-042; AC-17; ADR-009; DDR-010. Decisions: O-05, O-06, AQ-02, AQ-14.

### ADM-15 — Refunds

- **Role:** Finance (verify/approve), Supervisor (within limit), Administrator; Support/Agent request-only
- **Purpose:** Decide and track refund obligations from approval to payout evidence (FR-046, FR-047).
- **Components:** Queue (booking, amount, method, reason/policy codes, requester, age), detail (linked payment remaining refundable balance as server-presented, tickets affected, approval history), approve/reject/execute-status dialogs, manual-evidence slot (rendered only when O-06/O-14 defines manual methods).
- **Actions:** Approve (limit + separation checks server-side); reject with reason; view provider/manual outcome; retry guidance for failed refunds (system action, shown as status — finance does not force-retry money movement from UI beyond approved affordances).
- **Permissions:** `refund.approve` scoped/limited. Requester ≠ approver where configured.
- **Business rules:** Refund total can never exceed captured amount (server guard; UI shows remaining balance as given, DDR-010). Rejected refunds remain visible as decisions (Stage 04 §9.3).
- **States:** Requested/Approved/Pending/Succeeded/Failed/Rejected/Cancelled (see `09` §6).
- **Responsive:** Queue/detail stack; amount + balance pinned.
- **Refs:** FR-046, FR-047, FR-050; US-010, US-023, US-029, US-041, US-045; AC-18; ADR-009; DDR-010. Decisions: O-06, O-08.

### ADM-16 — Reports

- **Role:** Operations/Finance/Administrator (catalogue per O-22); Supervisor/Agent own-scope only
- **Purpose:** Trip/segment occupancy, sales, refunds, shift and fare-snapshot reporting (FR-049).
- **Components:** Report catalogue (only approved reports render — until O-22 approves the catalogue, the designed set is: trip/segment occupancy, sales summary, refund summary, shift summary, fare-snapshot listing, exceptions listing — each marked proposed), parameter filters (date range, route, counter), results table/chart, export action (format per O-22; export audits).
- **Actions:** Run report; export; drill to ADM-04/ADM-14/ADM-12 source rows.
- **Permissions:** `report.*` capabilities + scope (own shift/counter/company). Export is its own capability (`report.export` family).
- **Business rules:** Reports are read-only and must reconcile to source records (AC-26). Segment occupancy is per-leg/per-segment — never a single whole-trip percentage presented as segment truth. Financial report consistency demand is AQ-14 (primary vs replica is invisible to users; staleness, if any, is labelled by the server — UI shows “as of” time).
- **States:** Catalogue; parameters-incomplete; running; results; empty-range; export-ready/failed.
- **Responsive:** Tables scroll in-card; charts have data-table equivalents (accessibility, `10`).
- **Refs:** FR-049; US-053, US-054, US-057; AC-26; DDR-020 (jobs/outbox behaviour behind exports is invisible). Decisions: O-13, O-22, O-23, AQ-13, AQ-14.

### ADM-17 — Users and roles

- **Role:** Administrator only
- **Purpose:** Manage staff/passenger account administration that the platform owns: staff profiles, role assignments, status (FR-007).
- **Components:** Staff table (employee code, name, roles, status, primary counter), profile editor (role-code multi-select from configured roles, status), roles table (code, capabilities summary, scope, limits display), role editor (capability picker from the code catalogue — unknown capabilities cannot be typed; limits as configured values with “unset = no authority” explainer).
- **Actions:** Create/deactivate staff; assign roles; retire role (blocked while assigned — server reason); suspend/reactivate.
- **Permissions:** `user.manage`/`role.manage`. Identity credentials themselves live in Better Auth surfaces (sign-in flows), not edited as passwords here.
- **Business rules:** Role catalogue is code-defined; this screen assigns, it does not invent capabilities (DDR-017). Deactivation revokes access server-side; UI confirms effect + audit. Monetary limits render exactly as configured (null vs 0 distinction explained in-line, Stage 04 §3.3).
- **States:** Active/suspended/deactivated staff; active/retired role; validation errors.
- **Responsive:** Tables→cards; editors stacked.
- **Refs:** FR-007, FR-051; US-046, US-047; AC-23; ADR-004, ADR-005; DDR-017. Decisions: O-08, AQ-12.

### ADM-18 — Company settings and reason codes

- **Role:** Administrator (`policy.manage`)
- **Purpose:** Maintain singleton company profile and controlled vocabularies; display approved policy values (FR-001).
- **Components:** Company profile form (legal/display name, registration slot per O-10, currency/time-zone/locale display — currency immutable once bookings exist, server-guarded), policy-values panel (each O-dependent value shown with its approval status; `unset` renders “Not approved — dependent features stay unavailable” and offers no fake default), reason-codes table (code, domain, requires-note, status).
- **Actions:** Edit profile (audited); retire reason code (delete never offered for referenced codes); navigate to the owning approval (policy changes happen through their workflows — e.g. fare publish — not free editing here where Stage 04 requires use-case + audit).
- **Permissions:** Administrator + `policy.manage`. Screens elsewhere read these values; they never edit them.
- **Business rules:** A policy with status `unset` must not be presented as a working default anywhere in the product (Stage 04 §10.1). This screen is where that truth is administered.
- **States:** Profile saved; policy approved/proposed/unset per key; code retired.
- **Responsive:** Stacked sections.
- **Refs:** FR-001, FR-050, FR-051; US-049; ADR-015; DDR-019, DDR-022. Decisions: O-01…O-24 values, O-10, O-11, O-15.

### ADM-19 — Audit log

- **Role:** Administrator (full); Supervisor (own counter), Finance/Ops (limited) per matrix
- **Purpose:** Investigate who did what, including denied sensitive attempts (FR-050; US-055, US-058).
- **Components:** Filters (time range, actor, action, entity, outcome), immutable event table (occurred-at in business zone, actor snapshot, action, entity, outcome pill, reason), event detail (bounded before/after changes as presented).
- **Actions:** Filter/open; export under `report.export`-class permission if O-22 allows (audited export).
- **Permissions:** `audit.read` scoped. No edit/delete affordance exists in any state.
- **Business rules:** Audit is evidence presentation over append-only records (DDR-019). Hash-chain display appears only if AQ-16 approves it (reserved slot, `12` UIX-07).
- **States:** Loading; empty (no events match); denied-outcome rows visibly included (they are evidence, not errors to hide).
- **Responsive:** Table→cards; filters collapsible.
- **Refs:** FR-050, FR-051; US-055, US-058; AC-24; ADR-015; DDR-019. Decisions: O-15, AQ-10, AQ-16.

### ADM-20 — Inventory monitoring

- **Role:** Operations Manager (primary); Finance (coherence read); Supervisor (counter scope)
- **Purpose:** Monitor segment occupancy and inventory integrity across trips (FR-016/FR-017 operational view; FR-049).
- **Components:** Trip picker (date/route), per-trip leg-occupancy view (for each leg: confirmed seats / capacity — computed server-side, displayed with leg names), seat-state summary for a chosen segment (counts by server state), integrity-alert panel (missing inventory, confirmed-without-ticket, paid-unconfirmed aged queues — counts link to ADM-14/ADM-04), refresh.
- **Actions:** Inspect trip/segment; jump to trip detail or reconciliation queue; acknowledge alert only via approved ops actions (acknowledgement semantics are operational config — no auto-fix button is designed).
- **Permissions:** Ops scope. No manual seat release/override control is rendered: inventory overrides, if ever approved, require their own governed design (none is approved now — FR-050 family requires reason+audit for any such action).
- **Business rules:** Occupancy is always segment-aware (DDR-002). Expired holds never count as occupancy (DDR-005); held counts are labelled with hold expiry context. Missing seat-inventory on a published trip is an alert/fail-closed sales state, not a “create seat” button (DDR-004).
- **States:** Healthy; degraded (aged paid-unconfirmed queue); integrity-alert; sales-suspended-by-system.
- **Responsive:** Leg view as labelled bars with data-table equivalent; stacks on mobile.
- **Refs:** FR-016, FR-017, FR-021, FR-049; US-050, US-053; AC-06, AC-26; ADR-007, ADR-016, ADR-018; DDR-001–DDR-007. Decisions: O-13, O-22, O-23.

---

## Screen count and cross-reference

| Area | Screens | IDs |
|---|---|---|
| Passenger | 12 | PUB-01…PUB-12 |
| Counter | 14 | CTR-01…CTR-14 |
| Back office | 20 | ADM-01…ADM-20 |
| **Total** | **46** | Every screen above appears in `11-requirements-traceability.md` and in exactly one wireframe file (`05` PUB, `06` CTR, `07` ADM) |

Shared objects rendered in multiple areas (booking detail, ticket artifact, refund queue, shift summary) reuse one component vocabulary (`08`) with area-specific chrome and permission filtering — they are not separate designs per area.


