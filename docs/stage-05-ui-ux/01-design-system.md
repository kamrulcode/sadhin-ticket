# 01 — Design System

| Field | Value |
|---|---|
| Document | Stage 05 — Design System |
| Status | Proposed (visual values require brand approval; structure follows D-08 shadcn/ui direction) |
| Applies to | Passenger (`PUB-*`), Counter (`CTR-*`), Back office (`ADM-*`) |

This design system specifies **semantic tokens and shadcn/ui-consistent primitives** (Stage 03 §1.5: shadcn/ui with Tailwind CSS and Radix primitives). Colour values below are a proposed starting palette for approval — they are design values, not business rules. What is *not* proposed/optional is the semantic contract: meaning is never carried by colour alone, focus is always visible, and status words are fixed across all three areas.

## 1. Colour

### 1.1 Semantic tokens (use these, never raw hex in screens)

| Token | Role | Proposed value (light) | Proposed value (dark) | Notes |
|---|---|---|---|---|
| `background` | Page background | `#FFFFFF` | `#0B1220` | Counter screens may use light theme only at launch; dark tokens defined for parity, not promised |
| `surface` | Cards, panels, dialogs | `#F8FAFC` | `#111B2E` | Seat map wells and ticket artifacts sit on `surface` |
| `foreground` | Primary text | `#0F172A` | `#F1F5F9` | Body text ≥ 4.5:1 against `background`/`surface` |
| `muted-foreground` | Secondary text | `#475569` | `#94A3B8` | Never below 4.5:1 for essential text; captions/meta only |
| `primary` | Primary action, brand accent | `#0F766E` (teal-700) | `#2DD4BF` | “Hold seats”, “Confirm & pay”, “Publish trip”. Must pass 4.5:1 with white text |
| `primary-foreground` | Text on primary | `#FFFFFF` | `#042F2E` | |
| `border` | Hairlines, inputs, table rules | `#CBD5E1` | `#334155` | Focus ring replaces border emphasis on focus (see §9) |
| `ring` | Focus ring | `#0F766E` + 2 px offset | `#2DD4BF` + 2 px offset | Always visible; never removed |
| `destructive` | Danger text/actions (void, cancel trip) | `#B91C1C` | `#F87171` | Paired with icon + words; never the only signal |
| `warning` | Caution (hold expiring, variance) | `#B45309` bg tint `#FFFBEB` | `#FBBF24` | Text + icon; tint never carries meaning alone |
| `success` | Confirmed/paid states | `#15803D` | `#4ADE80` | Text label always present (“Confirmed”, “Paid”) |
| `info` | Neutral notice (read-only, pending) | `#1D4ED8` | `#60A5FA` | Read-only banner uses `info` surface + lock icon + words |

### 1.2 Seat-status colour pairing (colour is redundant, never primary)

| Seat state (server-provided) | Fill | Pattern/icon | Text label (screen-reader + visible legend) | Selectable? |
|---|---|---|---|---|
| Available for this segment | `surface` outline | empty seat | “Available” | Yes |
| Selected by you (not yet held) | `primary` tint | checkmark badge | “Selected by you” | Yes (toggle off) |
| Held by you (active hold) | `primary` solid | clock badge | “Held by you — mm:ss left” | No (already yours) |
| Held by another / sold for overlapping segment | muted fill | diagonal hatch or ✕ | “Unavailable for Mawa → Vagga” | No |
| Not sellable (layout/non-sellable seat) | lighter outline, dashed | ⊘ | “Not for sale” | No |

The hatch/✕ and the words are the accessible signal; fill colour is decoration. Legend is always visible above the map (see `05`/`06`).

### 1.3 Status pill colours (booking/payment/shift/refund)

