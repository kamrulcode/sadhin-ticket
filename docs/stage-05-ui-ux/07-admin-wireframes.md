# 07 — Admin (Back-Office) Wireframes (Low-Fidelity)

| Field | Value |
|---|---|
| Document | Stage 05 — Admin Wireframes |
| Status | Proposed low-fidelity layouts |
| Chrome | Left sidebar (capability-filtered, §02 matrix) + top bar (role, company, account). Audit/reason dialogs follow `01` §9. Desktop is the primary back-office form factor; mobile layouts are specified per screen as stacked cards — approvals and read views remain fully usable on mobile, bulk editors degrade to stacked forms (no task becomes impossible, only longer). |

---

## ADM-01 — Dashboard

```
DESKTOP                                                          MOBILE
┌──────────┬────────────────────────────────────────────┐      ┌─────────────────────────┐
│ Sidebar  │ Today: departures 14 · sales BDT …         │      │ Widgets stack 1-col:    │
│ (filtered│ ┌Departures┐┌Approvals┐┌Open shifts┐┌Alerts┐│      │ Departures · Approvals  │
│  by role)│ │ 14       ││ 3 pending││ MIR-01,MIR-02││ 1 ⚠ │ │ Open shifts · Alerts    │
│          │ └──────────┘└──────────┘└──────────────┘└─────┘│      │ Each card → owning scr. │
│          │ Paid-unconfirmed aged: 2 → ADM-14            │      └─────────────────────────┘
│          │ Integrity alerts: (none / list) → ADM-20     │
└──────────┴────────────────────────────────────────────┘
```
Roles see only widgets they can open (e.g. Support: lookup-oriented widgets, no refund queue widget).

## ADM-02 — Trips list

```
┌──────────┬────────────────────────────────────────────────┐
│ Filters: │ [Date][Route v][Status v][Sales v]  [+ New trip]│
│          │ TripCode | Route/Dir | Departs | Bus | Seats |Pills│
│          │ 2026-…-0600 MIR-VAG/F 06:00 DHA-…12A v2 40 (Sched)(Sales open) [Open]│
│          │ … 09:30 … (Boarding)(Sales closed)              │
│          │ Empty: "No trips match these filters."          │
└──────────┴────────────────────────────────────────────────┘
Mobile: filter chips collapse; each trip is a card with same fields + [Open].
```

## ADM-03 — Create / edit / publish trip

```
┌────────────────────────────────────────────────────────────────┐
│ New trip                                                       │
│ Route+version [MIR-VAG v3 (published) v]  Direction (Forward)  │
│ Service date [2026-12-15] Departure [06:00 business TZ]        │
│ Stop times (from pinned route, ordered, editable times):       │
│  0 Mirpur-12 06:00 · 1 Mawa 06:55 · 2 Nowdoba 07:25 · …        │
│ Bus [DHAKA-METRO-BA-11-2345 v]  Layout [COACH-40-A v2 v]       │
│ Publish panel: Sellable seats 40 → inventory docs to seed: 40  │
│ Fare coverage: server check result [✓ Complete / ✗ missing …]  │
│ [ Save draft ]                                  [ Publish… ]   │
│ Post-sales lock state: fields read-only + "Locked by N         │
│ confirmed bookings — use disruption workflow (ADM-04)."        │
└────────────────────────────────────────────────────────────────┘
Publish dialog: "Create 40 seat inventories and open sales?" [Cancel][Publish]
Seeding-incomplete outcome: "Trip published but sales NOT open — inventory incomplete (38/40). Investigate." [Open ADM-20]
Mobile: stacked form; stop-times table scrolls in-card.
```

## ADM-04 — Trip detail / manifest / disruption

```
┌────────────────────────────────────────────────────────────────┐
│ Trip …-0600 (Scheduled)(Sales open)  [Boarding▸][Suspend sales]│
│ Pinned: route v3 · layout COACH-40-A v2 · bus DHA-…            │
│ Per-leg occupancy (server): Leg0 22/40 · Leg1 31/40 · Leg2…    │
│ Manifest (by seat): 12A · Passenger · Mawa→Vagga · TKT… (Issued)│
│                      12B · … Mirpur-12→Mawa · TKT… (Issued)     │
│ [Cancel trip…] ← dialog: affected N bookings, reason,          │
│   "Sales stop, holds release, refunds/rebook per policy (O-21)" │
│ Cancelled state: remediation pill (Pending/In progress/Done)   │
└────────────────────────────────────────────────────────────────┘
Mobile: manifest → passenger cards; status actions sticky.
```

## ADM-05 — Routes

```
┌────────────────────────────────────────────────────────────────┐
│ Routes: MIR-VAG Forward v3 (Published) [New version]           │
│ Sequence editor (draft v4):                                    │
│  [0] Mirpur-12        [↑][↓]                                   │
│  [1] Mawa             [↑][↓]                                   │
│  [+] Add stop [select v]   Duplicate-stop error inline         │
│ [Save draft]  [Publish version…]  Published view = read-only   │
└────────────────────────────────────────────────────────────────┘
Note under editor: "Publishing creates v4. Trips on v3 are unaffected."
Mobile: move buttons are the primary reorder (no drag-only).
```

