# 11 — Requirements Traceability

| Field | Value |
|---|---|
| Document | Stage 05 — Requirements Traceability |
| Status | Proposed |
| Rule | Every ID below was verified against Stages 02–04 (`02` FR/NFR/AC tables, `03` US-001–US-058, `07` ADR-001–ADR-018, `11` DDR-001–DDR-022). Screen IDs (`PUB/CTR/ADM`) are Stage 05 design IDs. |

## 1. Screen → requirements

Detail lives in `03-screen-inventory.md`; this is the auditable index.

| Screen | FR | US | AC | ADR | DDR |
|---|---|---|---|---|---|
| PUB-01 Search | FR-013, FR-014, FR-054 | US-001, US-002 | AC-01, AC-02, AC-03 | ADR-011, ADR-018 | DDR-002, DDR-013, DDR-014 |
| PUB-02 Results | FR-014, FR-015, FR-017 | US-001, US-003 | AC-01, AC-04 | ADR-007, ADR-018 | DDR-001, DDR-002 |
| PUB-03 Seats | FR-016–FR-021, FR-023 | US-004, US-005, US-013, US-050, US-051 | AC-04–AC-08, AC-12 | ADR-007, ADR-018 | DDR-001–DDR-007 |
| PUB-04 Passenger details | FR-024, FR-025 | US-006, US-013 | AC-12 | — | DDR-008 |
| PUB-05 Review & pay | FR-020, FR-023, FR-026, FR-041, FR-042, FR-045 | US-007, US-008, US-014 | AC-09–AC-11, AC-19 | ADR-009, ADR-011 | DDR-006, DDR-010, DDR-012, DDR-016 |
| PUB-06 Payment status | FR-020, FR-026, FR-045, FR-047 | US-008, US-009 | AC-09–AC-11 | ADR-008, ADR-009 | DDR-005, DDR-006, DDR-010 |
| PUB-07 Ticket | FR-027–FR-031, FR-035 | US-009, US-011, US-012, US-056 | AC-11, AC-16, AC-25 | ADR-010, ADR-015 | DDR-009, DDR-019, DDR-020 |
| PUB-08 Retrieve | FR-028, FR-031 | US-011, US-056 | AC-25 | — | — |
| PUB-09 Booking detail | FR-027, FR-028, FR-045, FR-046 | US-009–US-012 | AC-19, AC-25 | — | DDR-008–DDR-010 |
| PUB-10 Cancel/refund request | FR-022, FR-029, FR-046, FR-050 | US-010, US-045 | AC-18 | — | — (policy O-06) |
| PUB-11 Paid-unconfirmed/refund | FR-045–FR-047 | US-010 | AC-17 | ADR-009 | DDR-010 |
| PUB-12 Sign-in (optional) | FR-024, FR-028, FR-051 | US-011 | — | ADR-004 | — |
| CTR-01 Sign-in/binding | FR-051, FR-052 | US-015, US-046 | AC-23 | ADR-004, ADR-005 | DDR-017 |
| CTR-02 Open shift | FR-032, FR-052 | US-016 | AC-13 | — | DDR-018 |
| CTR-03 Shift home | FR-032, FR-037, FR-039 | US-027 | AC-13, AC-14 | ADR-016 | — |
| CTR-04 Counter search | FR-013–FR-017, FR-033 | US-017 | AC-01, AC-04, AC-13 | ADR-007 | DDR-001, DDR-002 |
| CTR-05 Seats & hold | FR-016–FR-021, FR-023, FR-033 | US-017, US-018, US-050–US-052 | AC-04–AC-08, AC-13 | ADR-007 | DDR-001–DDR-007 |
| CTR-06 Passenger capture | FR-024, FR-025 | US-019 | AC-12 | — | DDR-008 |
| CTR-07 Payment & confirm | FR-020, FR-034, FR-038, FR-045, FR-047 | US-020 | AC-13, AC-15, AC-17 | ADR-009 | DDR-006, DDR-010 |
| CTR-08 Issue/print/reprint | FR-027, FR-035, FR-050 | US-021, US-022 | AC-13, AC-16 | ADR-015 | DDR-009, DDR-019 |
| CTR-09 Lookup | FR-028, FR-035, FR-036, FR-050, FR-051 | US-022, US-023 | AC-16, AC-23 | — | — |
| CTR-10 Cancel/refund request | FR-022, FR-036, FR-046, FR-050 | US-023, US-029, US-041 | AC-18 | — | — (O-06/O-08) |
| CTR-11 Cash exception | FR-038, FR-047, FR-050 | US-024 | AC-15, AC-17 | — | DDR-010, DDR-019 |
| CTR-12 Close/reconcile | FR-032, FR-038, FR-039 | US-025, US-027, US-030 | AC-13, AC-15 | — | DDR-018, DDR-019 |
| CTR-13 Read-only outage | FR-037, FR-052 | US-026 | AC-14 | ADR-016 | DDR-005, DDR-021 |
| CTR-14 Supervisor approvals | FR-036, FR-038–FR-040, FR-046, FR-050, FR-051 | US-028–US-031 | AC-15, AC-17, AC-23, AC-24 | ADR-005, ADR-015 | DDR-017–DDR-019 |
| ADM-01 Dashboard | FR-049, FR-051 | US-053, US-055 | AC-26 | ADR-016 | — |
| ADM-02 Trips list | FR-008–FR-010 | US-035, US-036 | AC-22 | — | DDR-014 |
| ADM-03 Trip publish | FR-005, FR-008–FR-010 | US-034–US-036 | AC-22 | — | DDR-004, DDR-014 |
| ADM-04 Trip detail/manifest | FR-009–FR-012, FR-048 | US-036, US-037, US-038 | AC-21, AC-22 | — | DDR-014 |
| ADM-05 Routes | FR-002–FR-004, FR-010 | US-032, US-033 | AC-03 | — | DDR-014 |
| ADM-06 Stops | FR-003 | US-033 | — | — | DDR-014 |
| ADM-07 Buses | FR-005, FR-010 | US-034 | AC-22 | — | DDR-014 |
| ADM-08 Layouts | FR-005, FR-010 | US-034 | AC-22 | — | DDR-014 |
| ADM-09 Fare versions | FR-040, FR-043 | US-048 | AC-20 | ADR-011 | DDR-012, DDR-015 |
| ADM-10 Fare editor | FR-040–FR-044 | US-048, US-054 | AC-19, AC-20 | ADR-011 | DDR-012, DDR-015, DDR-016 |
| ADM-11 Counters/assignments | FR-006, FR-052 | US-047, US-049 | AC-23 | — | DDR-017, DDR-018 |
| ADM-12 Shifts/exceptions | FR-032, FR-038, FR-039, FR-046, FR-047, FR-050 | US-028–US-030, US-040, US-042 | AC-13, AC-15, AC-17 | — | DDR-018–DDR-020 |
| ADM-13 Support lookup | FR-028, FR-029, FR-046, FR-050, FR-051 | US-043–US-045, US-058 | AC-23, AC-24 | — | DDR-019 |
| ADM-14 Payments/reconciliation | FR-045–FR-047 | US-039, US-041, US-042 | AC-17 | ADR-009 | DDR-010 |
| ADM-15 Refunds | FR-046, FR-047, FR-050 | US-010, US-023, US-029, US-041, US-045 | AC-18 | ADR-009 | DDR-010 |
| ADM-16 Reports | FR-049 | US-053, US-054, US-057 | AC-26 | — | DDR-020 |
| ADM-17 Users/roles | FR-007, FR-051 | US-046, US-047 | AC-23 | ADR-004, ADR-005 | DDR-017 |
| ADM-18 Settings/reason codes | FR-001, FR-050, FR-051 | US-049 | AC-24 | ADR-015 | DDR-019, DDR-022 |
| ADM-19 Audit log | FR-050, FR-051 | US-055, US-058 | AC-24 | ADR-015 | DDR-019 |
| ADM-20 Inventory monitoring | FR-016, FR-017, FR-021, FR-049 | US-050, US-053 | AC-06, AC-26 | ADR-007, ADR-016, ADR-018 | DDR-001–DDR-007 |

