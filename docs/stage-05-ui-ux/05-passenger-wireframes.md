# 05 — Passenger Wireframes (Low-Fidelity)

| Field | Value |
|---|---|
| Document | Stage 05 — Passenger Wireframes |
| Status | Proposed low-fidelity layouts (structure + content priority, not visual design) |
| Legend | `[ ]` input/button · `( )` status pill · `---` separator · Illustrative stop names use the Stage 01 baseline route; display spelling is O-01. Money values are formatting examples only. |
| Segment example used throughout | **Mawa → Vagga (Bhanga)** = interval `[1, 4)` on route indexes 0 Mirpur-12, 1 Mawa, 2 Nowdoba, 3 Pachchar, 4 Vagga (Bhanga). Fare and availability are always for this segment, never the whole route. |

Desktop = `≥1024px`, Mobile = `<768px`. Tablet inherits the mobile stack with a two-column results grid (`10`).

---

## PUB-01 — Search trips

**Purpose:** capture origin, destination, date, passenger count; validate the ordered pair (FR-013/FR-014).

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ [Logo] BusTickets            Search | Retrieve ticket │        │ [Logo]  Retrieve ticket │
├───────────────────────────────────────────────────────┤        ├─────────────────────────┤
│ Book your journey                                     │        │ Book your journey       │
│ ┌──────────────┐ ⇄ ┌──────────────┐ ┌─────┐ ┌───┐  │        │ [From: Mawa        v]   │
│ │ From         │   │ To           │ │Date │ │Pax│  │        │ [To: Vagga (Bhanga) v]  │
│ │ Mawa       v │   │ Vagga (B)... │ │15Dec│ │ 2 │  │        │ (swap)                  │
│ └──────────────┘   └──────────────┘ └─────┘ └───┘  │        │ [Date: 15 Dec 2026  ]   │
│ [ Search trips ]  (helper: destination must come    │        │ [Passengers     - 2 +]  │
│  after origin on the same route)                    │        │ ⚠ Pair note area        │
│                                                     │        │ [ Search trips        ] │ ← sticky
│ Route preview: Mirpur-12 · Mawa · Nowdoba ·         │        └─────────────────────────┘
│ Pachchar · Vagga (Bhanga) — your segment highlighted │        Inline error state (mobile):
│                                                     │        "⚠ Origin must come before destination
└───────────────────────────────────────────────────────┘         on this route." + Search disabled
```

Invalid-pair state: destination list excludes stops at/before origin; if origin is changed after destination, destination clears with the message above — the pair is never silently reversed. Return trips appear only as separate return-route results when O-02 configures them.

## PUB-02 — Trip search results

**Purpose:** trips serving *this segment* with segment fare + segment availability (FR-015).

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ ← Change search   Mawa → Vagga (Bhanga) · 15 Dec · 2 pax│      │ ← Mawa → Vagga · 15 Dec │
├───────────────────────────────────────────────────────┤        ├─────────────────────────┤
│ ┌─ 06:00  Mirpur-12 … Vagga (Bhanga) ───────────────┐ │        │ ┌─ 06:00 departure ───┐ │
│ │ Departs 06:00 (business TZ) · Trip 2026-12-15-…  │ │        │ │ Trip …-0600 · Bus A │ │
│ │ Segment fare Mawa→Vagga: BDT 850 per passenger   │ │        │ │ BDT 850 / passenger │ │
│ │ Seats free for Mawa→Vagga: 18 of 40    [Select]  │ │        │ │ 18 seats for segment│ │
│ └──────────────────────────────────────────────────┘ │        │ │ [ Select seats      ] │ │
│ ┌─ 09:30 …  Sold out for Mawa→Vagga  (not bookable)┐ │        │ └─────────────────────┘ │
│ └──────────────────────────────────────────────────┘ │        │ ┌─ 09:30 Sold out ────┐ │
│ Sort: (Departure)  Fare shown is for YOUR segment.   │        │ └─────────────────────┘ │
└───────────────────────────────────────────────────────┘        │ Empty: "No trips serve  │
                                                                   │ Mawa→Vagga on 15 Dec.  │
                                                                   │ Try another date."      │
                                                                   └─────────────────────────┘
```

Empty state (PRD §13): no cards, no seat-map entry point, alternative-date guidance only where the server supplies alternatives — the UI invents none.

## PUB-03 — Seat selection for the exact segment