## ADM-06 — Stops

```
┌────────────────────────────────────────────────────────────────┐
│ Stops table: Code | Canonical | Display | Aliases | Status    │
│ MIR | Mirpur-12 | Mirpur-12 | [Mirpur] | Active  [Edit]       │
│ VAG | Vagga (Bhanga) site… display per O-01 | [Vagga][Bhanga]  │
│ Edit: Display name [          ] Aliases [chip ×]  Code (locked)│
│ "Renames affect new trips only. Sold tickets keep their name." │
│ Retire blocked state: "Referenced by published route MIR-VAG."│
└────────────────────────────────────────────────────────────────┘
```

## ADM-07 — Buses

```
┌────────────────────────────────────────────────────────────────┐
│ Fleet: Registration | Code | Type | Capacity | Default layout |Status│
│ DHAKA-…-2345 | BUS-07 | AC coach | 40 | COACH-40-A v2 | Active │
│ Edit: status [Active v] capacity [40] (must match layout)      │
│ Retire blocked: "Has future published trips."                  │
└────────────────────────────────────────────────────────────────┘
```

## ADM-08 — Seat layouts

```
┌────────────────────────────────────────────────────────────────┐
│ COACH-40-A v2 (Published, read-only preview)                   │
│ ┌ seat grid preview (same glyphs as passenger map) ─────────┐ │
│ └───────────────────────────────────────────────────────────┘ │
│ Draft v3 editor: per-seat [Label][Type v][Sellable toggle]     │
│ Errors: duplicate label 12A · capacity mismatch                │
│ [Publish layout…]  "Published layouts never edit in place."    │
└────────────────────────────────────────────────────────────────┘
```

## ADM-09 — Fare versions

```
┌────────────────────────────────────────────────────────────────┐
│ Route [MIR-VAG v] Dir [Forward v]  [New fare version]          │
│ Ver | Method | Currency | Effective | Coverage | Status       │
│ v5  | Pair matrix | BDT | 2026-12-01→ | 10/10 pairs | Published│
│ v6  | Pair matrix | BDT | draft…      | 7/10 pairs  | Draft    │
└────────────────────────────────────────────────────────────────┘
Method/currency are displayed as configured (O-03/O-11) — never defaulted in copy.
Mobile: cards.
```

## ADM-10 — Fare editor / approval

```
┌────────────────────────────────────────────────────────────────┐
│ Edit v6 (Draft) · Category: Adult (only approved category, O-24)│
│ Matrix (origin rows × destination cols), [n/a] below diagonal: │
│        →Ndb  Pach  Vagga                                       │
│ Mawa    500   650   [850   ] ← segment fare (minor-unit input)  │
│ Coverage: missing pairs: Mawa→Nowdoba …  [Validate coverage]   │
│ Rounding: [nearest_1 v]  Effective from [service/booking date  │
│  applicability shown as server-resolved: Booking time (O-19)]  │
│ [Save draft]  [Submit for approval]                            │
│ Approver view adds: [Approve & publish…] (editor sees none)    │
└────────────────────────────────────────────────────────────────┘
Amounts are the sole user-typed money in fares — staff-only, integer minor units rendered as currency; validation rejects decimals per server message.
Mobile: matrix scrolls in-card; pending pairs listed as checklist above the grid.
```

## ADM-11 — Counters and assignments

```
┌────────────────────────────────────────────────────────────────┐
│ Counters: MIR-01 Mirpur-12 (Active) [Deactivate…]              │
│   └ blocked while open shift: "Shift #… is open."              │
│ Assignments: Agent Nusrat J. → MIR-01 · from … · (Active)      │
│              [Assign staff…] [End/Revoke… reason required]     │
│ Device policy: Session-only (configured fact per AQ-18 slot)  │
└────────────────────────────────────────────────────────────────┘
```

## ADM-12 — Shifts and cash exceptions

```
┌────────────────────────────────────────────────────────────────┐
│ Shifts: MIR-01 · Nusrat · Opened 08:00 · Variance — · (Open)   │
│         MIR-02 · … · Closed · Variance BDT 200 ⚠ [Verify…]     │
│ Exceptions queue: EX-… Duplicate payment · BDT 850 · Pending   │
│ Detail: original sale read-only · [Approve…][Reject…] dialogs  │
│ Verified shift: ✓ Verified — read-only (correction = new exc.) │
└────────────────────────────────────────────────────────────────┘
```

## ADM-13 — Booking support lookup

