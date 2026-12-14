# 06 — Counter Wireframes (Low-Fidelity)

| Field | Value |
|---|---|
| Document | Stage 05 — Counter Wireframes |
| Status | Proposed low-fidelity layouts |
| Counter context bar (every CTR screen) | `Counter MIR-01 · Agent Nusrat J. · Shift OPEN since 08:00 · [Inventory: Connected]` — server-derived, never editable (FR-052). In outage it becomes `🔒 READ-ONLY — inventory unavailable`. |
| Segment example | Mawa → Vagga (Bhanga) `[1,4)`; fare/availability for this segment only. |

Desktop = counter workstation `≥1024px` (primary). Mobile/tablet = `<1024px` fallback for supervisor review, not the selling norm — layouts still fully specified because supervisors review on tablets/phones.

---

## CTR-01 — Sign in and counter binding

```
DESKTOP (centred card over context-free header)              MOBILE
┌───────────────────────────────────┐                      ┌─────────────────────────┐
│ Counter sign-in                   │                      │ Counter sign-in         │
│ [ Staff ID / email ]              │                      │ [ Staff ID / email    ] │
│ [ Password                 ]      │                      │ [ Password            ]   │
│ [ Sign in ]                       │                      │ [ Sign in             ]   │
│ Bound counter (after sign-in):    │                      │ Bound counter: MIR-01 ✓ │
│ ┌─ Counter MIR-01 · Mirpur-12 ──┐ │                      │ (server-derived)        │
│ │ Agent: Nusrat J. · Role: Agent│ │                      └─────────────────────────┘
│ └───────────────────────────────┘ │
│ Missing binding: "No counter is   │
│ assigned to your account. Contact │
│ an administrator."  [ Sign out ]  │
└───────────────────────────────────┘
```

## CTR-02 — Open shift

```
┌───────────────────────────────────────────────────────┐
│ Open shift — Counter MIR-01 · Agent Nusrat J.         │
│ Opening cash (declare): [ BDT 5,000.00        ]       │
│ (Declaration only — expected cash later is derived    │
│  from recorded payments, never from this entry.)      │
│ [ Cancel ]                        [ Open shift ]      │
│ Already-open variant: banner "A shift is already open │
│ at MIR-01 (opened 08:00 by …)." [ Go to shift home ]  │
└───────────────────────────────────────────────────────┘
Mobile: same single column, Open-shift button sticky bottom.
State rule (DDR-018 proposed): second opener from another device sees the already-open banner, not a second form.
```

## CTR-03 — Shift home

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ Shift OPEN · since 08:00 · Opening BDT 5,000          │        │ Shift OPEN · 08:00      │
│ ┌ Sales today ┐ ┌ Refunds ┐ ┌ Exceptions ┐ ┌ Cash est┐│        │ Sales 12 · BDT 18,400   │
│ │ 12 · 18,400 │ │ 1       │ │ 2 pending  │ │ (derived)││        │ [ New sale ]            │
│ └─────────────┘ └─────────┘ └────────────┘ └─────────┘│        │ [ Lookup booking ]      │
│ [ New sale ] [ Lookup ] [ Record exception ]          │        │ [ Cash exception ]      │
│ [ Close shift ]        Inventory: Connected ✓         │        │ [ Close shift ]         │
└───────────────────────────────────────────────────────┘        └─────────────────────────┘
```
Totals are server-derived informational counters; the authoritative close is CTR-12.

## CTR-04 — Counter segment search

```
DESKTOP (search left / results right)                        MOBILE
┌──────────────────┬────────────────────────────────────┐    ┌─────────────────────────┐
│ From [Mawa    v] │ 06:00 Trip …-0600 · Bus DHA-…     │    │ [Mawa→Vagga · 15 Dec v] │
│ To   [Vagga.. v] │ BDT 850/pass. · 18 free for segment│    │ ┌ 06:00 · BDT 850 ─────┐ │
│ Date [15 Dec  ]  │ [ Sell for this segment ]         │    │ │ 18 free for segment  │ │
│ [ Search ]       │ 09:30 Trip …-0930 · BDT 850       │    │ │ [ Select trip        ]│ │
│ Pair errors      │ Sold out for Mawa→Vagga           │    │ └──────────────────────┘ │
│ inline under     │                                  │    └─────────────────────────┘
│ the picker       │                                  │
└──────────────────┴────────────────────────────────────┘
```
Read-only variant: results render with banner “Read-only — availability as of HH:MM, sales paused”; “Sell” actions absent.

## CTR-05 — Counter seat selection and hold

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ Mawa→Vagga · Trip …-0600 · Legend (words+icons)       │        │ Mawa→Vagga · 06:00      │
│ ┌─ seat well ───────────────────────────────────────┐ │        │ ┌─ seat well ─────────┐ │
│ │ 11A✓?no: use . ✓ ◷ ✕ ⊘ states (see PUB-03 key)   │ │        │ │ 11A. 11B✓ 12A✕ 12B. │ │
│ │ 11A. 11B✓ 12A✕ 12B. 13A. 13B⊘ 14A. 14B◷other     │ │        │ │ 13A. 13B⊘ …         │ │
│ └──────────────────────────────────────────────────┘ │        │ └─────────────────────┘ │
│ Selected: 11B, 12B — held for customer at counter    │        │ Selected 2 · Est. fare  │
│ Server quote on hold · [ Hold seats ] [ Refresh ]    │        │ (server) 1,700          │
│ After hold: ◷ Held — 04:12 left [ Continue ]         │        │ [ Hold seats ] sticky   │
└───────────────────────────────────────────────────────┘        └─────────────────────────┘
Conflict at counter: banner names the taken seat(s), map refreshed, customer-facing short script line provided:
"That seat was just sold for part of this journey — these nearby seats are free for Mawa→Vagga: …" (alternatives from refreshed server map only).
```