**Purpose:** server-provided per-seat state for `[1,4)`; client selection; server hold (FR-016–FR-018).

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ Trip …-0600 · Mawa → Vagga (Bhanga) · 15 Dec 06:00    │        │ Mawa → Vagga · 06:00    │
│ Legend: [ ]Available [✓]Selected by you [◷]Held byyou│        │ Legend (icon+words)     │
│         [✕]Unavailable for this segment [⊘]Not sale  │        │ ┌─ seat well ─────────┐ │
│ Note: A seat sold Mirpur-12→Mawa can be free again    │        │ │ 11A 11B   12A 12B … │ │
│ from Mawa. Availability is for Mawa→Vagga only.       │        │ │ (≥44px buttons,      │ │
│ ┌─ seat well (layout from this trip) ──────────────┐ │        │ │  scroll inside card)  │ │
│ │ 11A✓ 11B.   12A✕ 12B.   13A. 13B⊘ …              │ │        │ └─────────────────────┘ │
│ │ 14A.  14B◷(other) 15A✕ …                         │ │        │ Selected: 12B, 13A (2)  │
│ └──────────────────────────────────────────────────┘ │        │ [ Hold selected seats ] │ ← sticky
│ Selected: 12B, 13A (2 of 2 passengers)  [Refresh]    │        │ [ Refresh availability] │
│ [ Hold selected seats ]  Selection is not a booking  │        └─────────────────────────┘
│ until the server confirms your hold.                 │        Conflict state: banner
└───────────────────────────────────────────────────────┘        "Seat 12B was just taken.
                                                                   Seat map refreshed — please
Seat glyph key: . Available · ✓ Selected by you ·          re-select. We did not pick
◷ Held (label says whose in the accessible name) ·         another seat for you."
✕ Unavailable for this segment · ⊘ Not for sale
```

Conflict state replaces the map in place (same screen, focus to banner), keeps still-valid selections only if the server kept them, and never substitutes. Inventory-unavailable state: map greyed with words “Seat availability unavailable — booking is paused”, Hold hidden (fail-closed presentation, server-enforced).

## PUB-04 — Passenger and contact details

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ ◷ Seats held — 08:42 remaining (server time)          │        │ ◷ Held · 08:42 left     │
│ Contact: [Name               ] [Mobile          ]    │        │ [Name                ]  │
│ Passenger 1 — Seat 12B [Name    ] (Category: if O-24) │        │ Passenger 1 · 12B       │
│ Passenger 2 — Seat 13A [Name    ]                     │        │ [Name                ]  │
│ Email/ID fields: ONLY if configured (O-07)            │        │ Passenger 2 · 13A …     │
│ [ Back to seats ]            [ Continue to review ]   │        │ [ Continue to review  ] │ ← sticky
└───────────────────────────────────────────────────────┘        └─────────────────────────┘
Expired state: banner "Your hold expired. Your typed details are kept — pick seats again to continue." [Choose seats]
```

## PUB-05 — Review and pay

```
DESKTOP (two-pane)                                           MOBILE (stacked + sticky bar)
┌──────────────────────────────┬────────────────────────┐    ┌─────────────────────────┐
│ Review                       │ Fare — Mawa→Vagga      │    │ Review · held 06:31     │
│ Trip …-0600 · 15 Dec 06:00   │ Base fare 2 × 850      │    │ Seats 12B, 13A          │
│ Mawa → Vagga (Bhanga)        │ Discount: — (O-24)     │    │ ┌─ Fare ──────────────┐ │
│ Passengers: … / Seats: …     │ Fee: — (O-24)          │    │ │ Base 2×850   1,700  │ │
│ ┌─ Payment ─────────────────┐│ Total payable  BDT 1,700│    │ │ Total      BDT 1,700│ │
│ │ (provider methods per O-05)││ Quote expires 09:41   │    │ └─────────────────────┘ │
│ │ [ Pay BDT 1,700 ]          ││ Amount is locked to   │    │ [ Pay BDT 1,700       ] │ ← sticky
│ │ Paying does not confirm    ││ this quote.           │    │ "Payment ≠ ticket yet"  │
│ │ until confirmation passes. ││                       │    └─────────────────────────┘
│ └───────────────────────────┘│                       │    Expired-quote state: banner + [Get new quote]
└──────────────────────────────┴────────────────────────┘
```

No editable amount field exists on this screen in any state. Provider method list is a configured slot (O-05/AQ-02) — presented as provider-hosted entry, never card inputs in MVP design (`08` PaymentPanel).

## PUB-06 — Payment status / confirming

```
┌───────────────────────────────────────────────────────┐
│ Payment status                                        │
│ ✓ Seats held ── ◷ Payment received ── ◷ Confirming…   │
│   ── ○ Ticket                                         │
│ "Payment received for BDT 1,700. Your ticket is not   │
│  issued yet. Do not close — checking confirmation…"   │
│ PNR (reference only): 7KQ4M2      [ Check status ]    │
└───────────────────────────────────────────────────────┘
Failure variants on the same layout:
• Payment failed:   ✕ Payment failed — [Try again within your hold] [Release and choose seats]
• Confirming failed:→ auto-continue to PUB-11 (paid-but-unconfirmed). No ticket elements rendered.
```