| Pill text | Token | Always accompanied by |
|---|---|---|
| Confirmed / Paid / Verified / Refunded | `success` | ✓ icon + words |
| Payment received — confirming | `warning` | spinner/clock + words |
| Hold expiring (< 60 s, threshold is display-only) | `warning` | countdown text |
| Failed / Cancelled / Expired / No-show rendered state | `destructive` or muted (see `09`) | ✕ icon + words + next action |
| Read-only / Pending approval | `info` | lock/clock icon + words |
| Draft / Scheduled / Open shift | neutral `surface` | plain words |

## 2. Typography

| Role | Proposed stack / size | Usage rules |
|---|---|---|
| Display | System sans stack, 28–32 px / 1.15, semibold | Passenger hero search heading only; never on counter/back-office task screens |
| H1 | 24 px / 1.25 semibold | One per screen (e.g. “Select seats — Mawa → Vagga (Bhanga)”) |
| H2 | 18 px / 1.3 semibold | Card/section headings |
| Body | 16 px / 1.5 | Default; counter dense tables may use 14 px/1.4 for data cells only (never essential instructions) |
| Small/meta | 13–14 px | Timestamps, stop indexes, fare-line labels; still ≥ 4.5:1 |
| Mono | `ui-monospace` for PNR, ticket number, references | References are copyable; never truncated with ellipsis in ticket views |
| Numerals | Tabular figures (`font-variant-numeric: tabular-nums`) for fares, counts, countdowns | Prevents layout jitter in fare breakdowns and timers |

Language/numeral/currency rendering is externalized copy + formatting (O-11, A-11, FR-054). The design must tolerate Bangla (bn) and English (en) strings and BDT formatting without layout assumptions; no locale is hardcoded in wireframes. Dates on operational screens render in the configured business time zone (Stage 03 §3.7); the zone value itself is O-11.

## 3. Spacing and layout grid

| Token | Value | Use |
|---|---|---|
| `space-1` … `space-6` | 4, 8, 12, 16, 24, 32 px | Consistent gaps; no ad-hoc margins |
| Page shell (passenger) | max-width 1200 px, 16–24 px gutters | Search/results/ticket flows |
| Page shell (counter/admin) | fluid to 1440 px, 16 px gutters | Dense task screens; tables scroll within their card, page does not horizontal-scroll at ≥ 1024 px |
| Card padding | 16 px (mobile) / 24 px (desktop) | Fare summary, shift summary, ticket artifact |
| Sticky action bar | bottom on mobile, inline/right-rail on desktop | Hold/pay/confirm actions stay reachable with the fare summary visible |

Breakpoints (proposed): mobile `< 768 px`, tablet `768–1023 px`, desktop `≥ 1024 px`. See `10` for per-screen behaviour. Touch targets ≥ 44×44 px on coarse pointers (seat buttons included), even where the visual seat glyph is smaller.

## 4. Layout patterns by area

| Pattern | Passenger | Counter | Back office |
|---|---|---|---|
| Header | Brand + minimal nav (Search, Retrieve ticket, Sign in if shown) | **Persistent context bar**: counter name/code, agent, shift state + opened time, connectivity/read-only indicator | Sidebar nav (capability-filtered) + top context (role, company) |
| Primary task area | Single column funnel: Search → Results → Seats → Details → Review/Pay → Ticket | Two-pane on desktop (segment + seat map, then passenger/payment/fare); single column stacked on mobile with sticky summary | List → detail master/detail; forms in cards with sticky save bar |
| Summary rail | Fare + hold timer + selected seats sticky on desktop; sticky bottom bar on mobile | Fare/payment/shift totals sticky; never hidden behind the seat map | Approval context (requester, amount, limit, reason) pinned above the decision buttons |
| Ticket artifact | Full-width card; print stylesheet shows ticket only | Same artifact in a print preview dialog before browser/PDF print | Manifest/read views; no editing of issued artifacts |

## 5. Components (shadcn/ui primitives, renamed only where the domain needs a word)

Every component below maps to a shadcn/ui + Radix primitive family. Stage 05 names the *behaviour*; implementation chooses the primitive. Detailed specs: `08`.

