# 02 — Information Architecture

| Field | Value |
|---|---|
| Document | Stage 05 — Information Architecture |
| Status | Proposed |
| Basis | ADR-002 three route groups (Stage 03 §3.1); PRD §3 role model/permission matrix; FR-051/FR-052 scoping |

Route-group names `(public)`, `(counter)`, `(admin)` are Stage 03 implementation groups. This document describes **user-visible navigation** — labels, hierarchy, and role visibility — without defining routes/URLs as an API contract. Screen IDs (`PUB-*`, `CTR-*`, `ADM-*`) are the stable references used everywhere else in Stage 05.

## 1. Passenger navigation (public area)

Audience: passenger, including guest (guest-vs-account is O-07 — navigation must not require an account to search, hold, or pay; an optional sign-in entry point is shown neutrally, see `12` UIX-05).

```
Passenger
├── Search trips                      PUB-01
│   └── Trip results (segment-scoped) PUB-02
│       └── Select seats              PUB-03
│           └── Passenger details     PUB-04
│               └── Review & pay      PUB-05 ── Payment status PUB-06
│                   └── Ticket        PUB-07
├── Retrieve ticket (PNR + verification) PUB-08
│   └── Booking detail                PUB-09
│       ├── Cancel / refund request   PUB-10   (only when policy exposes it — O-06)
│       └── Paid-but-unconfirmed help PUB-11   (refund-pending visibility)
└── Sign in / account (optional, O-07) PUB-12
```

Rules:

- The funnel (Search → Seats → Details → Review/Pay → Ticket) is linear with a visible step indicator; “Change segment” returns to `PUB-01`/`PUB-03` without pretending a hold still exists (a segment change releases the client selection; the server hold, if any, expires or is released by the existing rules — the UI must say “your hold no longer applies” when the quote/segment changes).
- Retrieval (`PUB-08`) is a top-level entry, not buried in an account menu, because notification delivery can fail (FR-031; O-17) and the on-screen/retrieval path is the guaranteed fallback (Stage 03 §15.5).
- No “My bookings” account area is asserted as mandatory. If O-07 approves accounts, `PUB-09` booking detail is reachable from an account list; if guest-only, `PUB-08` verification is the entry. The booking-detail screen is identical either way.
- Marketing/content pages, if any, are outside this IA (Stage 03 mentions indexable pages under `(public)`); Stage 05 designs no content pages.

## 2. Counter navigation (counter area, shift-first)

Audience: counter agent; counter supervisor additionally sees approvals. Entry requires a staff session **and** a server-derived counter assignment; a sale additionally requires an open shift (FR-032, FR-052; Stage 03 §3.5, ADR-016).

```
Counter (context bar always visible: counter · agent · shift · connectivity)
├── Sign in / counter binding         CTR-01
├── Shift                             CTR-02 open · CTR-03 home/dashboard · CTR-12 close & reconcile
├── New sale
│   ├── Segment search                CTR-04
│   ├── Seat selection & hold         CTR-05
│   ├── Passenger capture             CTR-06
│   └── Payment & confirmation        CTR-07 → Ticket issue/print CTR-08
├── Booking lookup                    CTR-09
│   ├── Reprint                       CTR-08 (dialog/screen state)
│   └── Cancel / refund request       CTR-10
├── Cash exception (record)           CTR-11
├── Read-only outage mode             CTR-13  (replaces mutation nav; lookup/print remain)
└── Supervisor (supervisor capability only)
    ├── Approvals queue               CTR-14  (refunds, voids, corrections, variance)
    └── Shift verification            in CTR-12 (verified state) / ADM-12 oversight
```

Rules:

- There is no counter “home” that bypasses the shift: without an open shift the nav collapses to `CTR-02` (open shift) plus `CTR-13` information; sale entries are absent/disabled with the reason named.
- In read-only mode (`CTR-13`), navigation keeps only lookup, confirmed-ticket view/print, shift status (view), and help. Hold/payment/issue/cancel entries disappear and, if deep-linked, render the read-only explanation — mirroring the server fail-closed rule (D-06, FR-037). Already-confirmed tickets remain valid and printable (Stage 05 corrected rule 18).
- Exception recording (`CTR-11`) is reachable from a sale and from lookup, but approval actions are never rendered for the agent role (separation of duties; FR-038, US-029).

## 3. Back-office navigation (admin area, capability-filtered)

Audience: operations manager, finance officer, customer support, administrator, and counter supervisor for oversight — each seeing only their capability set (FR-051; PRD §3.2; Stage 03 §6.5). Navigation is filtered per role; a missing item means “not your capability”, and direct access still receives a server denial screen state (see §5).

```
Back office
├── Dashboard                         ADM-01  (role-scoped widgets)
├── Operations
│   ├── Trips                         ADM-02 list → ADM-03 create/edit/publish → ADM-04 detail/status/manifest
│   ├── Trip cancellation/disruption  ADM-04 (state/dialog)          [O-21 policy-gated]
│   └── Inventory monitoring          ADM-20  (segment occupancy, integrity alerts)
├── Master data
│   ├── Routes & stops sequence       ADM-05
│   ├── Stops                         ADM-06
│   ├── Buses                         ADM-07
│   ├── Seat layouts                  ADM-08
│   └── Counters & assignments        ADM-11
├── Fares
│   ├── Fare versions                 ADM-09
│   └── Fare version edit/publish     ADM-10  (approval workflow — O-19)
├── Sales & money
│   ├── Booking lookup (support)      ADM-13
│   ├── Payments & reconciliation     ADM-14
│   ├── Refunds                       ADM-15  (approval queue)
│   └── Shifts & cash exceptions      ADM-12  (oversight + approvals)
├── Reports                            ADM-16  (catalogue pending O-22)
├── Administration
│   ├── Users & roles                 ADM-17
│   ├── Company settings & reason codes ADM-18 (policy values shown only when approved — O-items)
│   └── Audit log                     ADM-19
└── (Counter supervision overlaps CTR-14 / ADM-12 — same approval objects, scoped views)
```

## 4. Role-based navigation matrix (visibility only — server enforces)

Derived from PRD §3.2 permission matrix and Stage 03 §6.3/§6.5. “View” = navigation visible; “—” = not rendered. Limits (amounts, scopes) are O-08 and are *not* decided here; where a screen shows a limit, it displays the server-provided value or “No limit configured — action unavailable”.

| Navigation / screen group | Passenger | Counter Agent | Counter Supervisor | Operations Mgr | Finance | Support | Administrator |
|---|---|---|---|---|---|---|---|
| Passenger funnel `PUB-01…07` | View (own) | — | — | — | — | — | — |
| Retrieve/booking detail `PUB-08/09`, cancel-request `PUB-10` | View (own/verified) | — | — | — | — | — | — |
| Counter sale/shift `CTR-02…13` | — | View (assigned counter, own shift) | View (assigned counters) | — | — | — | — (unless also assigned; admin ≠ counter by default) |
| Supervisor approvals `CTR-14`, `ADM-12` approvals | — | — | View (within limit) | — | View (financial) | — | View (per O-08 config) |
| Trips/routes/stops/buses/layouts `ADM-02…08` | — | — | — | View | — | — | View |
| Fares `ADM-09/10` | — | — | — | View (edit per O-08/O-19) | View (per O-08) | — | View |
| Counters/assignments `ADM-11` | — | — | View own | — | — | — | View |
| Support lookup `ADM-13`, payments `ADM-14`, refunds `ADM-15` | — | Own-sale lookup only (`CTR-09`) | Counter-scoped view | — | View | View (scoped, no financial approval beyond policy) | View |
| Reports `ADM-16` | — | Own shift | Own counter | View | View | Limited | View |
| Users/roles `ADM-17`, settings `ADM-18` | — | — | — | — | — | — | View |
| Audit `ADM-19` | — | Own actions | Own counter | Limited | Limited | — | View |
| Inventory monitoring `ADM-20` | — | — | Counter-scoped | View | View (financial coherence) | — | View |