## PUB-07 — Confirmed ticket

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ ✓ Confirmed — Ticket issued                           │        │ ✓ Confirmed             │
│ ┌─ TICKET ARTIFACT (server-rendered) ───────────────┐ │        │ ┌─ TICKET ────────────┐ │
│ │ Passenger … · Seat 12B · Mawa → Vagga (Bhanga)    │ │        │ │ Seat 12B · Mawa→Vagga│ │
│ │ 15 Dec 06:00 · PNR 7KQ4M2 · TKT-2026-…            │ │        │ │ PNR 7KQ4M2          │ │
│ │ Fare paid BDT 850 · [QR image]                    │ │        │ │ [QR image large]    │ │
│ └──────────────────────────────────────────────────┘ │        │ │ [ Print / Save PDF ]│ │
│ [ Print / Save PDF ]  Retrieve later with your PNR   │        │ └─────────────────────┘ │
│ Second ticket (Passenger 2, Seat 13A) below ──────── │        │ Ticket 2 of 2 below   │
└───────────────────────────────────────────────────────┘        └─────────────────────────┘
Voided variant: artifact stamped VOIDED (words + strike), QR replaced by "Voided — see refund status", no print-as-proof action.
```

## PUB-08 — Retrieve ticket

```
┌───────────────────────────────┐   Desktop centres the same card.
│ Retrieve your booking         │
│ [ PNR            ]            │
│ [ Verification (per O-07)  ]  │
│ [ Retrieve ]                  │
│ Permanent recovery path —     │
│ works even if SMS/email lost. │
└───────────────────────────────┘
Mobile = same single column. Unverified state: "We couldn't verify that booking. Check the PNR and try again." (no existence hint).
```

## PUB-09 — Booking detail

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ (Confirmed) PNR 7KQ4M2 · Mawa→Vagga · 15 Dec           │        │ (Confirmed) 7KQ4M2      │
│ Trip …-0600 · Seats 12B, 13A · Paid BDT 1,700          │        │ Mawa→Vagga · 12B, 13A   │
│ Tabs: Overview | Passengers | Payment | History       │        │ Fare ▾ 1,700 · Tickets  │
│ Overview: segment, times (business TZ), fare snapshot  │        │ [ View tickets ]        │
│ History: HoldCreated→…→Confirmed with times            │        │ [ Cancel request ]*     │
└───────────────────────────────────────────────────────┘        └─────────────────────────┘
*Cancel appears only when the server policy result allows a request (O-06); otherwise the tab shows the not-available state.
```

## PUB-10 — Cancellation / refund request

```
┌───────────────────────────────────────────────────────┐
│ Cancel booking 7KQ4M2                                 │
│ Segment Mawa→Vagga · Seats 12B, 13A · Paid 1,700      │
│ Policy result (server): [Eligible until …, refund …]  │ ← server text only; absent until O-06
│ Cancel: (o) Whole booking  ( ) Selected passengers    │ ← partial only if policy allows
│ Reason: [ select reason code        v ]  Note: [   ] │ ← note only if code requires it
│ [ Keep booking ]              [ Request cancellation] │
│ After submit: RefundPending — track in Booking detail│
└───────────────────────────────────────────────────────┘
Not-eligible state replaces the form: "This booking can't be cancelled online: [server reason]."
```

## PUB-11 — Paid-but-unconfirmed / refund status

```
┌───────────────────────────────────────────────────────┐
│ ⚠ Payment received — not confirmed                    │
│ "We received BDT 1,700 (ref ****1234) but could not    │
│  confirm your seats, so no ticket was issued."        │
│ Refund: (RefundPending) next step: [server wording]   │
│ Booking ref 7KQ4M2 · [ Refresh status ]               │
│ [ Search for another trip ]  (separate from this      │
│  failed attempt — seats were NOT taken for you)       │
└───────────────────────────────────────────────────────┘
Duplicate-payment variant headline: "Duplicate payment detected — your ticket is unaffected; the extra payment is being refunded."
```

## PUB-12 — Sign-in / account (only if O-07 approves accounts)

```
┌───────────────────────────────┐
│ Sign in                       │
│ [ Email/phone ] [ Password ]  │
│ [ Sign in ]                   │
│ No account? [ Continue as guest ]  ← always present;
│ guest search/hold/pay/retrieve   unchanged by this screen
└───────────────────────────────┘
```

### Passenger wireframe coverage

PUB-01…PUB-12 all have desktop + mobile layouts above (PUB-06/08/11/12 are single-column on both, shown once with the adaptation noted). Print stylesheet (PUB-07) isolates ticket artifacts.
