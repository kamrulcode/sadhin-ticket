# 09 — Interaction and State Specifications

| Field | Value |
|---|---|
| Document | Stage 05 — Interaction and State Specifications |
| Status | Proposed |
| Rule | Every state below is **server-decided and UI-rendered**. No state is computed locally except ephemeral client selection (seats chosen but not held) and form-draft preservation. State words match Stage 04 §13 machines. |

## 1. Generic screen states

| State | Trigger | Visual | Interactive behaviour | Announce / focus |
|---|---|---|---|---|
| **Loading** | First load, search, refresh, list fetch | Skeleton preserving layout geometry (seat well, fare card, table rows); button spinners only inside the button | Actions for the loading region disabled; unrelated nav stays usable | Region `aria-busy`; on completion focus stays (no jump) unless it is a task transition |
| **Empty** | Query succeeded, zero rows/trips/seats for segment | Named empty state: what was searched (segment+date repeated), why zero is possible, one next action (change date / change segment / back) | No fake rows, no disabled-looking bookable cards | Heading focus only on screen change |
| **Error (recoverable)** | Network/server failure on a safe operation (search, lookup, refresh) | Error panel with plain reason + `[Try again]`; underlying valid data remains visible where safe and labelled with its time | Retry is the same safe read; form data preserved | `role="alert"` summary; focus to error heading on submit-failure |
| **Error (action failed)** | Hold/payment/confirm/save rejected | Host-screen error area + field messages (FR-053); state-specific recovery (conflict→refresh map; expired→reselect; denied→signposting) | See per-domain tables §3–§6; never auto-retry money/hold writes | Assertive announcement for hold/payment outcomes |
| **Success** | Server confirms the intent | Screen transition + persistent success content (ticket, saved draft notice, verified pill). Toast may supplement, never replace | Next actions of the new state only | Heading of new state focused on navigation; outcome announced |
| **Pending** | Payment processing, confirmation in flight, approval awaiting decision, refund pending | Spinner/clock + words (“Confirming…”, “Refund pending”); progress steps where multi-step (CMP-07) | Submit controls locked for that action; safe reads (Check status) available; Back allowed only where cancellation of the attempt is described safely | Polite updates throttled; terminal outcome announced |
| **Disabled** | Prerequisite missing (pair invalid, no shift, selection≠passenger count) | Visually muted + adjacent reason text (never muted alone) | Not activatable; reason text is readable/focusable context (`aria-describedby`) | — |
| **Expired** | Hold expiry, quote expiry, session expiry, stale availability | Hold/quote: recovery banner (§3/§4). Session: re-auth state preserving safe drafts. Stale map: “as of HH:MM” + Refresh | Expired ⇒ the privileged action disappears (Pay on expired quote, Hold on expired selection model) and its replacement (new quote / reselection / refresh) appears | Assertive once for hold expiry; polite for staleness |
| **Unavailable** | Inventory unreachable (counter), provider unavailable, trip not sellable, missing inventory doc | Fail-closed notice: what is paused, what still works, retry/help. Counter: CMP-14 read-only banner (CTR-13) | Mutations absent/disabled server-mirrored; confirmed-ticket paths remain (counter); passenger search may show unavailable trips as non-bookable | Alert semantics; persistent while active |
| **Read-only** | Outage mode; post-sale locked masters; verified shift; issued ticket/bid snapshot; audit/reports | Lock icon + words + reason; edit controls removed (not just disabled) where the record is immutable; disabled-with-reason where temporarily locked | Views, prints (confirmed tickets), exports per capability remain | Status announcement on entering |

## 2. Navigation and form interaction rules

