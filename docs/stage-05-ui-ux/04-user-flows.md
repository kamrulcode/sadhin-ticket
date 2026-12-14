# 04 — User Flows

| Field | Value |
|---|---|
| Document | Stage 05 — User Flows |
| Status | Proposed |
| Notation | Mermaid `flowchart`. `((decision))` = decision point. Diamonds are decisions; rectangles are screens/actions; every failure branch ends in a named recovery, never a dead end. |

All flows enforce the corrected Stage 05 rules: segment-scoped sale, client selection ≠ server hold, payment ≠ confirmation, shared pooled inventory, fail-closed counter read-only mode. State words match `09` and Stage 04 §13 (booking, reservation, payment, ticket, refund, shift).

---

## F-01 — Passenger happy path: search to confirmed ticket

Screens: PUB-01 → PUB-02 → PUB-03 → PUB-04 → PUB-05 → PUB-06 → PUB-07. Refs: FR-013–FR-020, FR-024–FR-027; US-001–US-009; AC-01, AC-04, AC-11; DDR-002, DDR-006.

```mermaid
flowchart TD
    A1["PUB-01: choose origin, destination, date, passengers"] --> A2{{"Valid ordered pair on one route?"}}
    A2 -->|"No"| A3["Inline error: origin must be before destination. Search stays disabled"]
    A3 --> A1
    A2 -->|"Yes"| A4["PUB-02: trips serving this segment, segment fare + availability"]
    A4 --> A5["PUB-03: seat map FOR THIS SEGMENT"]
    A5 --> A6["Client-select seats - label: Selected by you"]
    A6 --> A7{{"Server hold: all seats free for interval?"}}
    A7 -->|"Conflict"| A8["Refresh map, mark conflicted seat, offer alternatives. Never auto-substitute. Stay on PUB-03"]
    A8 --> A6
    A7 -->|"Held"| A9["Show countdown. PUB-04 passenger details"]
    A9 --> A10["PUB-05: server quote breakdown and total"]
    A10 --> A11["Pay exact quote total on provider surface"]
    A11 --> A12["PUB-06: Payment received - confirming"]
    A12 --> A13{{"Guarded confirmation passes?"}}
    A13 -->|"Yes"| A14["PUB-07: confirmed ticket with PNR and QR"]
    A13 -->|"No"| A15["PUB-11: paid but unconfirmed - refund path. No ticket"]
```

Decision notes: the pair-validity decision (A2) is client-assisted but server-decided; the hold decision (A7) and confirmation decision (A13) are always server decisions rendered by the UI.

## F-02 — Seat conflict, hold expiry, and payment failure branches

Screens: PUB-03, PUB-05, PUB-06. Refs: FR-018–FR-020, FR-023; US-005; AC-06–AC-10; PRD §13.

```mermaid
flowchart TD
    B1["Seats selected on PUB-03"] --> B2{{"Hold result?"}}
    B2 -->|"Seat taken meanwhile"| B3["Conflict state: refreshed map. Keep other valid selections only if server kept them. User re-selects"]
    B3 --> B1
    B2 -->|"Held, countdown running"| B4{{"User pays in time?"}}
    B4 -->|"Payment page slow / abandoned"| B5{{"Hold expires while unpaid?"}}
    B5 -->|"Yes"| B6["HoldExpired: release seats, preserve typed details, reselect seats. No payment taken"]
    B6 --> B1
    B5 -->|"No, still held"| B7["PUB-05 retry payment within hold window if policy allows - O-04"]
    B7 --> B4
    B4 -->|"Payment fails"| B8["PaymentFailed state: explain, retry in hold or release and reselect"]
    B8 --> B4
    B4 -->|"Payment succeeds"| B9["PUB-06 confirming. Ticket actions stay hidden"]
```

Alternative path (extension): if O-04 later approves supervisor extension (US-031), the extension decision sits server-side between B5 and B6 with a reason/audit; the passenger UI only reflects a new countdown. Until approved, “extend hold” does not exist in PUB screens.

