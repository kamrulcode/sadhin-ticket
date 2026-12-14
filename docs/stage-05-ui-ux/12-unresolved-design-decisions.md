# 12 — Unresolved Design Decisions

| Field | Value |
|---|---|
| Document | Stage 05 — Unresolved Design Decisions |
| Status | Proposed (this file records what is *not* decided) |
| Rule | Approving Stage 05 layouts does **not** approve any O/A/AQ item. Until an item is decided, the UI renders the neutral/configurable state specified here and the dependent feature behaves as “unavailable with explanation” where the source documents require fail-closed behaviour. |

## 1. Classification used in Stage 05

| Class | Meaning | Examples |
|---|---|---|
| **Approved** | Confirmed in D-01–D-08 / FR / ADR baseline; UI treats as fixed | Segment sale `[originIndex, destinationIndex)`; pooled inventory; hold→pay→confirm; no offline selling; Better Auth + app RBAC; shadcn/ui direction |
| **Proposed (PD/UIX)** | Stage 05 design values offered for approval with this document | Palette/type tokens, breakpoints, 44px targets, warning thresholds, screen inventory structure. Approving Stage 05 adopts them as the build baseline. |
| **Unresolved (O/A/AQ)** | Business/architecture decision still open in Stages 02–03 | Hold minutes, refund terms, provider choice, role limits, report catalogue… UI shows the neutral state in §2–§4. |
| **UI assumption** | A rendering assumption needed to draw a screen today, explicitly reversible when the parent decision lands | UIX-01…UIX-10 in §5. Each names its parent O/A/AQ so it can be retired cleanly. |

## 2. Business decisions O-01–O-24 — UI impact and neutral state

| ID | Decision (short) | Screens affected | Neutral/configurable UI designed meanwhile | Status |
|---|---|---|---|---|
| O-01 | Stop spelling; Vagga/Bhanga display | PUB-01/02/03, ADM-06 | Display name from stop data; aliases searchable; historical snapshots unchanged. Example screens use “Vagga (Bhanga)” as illustrative data only | Unresolved |
| O-02 | Return-direction requirement | PUB-01/02, ADM-05 | Forward route only in examples; return appears only as separate published route results when configured; never auto-reverse a pair | Unresolved |
| O-03 | Fare matrix method | PUB-02/05, ADM-09/10 | Method displayed per version as configured (pair-matrix editor exists, but no method is asserted as the business choice); passenger UI shows only the resulting segment fare | Unresolved |
| O-04 | Hold duration, grace, extension authority | PUB-03–06, CTR-05–07, CTR-14 | Durations/countdowns render server values; no grace period is promised in copy; extension control exists only as reserved supervisor state (UIX-03) | Unresolved |
| O-05 | Payment providers; counter methods | PUB-05/06, CTR-07, ADM-14 | Configured method slots only (cash/card/MFS placeholders); provider-hosted entry; no provider named/assumed | Unresolved |
| O-06 | Cancellation cutoffs, refunds, fees, timelines | PUB-10/11, CTR-10, ADM-15 | Policy result slot rendered **only** from server; absent policy ⇒ not-available/refund-pending-neutral states; no percentages, cutoffs, or timelines in copy | Unresolved (blocking for cancel UX content) |
| O-07 | Guest vs account; minimum passenger fields | PUB-01/04/08/12, CTR-06 | Guest path complete by default; account screen optional/reserved (UIX-02); email/ID fields render only when configured | Unresolved |
| O-08 | Role matrix and authority limits | All ADM, CTR-14, ADM-17 | Navigation from configured capabilities; limits displayed as server values incl. “unset = no authority”; no limit numbers hardcoded | Unresolved |
| O-09 | Counter ownership, shifts, opening/closing cash | CTR-02/03/12, ADM-11/12 | One-open-shift-per-counter designed as proposed default (DDR-018/UIX-06); variance/exception blocking rendered from server result | Unresolved |
| O-10 | Ticket format, QR, print size, channels, receipt/VAT | PUB-07, CTR-08, ADM-18 | Artifact with reserved neutral slots (registration/VAT lines absent until configured); browser/PDF print; channel list not asserted | Unresolved |
| O-11 | Language, numerals, currency, time zone | All (formatting) | Externalized copy; BDT/business-TZ used as illustrative configured values only; layouts tolerate bn/en expansion | Unresolved |
| O-12 | Boarding/alighting validation | PUB-07 (none), ADM-04 manifest | **No validation screen designed.** Manifest has no scan/validate columns; QR shown as ticket artifact only | Unresolved (deferred) |
| O-13 | Expected scale | ADM-01/02/16/20 | Bounded lists and monitoring surfaces designed; no capacity numbers or performance promises in UI copy | Unresolved |
| O-14 | Outage procedure; cash-collected-unconfirmed remediation | CTR-13, CTR-07 failure, CTR-11 | Read-only mode fully designed; procedure text is a configured reference slot; exception pre-linking designed, remediation steps not invented | Unresolved |
| O-15 | Retention, privacy, backups, audit retention, compliance | ADM-18/19, PUB-08/09 (privacy) | Archived/completed read-only presentations; no purge/delete affordance anywhere; durations never displayed as promises | Unresolved |
| O-16 | Multi-passenger policy, party size | PUB-01/03/04, CTR-05/06 | Passenger-count stepper bounded by server-provided maximum when configured; no partial-fulfilment copy assumed (AQ-06) | Unresolved |
| O-17 | Notification failure fallback | PUB-07/08 | Retrieval flow designed as the guaranteed fallback; on-screen ticket primary; channel retry invisible beyond status words | Unresolved |
| O-18 | Counter lookup and reprint scope | CTR-08/09, ADM-13 | Default design: own-counter/shift scope for agents, wider for supervisor/support; scope text renders server result | Unresolved |
| O-19 | Fare effective dates; approval workflow | ADM-09/10, PUB-05 (quote validity) | Editor + separate approve/publish states designed; applicability shown as server-resolved value; no default asserted | Unresolved |
| O-20 | Bus replacement / layout change after sales | ADM-03/04/07/08 | Post-sale locks designed; workflow copy routes to cancel/remediate-or-approved-migration without choosing it | Unresolved |
| O-21 | Trip cancellation/disruption policy | ADM-04, PUB-11-style notices | Cancellation dialog + remediation pill designed; refund/rebook promises only from server/policy result | Unresolved |
| O-22 | Report catalogue, filters, exports | ADM-16 (01/20 widgets) | Proposed report set marked proposed; only approved reports render post-decision; export formats not asserted | Unresolved |
| O-23 | Performance targets | ADM-01/16/20 | “As of”/loading patterns only; no numeric targets in UI | Unresolved |
| O-24 | Categories, concessions, discounts, fees | PUB-04/05, ADM-10 | Adult-only rendering path; category/fee/discount slots appear only when configured | Unresolved |

