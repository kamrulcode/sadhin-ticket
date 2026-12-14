# 10 — Responsive and Accessibility

| Field | Value |
|---|---|
| Document | Stage 05 — Responsive and Accessibility |
| Status | Proposed (proposed values flagged PD; conformance target itself is open — see §6) |
| Sources | NFR-10, NFR-11, NFR-14, FR-054; Stage 03 §3.4/§3.7; Stage 04 §14.2 (data protection as it touches UI) |

## 1. Responsive behaviour

| Breakpoint (proposed PD) | Passenger | Counter | Back office |
|---|---|---|---|
| Mobile `<768px` | Single column; pickers/inputs full-width ≥44px tall; sticky bottom action bars (Hold / Pay total / Continue); fare summaries as sticky bars with expandable breakdown; seat well scrolls inside its card, seat buttons never shrink below 44px | Single column; context bar condenses to counter + shift pill + connectivity words (never icon-only); sale steps stacked with sticky summary; lookup/print one-handed | Sidebar becomes top bar with menu button; tables → cards preserving fact order; editors vertical; approvals stacked queue→detail with sticky decision bar |
| Tablet `768–1023px` | Results 2-col grid; seat map + summary side-by-side where width allows, else stacked | Two-pane sale where width allows (map + summary), else mobile stack; supervisor review uses tablet as a first-class form factor | Master/detail may split at upper tablet; otherwise stacked |
| Desktop `≥1024px` | Passenger shell max-width 1200; two-pane review (content + sticky fare rail) | Primary selling form factor: search/results/map left, passenger/payment/fare right; notice dialog/print centred | Sidebar + fluid content to 1440; tables full; editors multi-column where fields are independent |

Rules applying at every width:

- No horizontal page scroll at any breakpoint; wide content (fare matrix ADM-10, audit table ADM-19, stop-times ADM-03) scrolls **inside its card** with a visible scroll affordance and a data-table/list equivalent.
- Sticky elements (context bar CTR, hold timer, fare total, approval actions) never cover focusable content; bottom bars respect safe-area insets.
- Text zoom to 200% must not clip fare totals, status pills, seat accessible names, or dialog actions — layouts reflow (stack) rather than shrink text below readable sizes.
- Orientation change mid-flow (passenger details → landscape) preserves form values and hold countdown; rotation never submits.

## 2. Keyboard navigation

| Pattern | Specification |
|---|---|
| Global order | Logical DOM/task order: context → main task → summary/actions. Skip-link to main content on every screen (passenger + back office; counter skips to the sale task region). |
| Focus visibility | `ring` token (2px + offset) on every interactive element; focus never suppressed; `:focus-visible` styling equivalent required. Dialogs trap focus and return it to the invoker (CMP-10/16). |
| Seat map (CMP-03) | Roving tabindex: one seat in tab order (first available or selected), Arrow keys move spatially (Right/Left along row, Up/Down across rows honoring layout geometry), Home/End to row ends, Enter/Space toggles selection on Available seats. Unavailable seats are reachable for state announcement via arrow navigation with disabled-toggle semantics (their label is exposed), then skipped as toggle targets — implemented per the chosen grid primitive, but the *task* (complete selection by keyboard alone, hear each seat’s state) is the requirement. A text alternative list (“Available seats: 11A, 12B…”) is available via the summary region. |
| Pickers/selects | Combobox keyboard pattern (type, arrows, Enter, Esc) per CMP-02; native selects keep native behaviour. |
| Tables | Sort headers are buttons (Enter/Space); row actions are buttons in row order; arrow-key table navigation is not required. |
| Tabs/dialogs/drawers | Tabs: Left/Right + activation per APG pattern via Radix; dialogs trap; drawers (mobile fare sheet) Esc-close and return focus. |
| Countdowns | Timers are not focus targets; expiry moves focus only when the user is interacting with the expiring flow (to the recovery banner heading), never steals focus from unrelated tasks. |

