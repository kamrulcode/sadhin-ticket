# 08 — Component Specifications

| Field | Value |
|---|---|
| Document | Stage 05 — Component Specifications |
| Status | Proposed |
| Boundary | Conceptual props/data needs in words only. **No API contracts, endpoints, payloads, or field-level schemas are defined here** (Stage 06 concern). “Data displayed” means values the component renders from server-provided view data. |

Reusable components are shadcn/ui + Radix primitives composed in domain wrappers (`01` §5). Each spec: Purpose · Conceptual data (displayed, not transported) · Visual states · Interaction · Accessibility · Reusability (screens).

---

## CMP-01 — AppShell / ContextBar

- **Purpose:** Area chrome: passenger header, counter context bar (counter/agent/shift/connectivity), back-office sidebar+topbar.
- **Conceptual data:** Signed-in display name/roles (staff), bound counter, shift state/opened time, inventory-connectivity indicator (counter), navigation items permitted for the role.
- **Visual states:** Passenger anonymous/authenticated; counter normal vs read-only (lock + words, persistent `warning/info` banner); back-office role-filtered nav.
- **Interaction:** Navigation via labelled links/buttons; connectivity indicator is informational (refresh action where safe); sign-out).
- **Accessibility:** Landmark regions (`banner`, `navigation` labelled by area), current page marked (`aria-current`), context bar not focus-trapping.
- **Reused:** All PUB/CTR/ADM screens (area variants).

## CMP-02 — StopPicker (origin/destination pair)

- **Purpose:** Ordered segment selection (FR-013).
- **Conceptual data:** Candidate stops for the chosen route context with display names (+aliases as search hints, identity hidden), selected origin/destination, pair-validity message from validation.
- **Visual states:** Empty; origin chosen; pair invalid (inline error, destination cleared); route-context note (“Return direction is a separate route” when applicable, O-02).
- **Interaction:** Typing filters by name/alias (listbox); swap re-validates rather than blindly swapping meaning; changing origin re-constrains destination options; keyboard: type + arrows + Enter, Esc closes list.
- **Accessibility:** Labelled comboboxes with visible labels, `aria-expanded`/`aria-activedescendant` semantics via the primitive, error linked with `aria-describedby`, not colour-only.
- **Reused:** PUB-01, CTR-04; compact variant in ADM-16 filters (filter use noted as such).

## CMP-03 — SeatMap + SeatButton

- **Purpose:** Render server-provided per-seat states for one trip and one segment; support client selection only (FR-016/FR-017; Stage 03 §3.4).
- **Conceptual data:** Layout geometry (rows/columns/deck from pinned layout), per-seat server state (Available / Held-by-you / Held-by-other / Sold-conflicting / Not-sellable), seat label, selected-by-you set (client-only), passenger-target count.
- **Visual states:** Per `01` §1.2: fill + icon/pattern + accessible name (`12B — Available for Mawa to Vagga`); selected (check badge); held-by-you (countdown text in summary, not per-seat timers); unavailable (hatch/✕); not-sellable (dashed ⊘); loading skeleton preserving grid geometry; stale banner after refresh/conflict.
- **Interaction:** Click/tap/Space toggles Available seats; unavailable seats are disabled buttons that still expose their state name (focusable explanation rather than removal from tab order where the primitive allows — see `10`); refresh button re-requests states; container is horizontally scrollable on mobile without shrinking targets below 44 px.
- **Accessibility:** Grid/roving keyboard support per `10` §4 (arrow roving, Home/End, Enter/Space toggle); legend with text always rendered; state changes announced (`aria-live` polite for “seat taken, map refreshed”); never colour-only.
- **Reused:** PUB-03, CTR-05; read-only preview variant in ADM-08 and occupancy summaries in ADM-20 (counts, not interactive map).

## CMP-04 — HoldTimerBanner