## F-03 — Payment succeeded, confirmation failed → refund

Screens: PUB-06 → PUB-11 → (staff) ADM-14/ADM-15. Refs: FR-020, FR-045–FR-047; AC-17; DDR-006, DDR-010. Decisions: O-04 (grace), O-06 (refund terms).

```mermaid
flowchart TD
    C1["Provider reports payment success"] --> C2["Booking: PaymentReceived, then ConfirmationPending"]
    C2 --> C3{{"Guards: ownership, unexpired hold, no overlap, trip sellable, amount match?"}}
    C3 -->|"All pass"| C4["Confirmed. Issue tickets. PUB-07 or CTR-08"]
    C3 -->|"Any guard fails"| C5["ConfirmationFailed. NO ticket issued anywhere"]
    C5 --> C6["Refund obligation created: RefundPending"]
    C6 --> C7["PUB-11 explains paid-but-unconfirmed to passenger"]
    C6 --> C8["ADM-14 reconciliation queue + ADM-15 refund track"]
    C8 --> C9{{"Refund succeeds with evidence?"}}
    C9 -->|"Yes"| C10["Refunded. PUB-11 and PUB-09 show Refunded"]
    C9 -->|"Fails / needs review"| C11["RefundFailed visible. Finance handles. Passenger sees needs-attention wording, never a silent zero"]
```

Key UI rule: at C2 the payment pill may already say “Paid”, but no screen may say “Confirmed”, show a QR, or enable Print until C3 passes.

## F-04 — Counter sale with shift (happy path + conflict)

Screens: CTR-01 → CTR-02 → CTR-04 → CTR-05 → CTR-06 → CTR-07 → CTR-08. Refs: FR-032–FR-035; US-015–US-021; AC-13.

```mermaid
flowchart TD
    D1["CTR-01 sign in: server binds agent to counter"] --> D2{{"Open shift exists?"}}
    D2 -->|"No"| D3["CTR-02 declare opening cash"]
    D3 --> D4["CTR-04 segment search: live shared availability"]
    D2 -->|"Yes"| D4
    D4 --> D5["CTR-05 select seats for exact segment"]
    D5 --> D6{{"Server hold all-or-nothing?"}}
    D6 -->|"Conflict"| D7["Refreshed map at counter. Customer re-selects with agent"]
    D7 --> D5
    D6 -->|"Held"| D8["CTR-06 passenger details"]
    D8 --> D9["CTR-07 record approved payment method and amount"]
    D9 --> D10{{"Guarded confirmation passes?"}}
    D10 -->|"Yes"| D11["CTR-08 issue and print ticket. Sale linked to agent, counter, shift"]
    D10 -->|"No"| D12["No ticket. Pre-linked cash exception CTR-11 and refund path"]
    D11 --> D13{{"More customers?"}}
    D13 -->|"Yes"| D4
    D13 -->|"No"| D14["CTR-12 close shift: derived expected cash, variance, reason"]
```

## F-05 — Counter connectivity loss (read-only) and recovery

Screens: CTR-13 host state across CTR-03/04/05/07/09/12. Refs: FR-037, FR-052; US-026; AC-14; ADR-016; D-06.

```mermaid
flowchart TD
    E1["Agent working with open shift"] --> E2{{"Inventory reachable per server context?"}}
    E2 -->|"Yes"| E3["Mutations enabled: hold, record payment, issue, cancel-request"]
    E3 --> E1
    E2 -->|"No"| E4["CTR-13 read-only banner. Mutation controls removed"]
    E4 --> E5["Allowed: lookup confirmed bookings, view/print confirmed tickets, view shift status"]
    E4 --> E6["Blocked with explanation: new holds, payments, issues, cancels, exception writes"]
    E5 --> E7{{"Cash already collected but confirmation impossible?"}}
    E7 -->|"Yes"| E8["No ticket. O-14 procedure slot: exception and remediation handled per approved procedure. Never sell-now-sync-later"]
    E7 -->|"No"| E9["Wait and retry connection check"]
    E8 --> E9
    E9 --> E2
```