| Component | Primitive base | Domain rule |
|---|---|---|
| Button (primary/secondary/destructive/ghost) | Button | One primary per view region; destructive actions (void, cancel trip) always open a reason dialog first |
| Input, Textarea, Select, Combobox | Input/Textarea/Select/Command | Server validation is authoritative; client hints only (§7) |
| StopPicker (origin/destination) | Combobox + Select | Ordered-pair validation; swap button; return-direction handled as its own route, never auto-reversed silently (O-02) |
| SeatMap + SeatButton | Toggle-group style buttons in a grid | Server-provided per-seat states; keyboard roster navigation (§9.3) |
| Card | Card | Fare summary, trip result, ticket, shift summary |
| Table / DataTable | Table | Sortable headers are buttons; row actions are labelled buttons, never icon-only without text alternative |
| Dialog | Dialog (Radix) | Reason/confirm dialogs: focus trapped, return focus to invoker, Esc only when safe (never during payment submission) |
| Alert / Banner | Alert | Hold-expiry warning, read-only outage banner, paid-but-unconfirmed notice — each with icon + words + action |
| Badge / StatusPill | Badge | Fixed vocabulary in `09`; no free-text statuses invented per screen |
| Tabs | Tabs | Booking detail (Overview/Passengers/Payment/History), trip detail — keyboard arrow navigation |
| Sheet/Drawer | Sheet | Mobile fare summary, counter exception quick-record |
| Toast | Sonner-style transient notice | Non-critical confirmations only (“Hold extended” when O-04 allows); never the sole carrier of payment/confirmation truth |
| Skeleton | Skeleton | Loading placeholders preserve layout dimensions (seat map, results) |
| Progress/Spinner | Progress | Payment pending / confirming states only; always paired with text (no spinner-only screens) |

## 6. Buttons

| Rule | Detail |
|---|---|
| One primary action per decision point | e.g. “Hold selected seats”, then later “Continue to payment”, then “Pay [amount]”. Secondary actions (Back, Change segment, Refresh availability) are visually subordinate. |
| Verb + object + consequence | “Hold 2 seats — Mawa → Vagga”, “Pay BDT 1,700.00”, “Cancel trip and start refunds”. Amounts come from the quote snapshot, never typed. |
| Destructive ≠ red-and-done | Void/cancel-trip/refund-approve open a confirmation dialog stating effect, requiring a reason code (and note when the code requires it), and naming the actor’s authority limit where applicable (FR-050). |
| Disabled means explained | Disabled buttons carry a visible reason adjacent (e.g. “Select a destination after Mawa”) or `aria-describedby` text; disabled is never the only feedback. |
| Pending state locks the action, not the page | On submit, the button shows progress and prevents double-submit (idempotency is server-enforced too — FR-023), while Back/Help remain available where safe. |
| No optimistic success | “Confirmed”/ticket/print buttons enable only on server-confirmed state (Stage 03 §3.3; FR-020). |

## 7. Forms

| Rule | Detail |
|---|---|
| Labels always visible | No placeholder-as-label. Required fields marked with text (“Required”), not colour alone. |
| Segment fields validate as a pair | Origin must precede destination on the same route; invalid pairs show an inline error and block search — with the PRD §13 wording pattern (“origin occurs after destination on this route; choose a return-direction trip if one exists” only when O-02 return exists) |
| Passenger capture | Contact (name/mobile per O-07 minimum) always; per-passenger name/category/seat assignment per O-16/O-24/O-07. Seat assignment is read-only here (chosen on the map), never free text. |
| Money is never a form field | Fare breakdown is display-only (FR-042). Discount/fee lines appear only if O-24 approves them; otherwise the breakdown is base fare lines + total. |
| Reason codes are selects, not essays | Sensitive actions pick a controlled `reason_codes` value; a note field appears only when that code requires it (Stage 04 §10.2). Free-text-only reasons are not accepted for sensitive actions. |
| Errors: summary + field | Submit errors show a summary region (focus moves to it) and inline messages linked via `aria-describedby`; server messages are shown verbatim-safe (escaped), per FR-053. |
| Draft safety | Passenger re-entry after hold expiry preserves typed details where the session allows, and says so; confirmed data is never silently re-editable. |