## 3. Architecture assumptions A-01–A-16 — UI relevance

| ID | Assumption | UI stance |
|---|---|---|
| A-01 | Transaction-capable replica set everywhere | Invisible; all-or-nothing hold/confirm presentation depends on it (flagged in `11`) |
| A-02 | TypeScript/Next.js App Router stack | Explains RSC/client split language in `00`; no UI behaviour depends on framework choice beyond that |
| A-03 | One web + one worker, shared packages | Async outcomes (notifications/exports) as pending states only |
| A-04 | Single-region deployment | No region/latency UI; business-TZ rendering still applies |
| A-05 | Provider supports signed webhooks + status queries | PUB-06 “check status” pattern assumes status can be queried/awaited; polling-only provider would change cadence copy (AQ-02) |
| A-06 | Small bounded party size | Seat-map UX assumes bounded selections (with O-16) |
| A-07 | Fare applicability configurable | ADM-10 shows resolved applicability; PUB-05 never explains the rule beyond quote validity dates |
| A-08 | Browser/PDF counter printing | CTR-08 designed on this; native printing would add a device surface (AQ-07) |
| A-09 | No offline counter selling | CTR-13 is the consequence; any change invalidates counter design |
| A-10 | Notification channels interchangeable | PUB-07/08 channel-agnostic wording |
| A-11 | English-first copy until O-11 | Wireframe labels are English placeholders; structure must hold for bn |
| A-12 | No partner API/mobile app MVP | No external-client screens; responsive web only |
| A-13 | Non-financial reports may be stale | ADM-16 “as of” stamps; financial screens stay primary-fresh in wording |
| A-14 | Managed observability acceptable | Support-reference display only; no ops-console screens designed |
| A-15 | Expiry sweep is hygiene | `09` §3 expired-held renders Available; no sweeper UI |
| A-16 | Generic currency; BDT expected | Currency from configuration everywhere; BDT in examples is illustrative |

## 4. Architecture questions AQ-01–AQ-18 — UI relevance