Recovery note: when E2 returns Yes, cached availability is treated as stale (ADR-018) — the agent must re-check the segment before selling. Confirmed tickets issued before the outage remain valid throughout.

## F-06 — Ticket retrieval when notifications fail

Screens: PUB-08 → PUB-09/PUB-07; staff fallbacks CTR-09/ADM-13. Refs: FR-028, FR-030, FR-031; US-011, US-012, US-056; AC-25. Decisions: O-17.

```mermaid
flowchart TD
    F1["Booking confirmed on server"] --> F2{{"Notification delivered?"}}
    F2 -->|"Yes"| F3["Passenger opens ticket from message or PUB-07"]
    F2 -->|"No or failed"| F4["On-screen ticket already shown at confirmation remains the proof"]
    F4 --> F5["PUB-08: enter PNR plus approved verification"]
    F5 --> F6{{"Verified?"}}
    F6 -->|"Yes"| F7["PUB-09 booking detail, then PUB-07 ticket. Print or save"]
    F6 -->|"No"| F8["Generic unverified message. No hint whether PNR exists. Retry or support"]
    F8 --> F5
    F2 -->|"Yes"| F9{{"Passenger lost the message?"}}
    F9 -->|"Yes"| F5
```

## F-07 — Cancellation and refund (passenger request → approval → outcome)

Screens: PUB-10 (request) → CTR-14/ADM-15 (decide) → PUB-11/PUB-09 (outcome). Refs: FR-022, FR-029, FR-046; US-010, US-023, US-041, US-045; AC-18. Decision: O-06 is blocking for amounts/eligibility.

```mermaid
flowchart TD
    G1["Passenger opens PUB-10 for own confirmed booking"] --> G2{{"Server policy result: cancellable?"}}
    G2 -->|"No"| G3["Not-eligible state with server reason. No amounts invented"]
    G2 -->|"Yes"| G4["Choose affected passengers if partial allowed, reason code, review server-stated fee/refund"]
    G4 --> G5["Submit request - idempotent"]
    G5 --> G6["Booking Cancelled or RefundPending per outcome. Only cancelled interval released"]
    G6 --> G7["Approver decides in CTR-14 or ADM-15 within limits"]
    G7 --> G8{{"Refund executed with evidence?"}}
    G8 -->|"Succeeded"| G9["PUB-09 shows Refunded amount and method as recorded"]
    G8 -->|"Rejected"| G10["Decision visible with reason. Booking state explained"]
    G8 -->|"Failed"| G11["RefundFailed. Finance track. Passenger sees needs-attention state"]
```

## F-08 — Admin: publish a trip (and fare) safely

Screens: ADM-03 (trip), ADM-09/ADM-10 (fare), ADM-04 (operate). Refs: FR-008–FR-010, FR-040–FR-043; US-035, US-048; AC-20, AC-22; DDR-004, DDR-014, DDR-015.

```mermaid
flowchart TD
    H1["Ops drafts trip: pinned route version, stop times, bus, layout version"] --> H2{{"Dependencies published and complete?"}}
    H2 -->|"No"| H3["Publish blocked with named missing dependency"]
    H3 --> H1
    H2 -->|"Yes"| H4["Publish dialog: blast radius - seat count to seed, fare coverage"]
    H4 --> H5["Server seeds one inventory document per sellable seat"]
    H5 --> H6{{"Seed count matches layout?"}}
    H6 -->|"No"| H7["Sales stay closed. Integrity alert. Retry seeding or investigate - never sell anyway"]
    H7 --> H5
    H6 -->|"Yes"| H8["Trip published, sales open. ADM-02 and ADM-04 show it"]
    H8 --> H9{{"Change needed after sales?"}}
    H9 -->|"Yes"| H10["Blocked in-place. O-20 workflow: cancel/remediate or approved migration. Reasons shown"]
    H9 -->|"No"| H11["Operate status in ADM-04. Manifests read-only"]
```