```
┌────────────────────────────────────────────────────────────────┐
│ Lookup [PNR/ticket/mobile] [Search]                            │
│ Booking 7KQ4M2 (Confirmed) — same facts as PUB-09 + internal:  │
│ Payment (Succeeded, masked) · Refund: none · Audit trail (3)   │
│ [Record complaint note] [Start assisted cancellation…]         │
│ Complaint = audited note surface (UIX-09); no ticket editing.  │
└────────────────────────────────────────────────────────────────┘
```

## ADM-14 — Payments and reconciliation

```
┌────────────────────────────────────────────────────────────────┐
│ Queues: Pending aged (4) · Paid-unconfirmed (2) · Duplicates (1)│
│ Table: Ref | Booking | Method/Provider | Amount | State | Age │
│ Detail: attempt history, provider refs, linked booking state   │
│ "Payment Succeeded ≠ Booking Confirmed" banner on detail.      │
│ Actions: open booking (ADM-13) · open refund (ADM-15) —        │
│ no inline amount/state editing.                                │
└────────────────────────────────────────────────────────────────┘
```

## ADM-15 — Refunds

```
┌──────────────────────────┬─────────────────────────────────────┐
│ Queue: RF-… · 850 · Req. │ Detail: booking, payment balance    │
│ RF-… · 1,700 · Pending   │ (server), reason/policy codes       │
│                          │ Requester ≠ approver enforced       │
│                          │ [Approve…] [Reject…] → evidence/    │
│                          │ provider outcome shown as recorded  │
└──────────────────────────┴─────────────────────────────────────┘
```

## ADM-16 — Reports

```
┌────────────────────────────────────────────────────────────────┐
│ Catalogue (approved set only renders; proposed until O-22):    │
│ Trip/segment occupancy · Sales · Refunds · Shifts · Exceptions │
│ [Report v] [From][To] [Route v] [Run]    As of: HH:MM (server) │
│ Results table + [Export…] (capability-gated, audited)          │
│ Occupancy view: per-leg bars + data table equivalent.          │
└────────────────────────────────────────────────────────────────┘
```

## ADM-17 — Users and roles

```
┌────────────────────────────────────────────────────────────────┐
│ Staff: EMP-0042 Nusrat J. · Roles [counter_agent ×] · Active   │
│ Edit roles: checkbox list from configured roles only.          │
│ Roles: counter_agent · caps 5 · scope Counter · Limits:        │
│   refundMax: — (no authority) · discountMax: BDT 0             │
│   explainer: "— means no authority. 0 means zero allowed."     │
│ [Retire role] blocked while assigned (server message).         │
└────────────────────────────────────────────────────────────────┘
Capability checkboxes come from the code catalogue; free-text capability entry does not exist.
```

## ADM-18 — Company settings and reason codes

```
┌────────────────────────────────────────────────────────────────┐
│ Company: Legal name […], Display […], Reg. (O-10 slot) […]     │
│ Currency BDT (locked once bookings exist) · TZ Asia/Dhaka*     │
│ (*displayed configured value; O-11)                            │
│ Policies: Hold durations [Unset — O-04] Refund terms [Unset —  │
│   O-06] Party max [Unset — O-16] … each with approval status   │
│ Reason codes: passenger_cancelled | Booking | note? No | Active│
│               [Retire…] (referenced codes cannot be deleted)   │
└────────────────────────────────────────────────────────────────┘
Unset policy rows render NO default number — dependent screens show their neutral states.
```

## ADM-19 — Audit log

```
┌────────────────────────────────────────────────────────────────┐
│ Filters: [Time range][Actor v][Action v][Outcome v] [Search]   │
│ Time | Actor | Action | Entity | Outcome | Reason             │
│ …    | Supervisor A | refund.approve | RF-… | (Allowed) | …    │
│ …    | Agent … | refund.approve | RF-… | (Denied) | self-approve│
│ Detail: bounded before/after. No edit/delete controls exist.   │
└────────────────────────────────────────────────────────────────┘
```

## ADM-20 — Inventory monitoring

```
┌────────────────────────────────────────────────────────────────┐
│ Trip [2026-12-15 MIR-VAG 06:00 v]  [Refresh]                   │
│ Per-leg occupancy: Mirpur→Mawa 22/40 ▓▓▓░ · Mawa→Nowdoba 31/40 │
│   Nowdoba→Pachchar 28/40 · Pachchar→Vagga 25/40                │
│ Segment counts for [Mawa→Vagga v]: Available 9 · Held 2 ·      │
│   Conflicting 29 · Not for sale 0 (server states)              │
│ Alerts: Paid-unconfirmed aged 2 → ADM-14 · Inventory gaps: none│
│ "Expired holds are not counted. Missing inventory = alert,     │
│  never a create-seat button."                                  │
└────────────────────────────────────────────────────────────────┘
```

### Admin wireframe coverage

ADM-01…ADM-20 each specified above. Mobile adaptations are stated per screen; tables become cards, master/detail stacks, editors become vertical forms — no admin task is desktop-only in intent, and no mobile layout invents new actions.