## CTR-06 — Passenger capture (counter)

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ ◷ Held — 04:12 left · Counter MIR-01 · Shift #…       │        │ ◷ Held 04:12 · MIR-01   │
│ Contact [Name        ] [Mobile        ]               │        │ [Name                ]  │
│ P1 Seat 11B [Name        ]  P2 Seat 12B [Name     ]   │        │ P1 · 11B [Name       ]  │
│ Category/extra fields only if configured (O-07/O-24)  │        │ P2 · 12B [Name       ]  │
│ [ Back ]                          [ Continue ]        │        │ [ Continue ] sticky     │
└───────────────────────────────────────────────────────┘        └─────────────────────────┘
```

## CTR-07 — Record payment and confirm

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ Payment — server quote: Base 2×850 · Total BDT 1,700  │        │ Total BDT 1,700 (quote) │
│ Method: (o) Cash ( ) Card ( ) Mobile fin. — per O-05  │        │ (o)Cash ( )Card ( )MFS  │
│ Tendered (local aid only): [ 2,000 ] Change: 300      │        │ Tendered aid [ 2,000 ]  │
│ ⚠ "Record payment" does not issue the ticket. If      │        │ [ Record payment ]      │
│ confirmation fails, no ticket prints — exception      │        │ ⚠ No ticket until      │
│ handling starts automatically."                       │        │ confirmation passes.    │
│ [ Record payment ]                                    │        └─────────────────────────┘
│ After record: ◷ Payment recorded — confirming…        │
│ Failure panel: ✕ Confirmation failed — [Record cash   │
│ exception] [Supervisor review]  (ticket area empty)   │
└───────────────────────────────────────────────────────┘
```
Tendered/change aid is explicitly local arithmetic: the stored payment amount/method is the quote amount + chosen method (FR-034); tendered cash is never presented as the fare.

## CTR-08 — Issue / print / reprint

```
┌───────────────────────────────────────────────────────┐
│ ✓ Confirmed — Sale linked to MIR-01 · Shift #…        │
│ ┌─ TICKET(S) preview (server artifact) ─────────────┐ │
│ │ P1 11B · P2 12B · Mawa→Vagga · PNR … · [QR]       │ │
│ └──────────────────────────────────────────────────┘ │
│ [ Print tickets ] [ Reprint… ] [ New sale ] [ Lookup ]│
│ Printer failed? "The ticket is still valid. Use       │
│ Reprint — it is audited and keeps the same number."   │
└───────────────────────────────────────────────────────┘
Reprint dialog: reason select (+note if required) → [Reprint] (increments audit trail; inventory untouched).
Mobile: preview stacks; Print opens browser print/PDF (A-08).
In read-only mode this screen remains reachable for already-confirmed tickets.
```

## CTR-09 — Booking lookup

```
┌───────────────────────────────────────────────────────┐
│ Lookup by: (o) PNR ( ) Ticket no. ( ) Mobile          │
│ [ 7KQ4M2            ] [ Search ]                      │
│ Result: (Confirmed) Mawa→Vagga · 11B, 12B · Paid      │
│ [ View / print ] [ Reprint ] [ Cancel request… ]      │
│     [ Record exception ]                              │
│ Not found: generic message. Outside my counter:       │
│ "This booking is outside Counter MIR-01 scope."       │
│ (supervisor/support routes shown only per capability) │
└───────────────────────────────────────────────────────┘
```