Fare branch (ADM-10): draft entries → coverage check (every ordered pair × category) → second-person approval per O-19 → publish with effective window → overlap with an already-published version is rejected and shown. A published version is never edited in place.

## F-09 — Supervisor approval of a cash exception / refund

Screens: CTR-11 (record) → CTR-14/ADM-12 (decide) → ADM-15 (payout track). Refs: FR-038, FR-046, FR-050; US-024, US-029, US-030; AC-15, AC-17.

```mermaid
flowchart TD
    I1["Agent records exception from sale or lookup"] --> I2["Queue: requester, amount, reason, counter, shift"]
    I2 --> I3{{"Viewer is the requester?"}}
    I3 -->|"Yes"| I4["Approval buttons hidden. Separation of duties"]
    I3 -->|"No"| I5{{"Within approver limit and scope?"}}
    I5 -->|"No"| I6["Out-of-limit notice: route to finance or admin. No partial approval control"]
    I5 -->|"Yes"| I7["Reason dialog: approve or reject"]
    I7 --> I8["Decision audited with actor and reason"]
    I8 --> I9{{"Money movement needed?"}}
    I9 -->|"Refund"| I10["ADM-15 executes and records evidence"]
    I9 -->|"Correction only"| I11["New correction record linked to original. Original never edited"]
    I9 -->|"None"| I12["Closed as recorded decision"]
```

## F-10 — Reprint after printer failure (and void boundary)

Screens: CTR-08/CTR-09 (counter), PUB-09 (passenger view), CTR-14 (void approval). Refs: FR-035, FR-050; US-022; AC-16. Decisions: O-10, O-18.

```mermaid
flowchart TD
    J1["Ticket confirmed and issued"] --> J2{{"Printing succeeds?"}}
    J2 -->|"Yes"| J3["Done. Digital ticket remains valid either way"]
    J2 -->|"No - printer failure"| J4["CTR-08 reprint with reason, audited. Same ticket number"]
    J4 --> J5{{"Reprint allowed for this scope?"}}
    J5 -->|"Yes"| J6["Reprint artifact from server. Reprint count and history updated"]
    J5 -->|"No - out of scope"| J7["Route to supervisor or support lookup ADM-13"]
    J1 --> J8{{"Ticket must be voided?"}}
    J8 -->|"Yes"| J9["Void dialog: reason, authority, refund linkage. Supervisor or admin per matrix"]
    J9 --> J10["Voided state everywhere: PUB-07 shows voided, no QR as proof, refund track starts"]
```

## Flow coverage index

| Flow | Screens | Primary refs |
|---|---|---|
| F-01 Happy path | PUB-01…07 | FR-013–FR-021, FR-024–FR-027 |
| F-02 Conflict/expiry/payment failure | PUB-03/05/06 | FR-018–FR-020, FR-023; AC-06–AC-10 |
| F-03 Paid-not-confirmed → refund | PUB-06/11, ADM-14/15 | FR-045–FR-047 |
| F-04 Counter sale + shift | CTR-01…08, 12 | FR-032–FR-035 |
| F-05 Outage/read-only | CTR-13 + all CTR | FR-037; AC-14 |
| F-06 Retrieval/notification fallback | PUB-08/09, CTR-09, ADM-13 | FR-028, FR-031 |
| F-07 Cancel/refund lifecycle | PUB-10, CTR-14, ADM-15 | FR-022, FR-029, FR-046 |
| F-08 Publish trip/fare safely | ADM-03/09/10/04 | FR-008–FR-010, FR-040–FR-043 |
| F-09 Exception approval | CTR-11/14, ADM-12/15 | FR-038, FR-050 |
| F-10 Print/reprint/void | CTR-08/09/14, PUB-07/09 | FR-035, FR-050; AC-16 |