| Interaction | Specification |
|---|---|
| Double-submit | Primary submit locks immediately with progress; server idempotency is the real guard (FR-023). Re-click, Enter-repeat, and retry-after-timeout all converge to one outcome shown on PUB-06/CTR-07. |
| Back behaviour | Back from details/review keeps the server hold until its expiry and says the countdown continues. Back from payment-pending is replaced by “Leave — your payment status can be checked with your PNR” (money is never abandoned silently). |
| Refresh semantics | Seat-map refresh (PUB-03/CTR-05), status check (PUB-06), dashboard/list refresh are safe reads. Refresh results replace state wholesale with a stale-time update; client selection survives only if the refreshed server states still allow it, and the UI narrates any dropped seat. |
| Focus on screen change | New screen heading receives focus (single `h1`); dialogs return focus to invoker (CMP-10). Error summaries receive focus on failed submit. |
| Unsaved-draft warning | Staff editors (ADM-03/05/08/10/17/18) warn before abandoning dirty forms, listing what is lost. Passenger details survive hold expiry (safe subset) but never survive as a claim on seats. |
| Optimistic anything | Prohibited for hold/confirm/payment/ticket/shift/fare-publish outcomes. Permitted only for ephemeral client selection styling and draft-form dirty flags. |

## 3. Seat inventory states (presentation)

Source semantics: Stage 04 §7.4/§7.15; DDR-001–DDR-007. Client selection is **not** a reservation state.

| Server reservation state | Passenger/counter label | SeatButton (CMP-03) | Counts as blocking? | UI notes |
|---|---|---|---|---|
| *(none for segment)* | Available for [segment] | Empty seat, selectable | No | Only state that can be client-selected |
| held, others’ (unexpired) | Unavailable for [segment] | Hatch/✕, disabled | Yes | Accessible name may add “held by another passenger” only if server exposes that fact safely — otherwise “Unavailable for this segment” (no leak of who holds it) |
| held, yours (unexpired) | Held by you | Solid + clock badge | Yes (yours) | Shown after hold succeeds; countdown in CMP-04, not per-seat |
| held, expired (not yet swept) | Available (guard-expired) | Empty seat | **No** | Server predicate ignores it (DDR-005); UI simply renders Available — sweeper status is invisible to users |
| expired | *(historical)* | — | No | Never rendered as a live seat state |
| confirmed (overlapping) | Sold for overlapping journey | ✕ fill | Yes | Label names the requested segment mismatch, not the other passenger’s journey (privacy) |
| released | *(historical)* | — | No | Renders as Available if no other active interval overlaps |
| layout non-sellable | Not for sale | Dashed ⊘ | n/a | Never selectable, counted in capacity explanations only |

**Adjacent-reuse explainer (required copy slot on PUB-03/CTR-05):** “Seats are sold per journey segment. A seat sold Mirpur-12 → Mawa is free again from Mawa. This map shows Mawa → Vagga only.” The concrete example uses the user’s selected segment boundaries (origin stop named).

**Client-only selection state:** Selected-by-you (check badge). It must be visually distinct from Held-by-you and verbally distinct (“Selected — not yet held. Tap Hold to ask the server.”). Clearing the selection, changing segment, or losing a conflict returns the seat to its server state.

**Conflict transition:** Hold request loses → map refreshed from server → conflicted seat(s) show Unavailable → banner: “Seat 12B was just taken for part of this journey. Pick another seat — we haven't substituted one for you.” Focus moves to the banner; other selections remain only if the server’s refreshed state + hold model kept them (multi-seat hold is all-or-nothing: on any conflict the whole hold attempt fails, so client selection of the full set is cleared back to server states, with the message saying so honestly).

**Missing-inventory transition:** If the server reports inventory unavailable for a published trip (DDR-004 gap), PUB-03/CTR-05 render Unavailable (§1) with Trip-integrity wording for staff (ADM-20 alert) and plain “booking unavailable for this trip” for passengers. No seat is ever synthesized client-side.

## 4. Quote, hold, payment, confirmation, ticket state presentation