- **Purpose:** Show remaining hold time and expiry consequences consistently (FR-018/FR-019; O-04 duration is configuration).
- **Conceptual data:** Server-provided expiry instant, display label (“Seats held”), expired flag.
- **Visual states:** Normal countdown (tabular numerals); warning under an approved display threshold (e.g. final minute — display-only, no policy meaning); expired (replaced by recovery banner, `09`).
- **Interaction:** None (no extend button in passenger UI; extension is supervisor/server-gated by O-04 and appears only in CTR-14 if approved).
- **Accessibility:** Timer text updates are throttled for screen readers; expiry announced assertively once (`aria-live`); `prefers-reduced-motion` disables pulsing.
- **Reused:** PUB-04/05/06, CTR-05/06/07.

## CMP-05 — FareBreakdown / QuoteSummary

- **Purpose:** Render the server quote snapshot: base lines, approved discount/fee lines (O-24), total, currency, quote expiry (FR-041/FR-042; DDR-016).
- **Conceptual data:** Segment label, per-line label/kind/amount, total, currency, quote state (active/expired/consumed as presented).
- **Visual states:** Active; expired (total dimmed + “Get a new quote” recovery, never editable); invalidated-by-segment-change (explained, re-price action).
- **Interaction:** Read-only. Expand/collapse on mobile keeps total visible.
- **Accessibility:** List/table semantics for lines; total is not colour-only; amounts use tabular numerals.
- **Reused:** PUB-02 (per-passenger teaser), PUB-05, PUB-09, CTR-05 (estimate-labelled), CTR-07, ADM-10 (editor variant is separate CMP-15).

## CMP-06 — PaymentPanel

- **Purpose:** Provider-hosted payment entry/status surface for the quoted amount (FR-026, FR-034, FR-045; O-05).
- **Conceptual data:** Payable total + currency (from quote), configured method/provider presentation slots, payment status owned by server (pending/succeeded/failed states rendered, never derived), masked reference after payment.
- **Visual states:** Awaiting method; redirecting/processing (progress + words); succeeded-awaiting-confirmation (warning pill, hands off to CMP-07); failed (retry-in-hold guidance).
- **Interaction:** Method choice per configuration; submit locks against double-click; abandonment explains hold-expiry consequence; cash variant (counter) records method+amount as declaration against the quote.
- **Accessibility:** Radio-group semantics for methods; status region `aria-live`; provider iframe/screen must be labelled at the boundary (provider accessibility conformance is AQ-02 dependency, `12` UIX-05).
- **Reused:** PUB-05/06, CTR-07 (cash/card/MFS slots per O-05 configuration).

## CMP-07 — ConfirmationStatusTimeline

- **Purpose:** Show Hold → Payment → Confirmation → Ticket progression without conflating payment and confirmation (FR-020).
- **Conceptual data:** Booking state label (server), payment state label (server), ticket-ready flag (server), PNR reference once created.
- **Visual states:** Each step complete/current/upcoming/failed with icon+words; “Payment received — confirming” current state is visually distinct from Confirmed.
- **Interaction:** Safe “Check status” refresh; terminal failure routes to PUB-11 explainer content.
- **Accessibility:** Ordered list semantics; current step `aria-current="step"`; outcome announced on completion/failure.
- **Reused:** PUB-06, PUB-09, CTR-07 (compact), ADM-13/14 (staff detail variant).

## CMP-08 — TicketArtifact

- **Purpose:** Server-rendered ticket(s): passenger, seat, segment, departure, PNR/ticket numbers, QR area, fare paid (FR-027; DDR-009).
- **Conceptual data:** Ticket fields as displayed; void state; reprint marker where exposed.
- **Visual states:** Issued; voided (stamped words, QR withheld as proof); multi-ticket stack (one artifact per passenger).
- **Interaction:** Print/save (browser print/PDF); copyable references; no edit controls in any state.
- **Accessibility:** Artifact text is real text (not image-only) except the QR graphic, which carries an adjacent textual ticket summary; print isolates the artifact (`@media print` equivalent requirement).
- **Reused:** PUB-07, CTR-08, ADM-13 (read variant).