| ID | Question | UI dependency |
|---|---|---|
| AQ-01 | Managed Mongo tier/backup | None direct (operational) |
| AQ-02 | Provider choice; automated refunds/webhooks? | PUB-05/06, CTR-07, ADM-14/15 provider/method/refund-method slots (UIX-05) |
| AQ-03 | Notification channels at launch | PUB-07/08 copy slots (O-10/O-17) |
| AQ-04 | Region/budget | None direct; “as of” timestamps unaffected |
| AQ-05 | Fare by booking time or travel date? | ADM-10 applicability display; PUB-05 quote-validity wording (O-19) |
| AQ-06 | Max party size; partial fulfilment? | PUB-01 stepper bounds; PUB-03 all-or-nothing copy (O-16) |
| AQ-07 | Native counter printing? | CTR-08 (A-08 assumption) |
| AQ-08 | Boarding validation MVP/offline conductor? | Absence of validation screens (O-12); offline conductor tooling would contradict D-06-era assumptions and need its own design decision |
| AQ-09 | Return route in MVP? | PUB-01/02, ADM-05 (O-02) |
| AQ-10 | Retention/audit/restore targets | ADM-18/19 presentations (O-15) |
| AQ-11 | Performance/scale targets | Loading/bounded-list patterns (O-13/O-23) |
| AQ-12 | MFA/step-up for admin/finance? | CTR-01/ADM-17 sign-in surfaces may gain a step-up state; passenger PUB-12 unaffected in design |
| AQ-13 | Launch reports/exports; external BI? | ADM-16 catalogue (O-22) |
| AQ-14 | Financial reports from primary? | ADM-16 freshness wording (A-13) |
| AQ-15 | Public/mobile API next phase? | None (A-12) |
| AQ-16 | Hash-chained audit required? | ADM-19 reserved integrity display slot (UIX-07) |
| AQ-17 | Cash-collected-unconfirmed remediation approval? | CTR-07 failure panel, CTR-11/14/ADM-12/15 chain (O-14) |
| AQ-18 | Registered/trusted counter devices? | CTR-01/ADM-11 device-policy placeholder; reprint controls (O-18) |

## 5. UI assumptions requiring approval (retire when parent lands)

| ID | Assumption | Parent | If wrong / when parent decides |
|---|---|---|---|
| UIX-01 | Proposed tokens: teal-led palette, type scale, breakpoints (768/1024), 44px targets, tabular numerals | Brand approval (new) | Token swap; layouts unchanged |
| UIX-02 | Guest checkout complete; name+mobile minimum; email/ID optional-by-config | O-07 | PUB-12 becomes primary; PUB-04 fields adjust |
| UIX-03 | Hold extension absent for passengers; supervisor-only reserved state | O-04, US-031 | CTR-14 gains the approved extension flow; PUB sees new countdown only |
| UIX-04 | Ticket artifact slots (reg/VAT/print size) neutral/absent | O-10 | Artifact gains configured lines; no layout restructure |
| UIX-05 | PaymentPanel is provider-hosted; methods are configured slots | O-05, AQ-02 | Provider screen copy/return states replaced per adapter; state words unchanged |
| UIX-06 | One open shift per counter | O-09, DDR-018 | CTR-02/03 gain shared-shift attribution; partial-unique assumption revisited in DB stage |
| UIX-07 | Audit integrity (hash chain) not displayed | AQ-16, O-15 | ADM-19 detail gains integrity indicator |
| UIX-08 | Accessibility baseline behaviours without a claimed conformance level | NFR-10/FR-054, O-11/O-15 | Target declared; `10` §7 checks become conformance tests |
| UIX-09 | Support complaint = audited note surface (no dedicated entity in Stage 04) | US-044, O-08/O-15 | ADM-13 complaint surface becomes a full record screen |
| UIX-10 | Proposed report set on ADM-16 marked proposed | O-22, AQ-13 | Catalogue trimmed/extended to approved set only |

## 6. Conflicts and gaps found during Stage 05 inspection (reported, not silently resolved)

| # | Finding | Handling in Stage 05 |
|---|---|---|
| C-01 | v0.3 `PRODUCT-DISCOVERY.md` through-ticket-only D-01 contradicts v0.4 segment D-01 | v0.4 wins per PRD source hierarchy; v0.3 not used as a rule source (`00` §3). Recorded here so reviewers do not reintroduce full-route-only screens. |
| C-02 | `Bus_Ticket_System_Flow_Diagram.mmd` absent (already logged in `02`/`05`) | Markdown Mermaid in `Bus_Ticket_System_Flow_Diagram.md` used; no `.mmd` fabricated. Stage 05 flows are consistent with it. |
| C-03 | Stage 05 request initially contained the phrase “approved full-route ticketing” | Corrected by the requester’s “Corrected Design Requirements” (segment rules 4–18) and §1 source-of-truth instruction. Stage 05 implements segment-only sale; a full-route journey is representable only as the widest selectable segment. |
| C-04 | US-044 (record a complaint) has no complaint collection in Stage 04 | Designed as audited note surface ADM-13 (UIX-09); flagged for Stage 06 awareness rather than inventing a schema here. |
| C-05 | US-031 (extend hold) is `[P]`/restricted but presumes a role+reason workflow | Reserved supervisor state only (UIX-03); no passenger extension affordance. |

## 7. Decision gates before build (Stage 06 inputs)

Minimum UX-relevant decisions that should land (or be explicitly deferred with the neutral state accepted) before implementation: **O-04** (hold minutes/grace), **O-05/AQ-02** (provider + counter methods), **O-06** (cancellation/refund content), **O-07** (guest vs account + minimum fields), **O-08** (role limits), **O-09** (shift model), **O-10** (ticket/print), **O-11** (locale/TZ/currency), **O-16/AQ-06** (party size), **O-19/AQ-05** (fare applicability + approval), **O-22/AQ-13** (report catalogue). Everything else degrades gracefully through the neutral states above.