## 2. FR coverage (FR-001–FR-054)

| FR | Covered by (screens/flows) |
|---|---|
| FR-001 Company profile/config | ADM-18 |
| FR-002 Routes/ordered stops | ADM-05, ADM-06; PUB-01/CTR-04 consumers |
| FR-003 Stop names/aliases | ADM-06; PUB-01 picker |
| FR-004 Direction-specific routes | ADM-05; F-01 note (return = separate route) |
| FR-005 Buses/layouts | ADM-07, ADM-08, ADM-03 |
| FR-006 Counters/assignments | ADM-11; CTR-01 consumer |
| FR-007 Users/roles/permissions | ADM-17 |
| FR-008 Trip create/publish | ADM-02, ADM-03 |
| FR-009 Trip status | ADM-04 |
| FR-010 Post-sale change control | ADM-03/04/05/07/08 locked states |
| FR-011 Trip cancellation/disruption (company) | ADM-04 |
| FR-012 Manifest | ADM-04 |
| FR-013 Pair validation | PUB-01, CTR-04; F-01 |
| FR-014 Segment search | PUB-01/02, CTR-04 |
| FR-015 Segment fare+availability in results | PUB-02, CTR-04 |
| FR-016 Seat map for exact segment | PUB-03, CTR-05 |
| FR-017 Overlap-based availability | PUB-02/03, CTR-04/05, ADM-20 |
| FR-018 Exclusive time-limited hold | PUB-03, CTR-05 |
| FR-019 Hold ownership/expiry | PUB-03–06, CTR-05–07 |
| FR-020 Atomic guarded confirmation | PUB-05/06, CTR-07; F-03 |
| FR-021 No over-capacity confirm | PUB-03, CTR-05, ADM-20 |
| FR-022 Release only cancelled interval | PUB-10, CTR-10; F-07 |
| FR-023 Idempotent booking/confirm | PUB-03/05/06, CTR-05/07 |
| FR-024 Passenger/contact capture | PUB-04, CTR-06 |
| FR-025 Multi-passenger | PUB-04, CTR-06 |
| FR-026 Online payment via approved provider | PUB-05/06 (O-05 slot) |
| FR-027 PNR/ticket/QR issue | PUB-07, CTR-08 |
| FR-028 Retrieval by PNR+contact | PUB-08/09, ADM-13 |
| FR-029 Passenger cancel/refund request | PUB-10 |
| FR-030 Confirmation/disruption notifications | PUB-07 note, F-06 (channel O-10/O-17) |
| FR-031 Notification-failure fallback | PUB-08; F-06 |
| FR-032 Shift open/close declarations | CTR-02, CTR-12, ADM-12 |
| FR-033 Counter sale on shared inventory | CTR-04/05/07 |
| FR-034 Counter payment record | CTR-07 |
| FR-035 Issue/print/reprint + audit | CTR-08/09 |
| FR-036 Counter cancel/refund in authority | CTR-10 |
| FR-037 Read-only on inventory loss | CTR-13; F-05 |
| FR-038 Cash exceptions w/o deleting originals | CTR-11, ADM-12 |
| FR-039 Shift reconciliation summary | CTR-03/12, ADM-12 |
| FR-040 Segment fare per pair | ADM-09/10 |
| FR-041 Backend quote + snapshot | PUB-05, ADM-10 consumer |
| FR-042 Breakdown before payment | PUB-05 (CMP-05), CTR-07 |
| FR-043 Fare effective-date only | ADM-09/10 |
| FR-044 Categories/concessions/discounts/fees | ADM-10 + CMP-05 slots **only if O-24 approves** |
| FR-045 Payment attempt/status recording | PUB-06/09/11, CTR-07, ADM-14 |
| FR-046 Refunds per policy | PUB-10/11, ADM-15 |
| FR-047 Reconcile paid-unconfirmed/duplicates/refund-fail | PUB-11, ADM-14 |
| FR-048 Trip-cancellation remediation | ADM-04 (+ADM-15 money side) |
| FR-049 Occupancy/sales/refund/shift reports | ADM-01/16/20 |
| FR-050 Immutable audit for sensitive actions | CMP-10 dialogues, ADM-19 |
| FR-051 Server-side RBAC | CTR-01, ADM-17, §02 matrix, denial states |
| FR-052 Server-derived counter/shift/agent | CTR-01…03 context bar |
| FR-053 Actionable server validation errors | CMP-17 error states, forms (`01` §7) |
| FR-054 Localization/currency/TZ/accessibility | `10`; ADM-18 values (O-11) |