## CMP-09 — StatusPill + BookingHeader

- **Purpose:** Fixed status vocabulary everywhere (`01` §10, `09`).
- **Conceptual data:** Canonical state word + display label + next-step hint text from server where provided.
- **Visual states:** Per-state pill from `01` §1.3 always with icon/text.
- **Interaction:** None (display). Tappable only where it links to the owning detail (staff queues).
- **Accessibility:** Text is the meaning; pill is not status-by-colour.
- **Reused:** All areas.

## CMP-10 — ReasonDialog (sensitive-action confirmation)

- **Purpose:** Gate void/cancel/refund-approve/trip-cancel/fare-publish/reprint/correction behind effect preview + controlled reason code (+note when required) (FR-050).
- **Conceptual data:** Action title, effect/blast-radius lines (server-presented), available reason codes for the domain, requires-note flags, authority/limit hint, actor’s permission result.
- **Visual states:** Closed; open-invalid (confirm disabled with reason text); submitting; server-denied outcome shown on return.
- **Interaction:** Reason select is the initial focus; confirm enables only when valid; handler is method-agnostic (submit → outcome state on host screen).
- **Accessibility:** Radix dialog semantics (trap, labelledby/describedby, return-focus); Esc cancels except during in-flight money actions where cancel is disabled with explanation.
- **Reused:** CTR-08/10/12/14, ADM-03/04/10/12/15/17, PUB-10 (request variant without approval controls).

## CMP-11 — DataTable / ListCard + Filters

- **Purpose:** Bounded, filterable lists (trips, payments, refunds, shifts, audit, reports) (FR-049, FR-050).
- **Conceptual data:** Column labels, row facts (segment context repeated per row), filter controls, total-count/limit facts as presented, row-action labels per capability.
- **Visual states:** Loading skeletons; empty (named + next action); error+retry; stale (“as of” time) for reports/monitoring.
- **Interaction:** Sorting via header buttons where supported; pagination/load-more bounded (cursor pattern is implementation; design requires bounded results + counts); row actions are labelled buttons.
- **Accessibility:** Real table semantics on desktop (th scope), card equivalents on mobile preserve order of facts; sort state announced.
- **Reused:** ADM-02/09/12/14/15/16/19/20, CTR-14 queue variant.

## CMP-12 — ShiftSummaryCard

- **Purpose:** Derived shift financial summary: counts/totals by method, refunds/voids/corrections, expected vs declared at close (FR-039).
- **Conceptual data:** Server-derived aggregates, declared amount (agent-entered at close only), variance + reason requirement flag, verification state.
- **Visual states:** Open (partial, labelled “so far”); closed-unverified; verified (terminal styling, no edit affordances).
- **Interaction:** Declaration entry only in close state; exception links jump to CMP-13 records.
- **Accessibility:** Definition-list/table semantics; variance is words+figure, never red-only.
- **Reused:** CTR-03 (compact), CTR-12, ADM-12.

## CMP-13 — Exception/ApprovalQueueItem + Detail

- **Purpose:** Requester-side record and approver-side decision for refunds/exceptions/corrections (FR-038, FR-046).
- **Conceptual data:** Type, amount, requester, counter/shift, reason, age, linked originals (read-only), approver limit/scope facts, decision history.
- **Visual states:** Pending; own-request (approve controls absent, “You requested this”); over-limit (routing notice); approved/rejected (terminal, read-back).
- **Interaction:** Approve/Reject open CMP-10; requester actions limited to view/supplement where policy allows.
- **Accessibility:** Queue as list with labelled actions; decision outcome announced.
- **Reused:** CTR-11 (record form variant), CTR-14, ADM-12, ADM-15.

## CMP-14 — ReadOnlyBanner (outage / permission / locked-record)