Notes:

- “Administrator” does not automatically include counter sale, refund approval, or trip operations. Stage 03 §6.5 is explicit that admin manages configuration/access and does not automatically gain operational approval authority; separation of duties is configurable (O-08). The UI must therefore never render “Admin” as a superuser shortcut into another role’s workflow.
- A person may hold multiple roles (Stage 04 `staff_profiles.roleCodes`). Navigation is the union of granted capabilities, and the context bar/header shows the active role/counter context so attribution stays visible.
- Capability names in screens stay in business language (“Approve refund”, “Publish fare”) — the code-level catalogue (`refund.approve`, `fare.publish`, … Stage 03 §6.3) is not displayed to end users, except in `ADM-17` where administrators manage assignments.

## 5. Denied and out-of-scope navigation states

| Situation | UI behaviour |
|---|---|
| Screen not in role’s navigation | Item absent. No teaser/disabled ghost items in passenger/counter nav; in back office, absence is also the pattern (filters are by granted capability). |
| Deep link / stale tab to a now-denied screen | Full-screen denial state: “You don’t have permission to view this.” + where to go (home of the current area) + signposting that the attempt may be audited for sensitive areas (US-058). No data is rendered. |
| Session expired mid-task | Re-authenticate prompt preserving the *entered passenger details* where safe and stating that confirmed bookings are unaffected; holds are never described as extended by re-login (O-04 governs). (PRD §13 “Session expired”.) |
| Counter context missing (no assignment/shift) | Redirect-equivalent state to `CTR-01`/`CTR-02` with the missing prerequisite named; sale controls are not rendered optimistically. |
| Read-only outage (counter) | `CTR-13` replaces mutation navigation (see §2). Confirmed-ticket lookup/print stays in nav. |

## 6. Sitemap (all screens)

Passenger: `PUB-01` Search · `PUB-02` Results · `PUB-03` Seats · `PUB-04` Passenger details · `PUB-05` Review & pay · `PUB-06` Payment status · `PUB-07` Ticket · `PUB-08` Retrieve · `PUB-09` Booking detail · `PUB-10` Cancel/refund request · `PUB-11` Paid-but-unconfirmed & refund status · `PUB-12` Sign-in/account (optional, O-07).

Counter: `CTR-01` Sign-in/binding · `CTR-02` Open shift · `CTR-03` Shift home · `CTR-04` Segment search · `CTR-05` Seats & hold · `CTR-06` Passenger capture · `CTR-07` Payment & confirmation · `CTR-08` Issue/print/reprint · `CTR-09` Booking lookup · `CTR-10` Counter cancel/refund · `CTR-11` Cash exception · `CTR-12` Close shift & reconcile · `CTR-13` Read-only outage · `CTR-14` Supervisor approvals.

Back office: `ADM-01` Dashboard · `ADM-02` Trips · `ADM-03` Trip editor/publish · `ADM-04` Trip detail/manifest/disruption · `ADM-05` Routes · `ADM-06` Stops · `ADM-07` Buses · `ADM-08` Seat layouts · `ADM-09` Fare versions · `ADM-10` Fare editor/approval · `ADM-11` Counters & assignments · `ADM-12` Shifts & cash exceptions · `ADM-13` Booking support lookup · `ADM-14` Payments & reconciliation · `ADM-15` Refunds · `ADM-16` Reports · `ADM-17` Users & roles · `ADM-18` Settings & reason codes · `ADM-19` Audit log · `ADM-20` Inventory monitoring.

Full per-screen specification: `03-screen-inventory.md`. Layouts: `05`/`06`/`07`.