## 3. NFR coverage (NFR-01–NFR-18)

| NFR | UI design response |
|---|---|
| NFR-01 Inventory consistency | PUB-03/CTR-05 server states; no client derivation (§09 §3) |
| NFR-02 Concurrency | Conflict/refresh flows F-01/F-02; all-or-nothing hold presentation |
| NFR-03 Fail-closed | CTR-13; missing-inventory states; PUB-03 unavailable state |
| NFR-04 Performance | Skeleton/loading patterns; bounded lists (targets O-23 not asserted) |
| NFR-05 Scalability | Bounded lists/pagination requirement; no unbounded history screens |
| NFR-06 Security | Denial states, masked payment refs, no secrets in client copy (ADR-004/005 presentation) |
| NFR-07 Privacy | Retrieval verification, masked refs, minimized PII fields (O-07/O-15 slots) |
| NFR-08 Reliability | Idempotent submits, check-status, recovery branches F-02/F-03/F-06 |
| NFR-09 Auditability | Reason dialogs CMP-10; ADM-19 presentation; ADM-13 note surfacing |
| NFR-10 Accessibility | `10` in full |
| NFR-11 Localization | Externalized copy, business-TZ rendering (`10` §6) |
| NFR-12 Backup/DR | No UI behaviour asserted beyond fail-closed + read-only (operational, O-15/AQ-10) |
| NFR-13 Observability | Support reference display where server provides it; stale/as-of stamps |
| NFR-14 Compatibility | Responsive matrix `10` §1 (browser matrix itself is implementation testing) |
| NFR-15 Maintainability | Component catalogue `08`; single status vocabulary `09` |
| NFR-16 Compliance | Neutral slots for VAT/receipt/format (O-10); no legal claims designed |
| NFR-17 Usability | Principles `00` §4; concrete error/next-action copy patterns `09` |
| NFR-18 Data retention | Archive/read-only presentations only; durations O-15 (`12`) |