- **Purpose:** One honest banner pattern for three server-decided restrictions: counter inventory outage (CTR-13), denied access, post-sale locked fields (ADM-03).
- **Conceptual data:** Title, plain-language reason, what remains available, next action/help slot.
- **Visual states:** Persistent top-of-content (outage) vs inline locked-field note; lock icon + words always.
- **Interaction:** Dismiss only for non-outage variants where safe; outage banner is non-dismissible while active.
- **Accessibility:** `role="status"`/alert semantics per severity; not colour-only.
- **Reused:** CTR-13 + all CTR mutations context, ADM-13/17 denials, ADM-03 locked fields.

## CMP-15 — FareMatrixEditor (staff-only)

- **Purpose:** Enter/validate segment pair amounts per category for a draft fare version (FR-040; DDR-015).
- **Conceptual data:** Ordered stop list, category set (approved only), existing draft amounts, coverage gaps, rounding rule, currency.
- **Visual states:** Draft complete/incomplete (missing cells listed + highlighted with text, not colour alone); below-diagonal cells disabled (“reverse pairs not sold on this route version”); published read-only.
- **Interaction:** Cell entry accepts currency amounts (converted to minor units server-side/display-side per DDR-012); validation action surfaces coverage result; no partial publish.
- **Accessibility:** Grid with row/column headers; each cell labelled “Mawa to Vagga, Adult”; error summary linked to cells.
- **Reused:** ADM-10 only.

## CMP-16 — ConfirmDialog (generic destructive guard) and PrintPreviewDialog

- **Purpose:** Two small dialogs distinct from CMP-10: generic blast-radius confirmation without reason (e.g. publish trip) and ticket print preview (CTR-08).
- **Conceptual data:** Effect lines (counts, amounts, affected records as presented); artifact preview for print.
- **Visual states/Interaction:** Confirm dialogs: Cancel default-safe focus (focus Cancel for destructive actions, per `01` §9 guidance — initial focus on the safe choice, with the destructive choice clearly labelled); PrintPreview: artifact + Print + audited-reprint warning.
- **Accessibility:** As CMP-10. **Reused:** ADM-03/04/05/08 publishes, CTR-08.

## CMP-17 — EmptyState / ErrorState / SkeletonSet

- **Purpose:** Consistent non-data states (`09`): named empty states with next action; error states with retry; skeletons preserving layout geometry.
- **Conceptual data:** Title, explanation, primary recovery action label, (error) reference ID for support where the server provides one.
- **Interaction:** Retry buttons are safe/idempotent reads or re-submits as the host screen defines; passenger cannot retry money movement blindly (payment recovery routes per `09`).
- **Accessibility:** Heading-level titles; errors announce via live region on the host screen.
- **Reused:** Every screen.

## CMP-18 — Toast (transient, non-authoritative)

- **Purpose:** Minor confirmations only (e.g. “Draft saved”, “Link copied”). Never carries payment/confirmation/hold truth — those live on screens (CMP-04/07).
- **Accessibility:** Polite live region; auto-dismiss ≥ 5 s for action-bearing toasts; no toast-only critical information.
- **Reused:** ADM editors, counter preference confirmations.

### Component-to-screen index

CMP-01 all · CMP-02 PUB-01/CTR-04 · CMP-03 PUB-03/CTR-05/ADM-08/20 · CMP-04 PUB-04…06/CTR-05…07 · CMP-05 PUB-02/05/09/CTR-07 · CMP-06 PUB-05/06/CTR-07 · CMP-07 PUB-06/09/CTR-07/ADM-13/14 · CMP-08 PUB-07/CTR-08/ADM-13 · CMP-09 all · CMP-10 CTR-08/10/12/14, ADM-03/04/10/12/15/17, PUB-10 · CMP-11 ADM-02/09/12/14/15/16/19/20, CTR-14 · CMP-12 CTR-03/12, ADM-12 · CMP-13 CTR-11/14, ADM-12/15 · CMP-14 CTR-13, ADM-03/13/17 · CMP-15 ADM-10 · CMP-16 ADM-03/04/05/08, CTR-08 · CMP-17 all · CMP-18 ADM editors.