## CTR-10 — Counter cancellation / refund request

```
┌───────────────────────────────────────────────────────┐
│ Cancel sale 7KQ4M2 (this counter/shift)               │
│ Policy result (server): [ … ]  Reason: [ select  v ]  │
│ Affected: (o) Whole booking ( ) Selected passengers*  │
│ *partial only where policy allows.  [ Submit request] │
│ → "RefundPending — a supervisor/finance approves."    │
│ Agent approval buttons: none (by design).             │
└───────────────────────────────────────────────────────┘
```

## CTR-11 — Record cash exception

```
┌───────────────────────────────────────────────────────┐
│ Record exception — linked: Sale 7KQ4M2 · Shift #…     │
│ Type: (o) Cash variance ( ) Duplicate payment         │
│       ( ) Correction ( ) Reversal ( ) Unconfirmed sale│
│ Amount (declaration): [ BDT … ] Reason: [ select v ]  │
│ Note: [ required by some reason codes ]               │
│ [ Submit for approval ]  → Pending (CTR-14 queue)     │
│ "Submitting does not change the original payment."    │
└───────────────────────────────────────────────────────┘
```

## CTR-12 — Close shift and reconcile

```
DESKTOP                                                          MOBILE
┌───────────────────────────────────────────────────────┐        ┌─────────────────────────┐
│ Close shift — MIR-01 · opened 08:00                   │        │ Close shift · MIR-01    │
│ Sales 24 · BDT 31,200   Refunds 2 · BDT 1,700         │        │ Sales BDT 31,200        │
│ Expected cash (derived): BDT 5,000 float + net cash… │        │ Expected (derived) …    │
│ Declared closing cash: [ BDT           ]              │        │ Declared [            ]  │
│ Variance: BDT … (o) reason required → [ select v ]    │        │ Variance ⚠ reason [v]   │
│ Pending exceptions: 1 — [Review] (blocks/flags per    │        │ [ Close and submit ]    │
│ server result)                                        │        └─────────────────────────┘
│ [ Close and submit ]  → Closed · awaiting verification│
│ Verified state: ✓ Verified by … · immutable           │
└───────────────────────────────────────────────────────┘
```
Expected cash is always server-derived (FR-039); the declared figure is the agent’s count. Their difference is the variance — never edited into agreement.

## CTR-13 — Read-only outage mode

```
┌───────────────────────────────────────────────────────┐
│ 🔒 READ-ONLY — Inventory unavailable                  │
│ "Selling is paused. This protects against double      │
│  booking. Do not collect cash for new tickets."       │
│ Any availability shown is last-known as of HH:MM and  │
│ may be stale — do not promise seats from it.          │
│ Available now: [ Look up confirmed booking ]          │
│                [ View confirmed ticket / print ]      │
│                [ View my shift status ]               │
│ Procedure: [O-14 manual procedure reference — config] │
│ [ Retry connection ]                                  │
└───────────────────────────────────────────────────────┘
Applies as an overlay/banner state across CTR-03…12: mutation buttons removed; lookup/print (CTR-09/08-confirmed) stay.
Confirmed tickets remain valid — banner says so explicitly.
```

## CTR-14 — Supervisor approvals

```
DESKTOP                                                          MOBILE
┌──────────────────────┬────────────────────────────────┐     ┌─────────────────────────┐
│ Queue (MIR counters) │ Exception EX-… · BDT 850       │     │ Queue (2)               │
│ EX-… cash variance   │ Requester: agent … · Reason: … │     │ EX-… · 850 [Review]     │
│ RF-… refund request  │ Original sale: … (read-only)   │     │ RF-… · 1,700 [Review]   │
│ Shift #… variance ⚠  │ Your limit: BDT … (server)     │     │ Detail stacks below;    │
│                      │ [ Approve… ] [ Reject… ]       │     │ Approve sticky          │
│ Own requests:        │ Self-request: buttons hidden   │     └─────────────────────────┘
│ "You requested this" │ Over limit: "Exceeds your      │
│ (no self-approve)    │ limit — routed to Finance"     │
└──────────────────────┴────────────────────────────────┘
Hold-extension panel appears HERE only if O-04 approves it (US-031): reason-coded, audited; otherwise absent.
```

### Counter wireframe coverage

CTR-01…CTR-14 each specified above with desktop layout and mobile adaptation (single-column screens note the mobile form). CTR-13 is also a cross-screen state (see `09` §5).