## 3. Screen-reader support

- Landmarks: banner, navigation (area-labelled), main, complementary (summary rails) where used; one `h1` per screen.
- Seat map: grid semantics or group-of-buttons with rich accessible names (`Row 12, seat B, 12B — Unavailable for Mawa to Vagga`); legend is ordinary text; selection count and hold outcome announced (`aria-live="polite"`), hold expiry and payment/confirmation terminal outcomes announced assertively once.
- Status pills (CMP-09): meaning in text (icon `aria-hidden`).
- Forms: visible labels; errors linked (`aria-describedby`) + summary with focus; required state in text.
- Tables: `th scope`, captions/summary of filters in context; charts in ADM-16/20 ship data-table equivalents.
- Ticket QR: decorative image with adjacent full text summary (CMP-08); PNR/ticket numbers are selectable text.
- Live regions are throttled: countdowns do not announce per second; status check results announce the new state word.

## 4. Colour, contrast, and non-colour cues

- Body/essential text ≥ 4.5:1, large text ≥ 3:1, UI component boundaries/focus ≥ 3:1 against adjacent colours (semantic tokens in `01` are chosen to meet this; final palette approval must re-verify — PD check in `12`).
- Meaning never by colour alone: seat states (icon+pattern+words, `01` §1.2), status pills (icon+word), variance (figure+“variance” word), errors (icon+text+linkage), read-only (lock+words).
- Colour-vision safety: teal primary vs amber warning vs red destructive are distinguished also by position/icon/label; seat Available vs Unavailable differs by hatch/✕ + label, not hue.
- Forced-colors mode: borders/focus/text must remain perceivable (system-color adaptation requirement for implementation; design forbids background-image-only meaning — seat hatching must have a forced-colors fallback via border/text).

## 5. Motion, timing, and input modalities

- `prefers-reduced-motion`: spinners become static text + progressbar semantics; countdown pulse removed; no animated map transitions.
- Timeouts are generous and announced: hold expiry is a *task* deadline owned by the server — UI warnings at approved display thresholds (`09` §7) + recovery path are the accommodation; no CAPTCHA-like timed puzzles are designed (none approved).
- Touch + pointer + keyboard parity: every hover-only affordance (tooltips) has a focus/tap equivalent showing the same text; seat selection works identically by tap, click, Space/Enter.
- Voice control friendliness: accessible names are short actionable phrases (“Hold selected seats”, “12B Available”) — implementation must keep names matching visible labels.

## 6. Localization and conformance honesty

- Copy/formatting externalized (en/bn, numerals, currency, business TZ — O-11/A-11): layouts must survive ~30% string expansion (German-style stress is a useful proxy even though bn/en are the targets), RTL is **not** asserted (no RTL requirement in sources — do not design for it, do not preclude it by hardcoding left-only icon logic beyond layout mirrors the framework provides).
- Conformance *target* (e.g. a WCAG level) is not stated in approved sources beyond NFR-10/FR-054 baseline language (Stage 03 §3.7: “Formal conformance target remains open”). Stage 05 therefore specifies the baseline behaviours above and logs the target as UIX-08 in `12` — it must not claim “WCAG AA compliant” in product copy.

## 7. Responsive/accessibility acceptance checks (design-level)

1. Every screen in `03` is completable by keyboard alone, including PUB-03/CTR-05 seat selection and ADM-10 pair entry (grid cells labelled).
2. Seat states, statuses, variance, errors, and read-only mode are all identifiable with colour disabled.
3. At 360px wide and 200% text zoom: fare total, hold countdown, Pay/Hold action, and PNR remain visible/reachable on PUB-03…07.
4. Screen-reader walkthrough of F-01 (happy path), F-02 (conflict), F-03 (paid-unconfirmed), F-05 (read-only) announces the correct state words from `09` at each step.
5. Counter outage banner and locked-field notes are perceivable without colour and operable without a mouse.