## 4. AC coverage (AC-01–AC-28)

| AC | Screens / flows |
|---|---|
| AC-01 Segment search | PUB-01/02, CTR-04; F-01 |
| AC-02 Segment validation | PUB-01, CTR-04 |
| AC-03 Return direction | ADM-05 (separate route), PUB-01 note (O-02) |
| AC-04 Segment seat map | PUB-03, CTR-05 |
| AC-05 Adjacent reuse | PUB-03/CTR-05 explainer + states (§09 §3) |
| AC-06 Overlap prevention | PUB-03, CTR-05, ADM-20 |
| AC-07 Concurrent channels (one winner) | F-01/F-02 conflict branches (both channels same CMP-03) |
| AC-08 Hold expiry | PUB-03/04, CTR-05/06; CMP-04 |
| AC-09 Payment ownership | PUB-05/06 ownership-scoped views |
| AC-10 Idempotency | PUB-05/06, CTR-07 (F-03 duplicates) |
| AC-11 Online happy path | F-01 end-to-end PUB-01…07 |
| AC-12 Multi-passenger | PUB-03/04, CTR-05/06 |
| AC-13 Counter sale | F-04 CTR-01…08 |
| AC-14 Counter outage | CTR-13; F-05 |
| AC-15 Cash exception | CTR-11, CTR-14/ADM-12; F-09 |
| AC-16 Printer failure | CTR-08; F-10 |
| AC-17 Duplicate payment/correction | PUB-11 variant, CTR-07 failure, ADM-14/15 |
| AC-18 Cancellation release | PUB-10, CTR-10; F-07 |
| AC-19 Fare snapshot | PUB-05/09 (CMP-05), ADM-10 |
| AC-20 Fare table | ADM-09/10 (CMP-15) |
| AC-21 Trip cancellation | ADM-04; F-08 disruption branch |
| AC-22 Bus replacement | ADM-03/04/07/08 locked states (O-20 workflow) |
| AC-23 RBAC | `02` §4–5; denial states CMP-14 |
| AC-24 Audit log | ADM-19; CMP-10 reasons everywhere sensitive |
| AC-25 Notification failure | PUB-08; F-06 |
| AC-26 Reports | ADM-16/20 |
| AC-27 Performance | Loading/bounded-list patterns only (numeric targets O-23/AQ-11 — none asserted) |
| AC-28 Localization | `10` §6; ADM-18 (O-11) |

## 5. ADR and DDR coverage