| Domain state (server) | Exact display label | Where | Allowed next UI actions |
|---|---|---|---|
| Quote Active | “Fare held until HH:MM” (if linked to hold) / quote expiry line | PUB-05, CTR-07 | Pay exact total; back |
| Quote Expired | "This fare quote expired" | PUB-05 | New quote (re-price as new quote, DDR-016); never pay stale total |
| HoldCreated (held) | “Seats held — mm:ss left” | PUB-04/05, CTR-05/06 | Continue flow; countdown expiry → (§3) |
| HoldExpired | “Hold expired — seats released” | PUB-03/04 recovery, CTR-05/06 | Reselect seats; typed details preserved where safe |
| PaymentPending | “Payment pending” | PUB-06, CTR-07 | Check status; leave safely with PNR |
| PaymentReceived | “Payment received — confirming…” (amber) | PUB-06 | Check status only. **No ticket/print** |
| ConfirmationPending | “Confirming your seats…” | PUB-06 | As above |
| Confirmed | “Confirmed” + ticket | PUB-07, CTR-08 | Print/save; view; cancel-request if policy allows |
| ConfirmationFailed | “Payment received, but seats could not be confirmed” | PUB-11 (CTR-07 failure panel) | Refund status; new search (separate attempt); support |
| PaymentFailed | “Payment failed” | PUB-05/06 | Retry within hold if policy allows (O-04); else reselect |
| Ticket Issued | Artifact (CMP-08) | PUB-07/CTR-08 | Print; reprint (counter, audited) |
| Ticket Voided | “Voided” artifact | PUB-07/09, CTR-09 | View refund status; no print-as-proof |

Duplicate/replayed outcomes (same idempotency result, duplicate callback) render identically to the first outcome — the UI never shows “processed twice”.

## 5. Counter-specific states

| State | Presentation |
|---|---|
| No open shift | CTR-03 unavailable; nav collapses to CTR-02 + CTR-13 info; sale screens show CMP-14 “Open a shift to sell” |
| Read-only outage (CTR-13) | Persistent banner; mutation nav removed; lookup/print/view remain; banner text states confirmed tickets remain valid; recovery returns mutations only after a fresh availability check (stale views discarded) |
| Shift Open → Closed → Verified | Pills + CMP-12; Closed allows verify/correction-via-exception; Verified is terminal read-only (reopen, if O-09 ever allows it, is an audited admin action — not designed as agent self-service) |
| Cash exception Pending → Approved/Rejected | CMP-13 states; requester view has no decision controls |
| Printer failure (post-confirmation) | Ticket stays Issued; CTR-08 reprint path (F-10); digital artifact unchanged |

## 6. Back-office record states (presentation only)

| Object | States rendered (no editing affordances beyond guards) |
|---|---|
| Trip | Draft → Scheduled → Boarding → Departed → Completed; Cancelled branch (remediation pill). SalesStatus Open/Suspended/Closed shown as its own pill because sales can pause without lifecycle change (Stage 04 §5.1). Post-sale locked fields show CMP-14 reason. |
| Route/Layout/FareVersion | Draft → (Pending approval, fares) → Published → Retired. Published = read-only with “new version to change” guidance. |
| Booking (staff detail) | Same words as §4 plus Cancelled/RefundPending/Refunded/Completed/NoShow where policy exposes them; internal-only states (ConfirmationPending ageing) surface as reconciliation flags in ADM-14, not as passenger words. |
| Payment | Initiated/Pending/Succeeded/Failed/Expired/Cancelled; Succeeded subdivides display to Partially refunded/Refunded only from refund totals (server-presented). |
| Refund | Requested → Approved → Pending → Succeeded/Failed; Requested → Rejected. Failed shows retry ownership (system/finance), never a passenger “retry refund” button. |
| Shift | Open → Closed → Verified (§5). |
| Quote (staff/audit views) | Active/Consumed/Expired/Void presented only in fare/audit contexts; passengers see only Active/Expired consequences. |

## 7. Timing display rules

- Hold/quote countdowns render from server instants in the business time zone; date-times show the zone abbreviation/offset where the design template includes it (O-11 owns the exact format).
- “As of HH:MM” stamps appear on: seat maps after refresh, reports (ADM-16), inventory monitoring (ADM-20), and any read-only stale availability in CTR-13.
- Expiry thresholds for warning colour (e.g. last 60 s) are display tuning (PD in `12`), never policy: text always shows actual remaining/expiry time.