## 8. Tables and lists

| Pattern | Rule |
|---|---|
| Trip results / admin lists | Segment context repeated in every row (origin → destination, date, departure in business zone, segment fare, segment availability summary). Never a route-only row that hides which segment was priced. |
| Manifest | Grouped/sorted by seat, showing passenger, segment, ticket number, status. Read-only. Boarding validation columns appear only if O-12 is approved — not designed now. |
| Audit log | Append-only presentation: time (business zone), actor, action, entity, outcome, reason. No edit/delete affordance anywhere. |
| Empty tables | Named empty state + next action (e.g. “No trips serve Mawa → Vagga on 15 Dec. Try another date.”), per PRD §13. |
| Pagination | Cursor-style “Load more”/numbered pages are a later implementation choice; the *design* requirement is bounded lists with total counts where available (Stage 04 §10/§3.11 pattern) — no unbounded scroll of financial history. |

## 9. Dialogs

| Dialog | Trigger | Must contain | Focus rule |
|---|---|---|---|
| Hold-conflict | Server rejects a hold (seat taken) | Which seat(s) conflicted, refreshed-map action, “your other selections kept/removed” truth | Focus to dialog heading; on close, focus returns to the conflicted seat button |
| Reason confirmation (void/cancel/refund/trip-cancel/fare-publish) | Any sensitive/destructive action | Effect + blast radius (e.g. bookings affected, amount), reason-code select (+note if required), authority-limit hint, Cancel / Confirm | Trap focus; initial focus on reason select; confirm disabled until valid |
| Print preview | Counter/passenger ticket print | Server-rendered ticket artifact, reprint warning (“Reprints are audited”), Print button | Return focus to invoker; Esc closes without printing |
| Session/context warning | Counter without active shift, or session expired | What is missing (open a shift / sign in again), where to go; confirmed bookings are never described as lost | Focus to heading; no auto-navigation that loses typed passenger data silently |

## 10. Status indicators (fixed vocabulary)

Status words are defined once in `09` and reused identically on passenger, counter, and back-office screens. Screens must not invent synonyms (“done”, “ok”, “successfully completed” for a booking).

Core words: `Searching`, `HoldCreated` surface label “Seats held”, `PaymentPending` “Payment pending”, `PaymentReceived` “Payment received”, `ConfirmationPending` “Confirming…”, `Confirmed`, `ConfirmationFailed`, `HoldExpired`, `PaymentFailed`, `Cancelled`, `RefundPending`, `Refunded`, `Completed`, `NoShow` (display only where policy/O-06 exposes it). Seat words: Available / Selected by you / Held by you / Unavailable for this segment / Not for sale. Shift words: Open / Closed / Verified. Quote words: Active quote / Expired quote.

## 11. Accessibility baseline (summary; detail in `10`)

- WCAG-oriented baseline adopted from source documents without claiming a conformance level: keyboard operability, visible focus (`ring` token, 2 px + offset), semantic labels, error announcements (`aria-live` for hold timer expiry, payment/confirmation outcomes, conflict refresh), and no colour-only status (NFR-10, FR-054; Stage 03 §3.4/§3.7). Formal target remains open (O-11/O-15 family) — see `12` UIX-08.
- Motion: countdowns and spinners honour `prefers-reduced-motion` (no pulsing; static text remains).
- Touch: ≥ 44 px targets; seat buttons keep a text label (`12A — Available`) inside the accessible name.

### 11.1 Proposed, not approved

The teal palette, type sizes, breakpoints, and 44 px target above are **proposed design values (PD)** in `12`. Approving Stage 05 adopts them as the build baseline; changing brand colour/type later is a token change, not a layout redesign.