| Decision | Where its UI consequence is designed |
|---|---|
| ADR-001 Modular monolith + worker | Invisible to UI by design; async outcomes (notifications/exports) present as pending states (`09`), no worker screens |
| ADR-002 Three route groups | `02` IA; PUB/CTR/ADM areas |
| ADR-003 Shared app layer | No separate passenger-only behaviour divergence; same CMP rules all areas |
| ADR-004 Better Auth identity | CTR-01, PUB-12, ADM-17 (identity vs authorization split) |
| ADR-005 Capability RBAC | `02` §4 matrix; denial/limit states; ADM-17 |
| ADR-006 Transactions/primary reads | Observable only: all-or-nothing holds, stale/as-of labels (ADM-16/20) |
| ADR-007 Per-seat aggregate + atomic updates | CMP-03 server states; F-01/F-02; `09` §3 |
| ADR-008 Idempotency | Double-submit/retry presentation PUB-05/06 (`09` §2) |
| ADR-009 Payment adapter/webhooks; confirm ≠ pay | PUB-06/11, CTR-07, ADM-14; F-03 |
| ADR-010 Outbox notifications | F-06 retrieval fallback; pending notification wording only |
| ADR-011 Server quote/versioned fares/snapshot | CMP-05, ADM-09/10; PUB-05 |
| ADR-012 Leased jobs | Invisible; long reports/exports present as running states (ADM-16) |
| ADR-013 Versioned REST/shared contracts | **Not designed here** (Stage 06); UI uses screen-level success/failure states only |
| ADR-014 Container/managed Mongo | No UI consequence |
| ADR-015 Append-only audit | CMP-10/13, ADM-19 read-only presentation |
| ADR-016 Fail-closed/read-only | CTR-13; F-05 |
| ADR-017 Real-DB concurrency tests | Behavioural test hooks: F-02 race, F-03 paid-unconfirmed (test design is Stage 06+) |
| ADR-018 No authoritative availability cache | Refresh/stale labelling (§09 §1–2) |
| DDR-001…003 Inventory aggregate/half-open/embedded | CMP-03, `09` §3, ADM-20 |
| DDR-004 Seeded, fail-closed inventory | ADM-03 publish outcomes; PUB-03 unavailable |
| DDR-005 Expiry in guards | CMP-04; `09` §3 expired-held row |
| DDR-006 Transactions | F-01/F-04 all-or-nothing presentation |
| DDR-007 No unique origin/destination index | No UI surface (server mechanism); overlap UX is CMP-03 |
| DDR-008 Embedded passengers/snapshot | PUB-09 read model (one booking read) |
| DDR-009 Separate tickets | CMP-08 per-passenger artifacts |
| DDR-010 Payments/events/refunds separate | PUB-11, ADM-14/15 objects |
| DDR-011 Idempotency records | `09` §2 retry presentation (record itself invisible) |
| DDR-012 Integer minor-unit money | CMP-05/15 rendering; no float inputs |
| DDR-013 Business date + UTC/TZ | `serviceDate` displays, business-TZ rendering everywhere operational |
| DDR-014 Versioned masters pinned/immutable | ADM-03/05/08 locked/published states |
| DDR-015 Fare entries separate | CMP-15 matrix editor |
| DDR-016 Persisted single-use quotes | PUB-05 expired-quote recovery |
| DDR-017 Permission catalogue in code | ADM-17 constrained pickers |
| DDR-018 One open shift/counter (proposed) | CTR-02 already-open state (proposed pending O-09) |
| DDR-019 Append-only audit in transaction | CMP-10 + ADM-19 |
| DDR-020 Outbox/leased jobs | Pending-state presentation only |
| DDR-021 TTL transient only | No UI consequence; expired quotes/holds handled by guard states, never by disappearance |
| DDR-022 Retention classes/archival | Archived-trip read-only implications noted in ADM-04 completed state; durations O-15 |

## 6. User-story coverage

US-001–US-014 → PUB-01…PUB-11 + F-01/F-02/F-06/F-07. US-015–US-027 → CTR-01…CTR-13 + F-04/F-05. US-028–US-031 → CTR-14 (US-031 hold extension rendered only as the gated reserved state pending O-04). US-032–US-038 → ADM-05/06/07/08/03/04. US-039–US-045 → ADM-14/12/15/13. US-046–US-049 → ADM-17/18 + denial states. US-050–US-052 → CMP-03/F-01/F-04 (system stories, presented via map/hold/confirm behaviour). US-053–US-058 → ADM-20/10/19, F-06, ADM-16, denial/audit states. Per-screen US mapping: §1 above.
