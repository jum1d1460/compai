# Goldfish Annotated Review Report

**Status:** resolved
**Resolved:** 2026-12-11 — 45 proposed fixes applied; 2 contests upheld; 0 escalations; 0 declinations.

**Target:** `specs/007-mobile-app-shell-calendar/spec.md` (lines 1–255 at review time; rewritten to 320 lines)
**Findings sources:** `review/critic_report.md` (B1–B24, M1–M24, N1–N15) and `review/intermediate_zoom_out_report.md` (Z8-1–Z8-9)
**Resolution mode:** coordinated rewrite of `spec.md`; edits are interdependent, so they are applied together rather than as isolated line patches.

## Resolution strategy

The Stage 8 report is correct that most findings are better resolved by cutting scope and stating one-line rules than by adding subsystems. Four decisions drive every proposed edit:

1. **Keep the user's explicit product requirements.** The quoted Input mandates a logo, a week strip plus monthly view, and four footer documentation entries. Nothing here removes a requested capability. The one allowed simplification is the Input's own alternative: footer documentation may be "enlaces documentados" instead of an in-app viewer, so the viewer and its overlay machinery are cut and the four entries become external links.
2. **Add only what the standard requires.** A short Problem Statement, Goals & Non-Goals, Alternatives Considered, and Risks & Mitigations are added, sized to a few lines each.
3. **State decisions instead of delegating them.** `schema_version` stays 1; one session per date; the settings store owns the interface locale; normalization never writes; drops happen at the malformed entry's own level.
4. **Document limits instead of building governance.** Retention, erase/export, and multi-writer merge are declared non-goals with named consequences, not features.

---

## Prioritized Findings & AI Suggestions

### B1 — Criteria defined relative to an undescribed system — [`egm-design`/`egm-style`/`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 15, 25, 27, 94, 145, 195, 254
- **Discrepancy Description:** Required behavior is defined as "exactly as the existing studio does", "exactly as today", "the existing status-announcement pattern", and "keep their current flows", against a system the document never describes.
- **Rationale:** A fresh engineer cannot tell which observable behavior is normative and may rebuild shipped surfaces.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. The fix is subtraction plus a named baseline, not restating shipped contracts as new requirements.
- **Proposed Edit:**
  - Location: new `### Current System Baseline` under `## Requirements`, before the FR groups.
  - Change: Add a short list naming the reused surfaces: `TopBar` target-language selector, `SyncBadge` and its five states, `formatters` locale mapping, `StatusAnnouncer`, `EmptyState`, `ErrorBanner`, `ConversationThread`, `CorrectionCard`, and the shipped `Correction` shape. State that the header reuses the selector and badge unchanged, only their position moves. Replace lines 25, 27, 94, 145, 195, 254 references to "exactly as" with either a named reused surface or an observable outcome.

### B2 — No Alternatives Considered — [`egm-design`/`egm-structural`] — Severity: High

- **Affected Scope:** whole document
- **Discrepancy Description:** The standard fails a spec that proposes a single path without documenting rejected viable designs.
- **Rationale:** History storage, navigation model, documentation delivery, and calendar presentation are load-bearing and undefended.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid and mandatory. The section can be four sentences, not an essay.
- **Proposed Edit:**
  - Location: new `## Alternatives Considered` before `## Assumptions`.
  - Change: Four bullets: (a) one growing per-language file vs per-day files vs local-only history — chosen for isolation and existing Drive path; (b) drawer vs tab bar — chosen for a single focused surface; (c) external documentation links vs in-app viewer — chosen links to avoid a translated content pipeline; (d) month grid vs reverse-chronological date list — chosen week+month because the Input requires it; the list is recorded as a rejected simpler option.

### B3 — No Risks & Mitigations and no security content — [`egm-design`/`egm-structural`] — Severity: High

- **Affected Scope:** whole document; Assumptions is not a risk register
- **Discrepancy Description:** The spec never addresses transcript exposure, irreversible pruning, growth, mixed-version clients, or concurrent writers.
- **Rationale:** The feature turns the Drive file into a verbatim transcript store.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Five single-line risks are sufficient for a single-user, single-file store.
- **Proposed Edit:**
  - Location: new `## Risks & Mitigations` after Alternatives.
  - Change: Verbatim transcripts in Drive and localStorage — accepted, local-only cache, no analytics. Mixed-version clients — accepted limit; older clients may drop history, `schema_version` stays 1 so they never reset the record. Concurrent tabs/devices — accepted single-writer limit; last write wins. Storage quota — accepted limit; cache writes may fail silently and the Drive file remains authoritative. Malformed pruning — mitigated by per-entry drops and a counted notice. OAuth popup — connection must start from a direct learner gesture.

### B4 — Session cardinality contradictory; ordering key missing — [`egm-design`/`egm-comprehension`/`egm-style`/`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 74, 91, 123, 171, 225, 242
- **Discrepancy Description:** FR-025 allows exactly one session per date, while the entity model, an edge case, and SC-007 assume many; "most recent first" has no field to order by.
- **Rationale:** Two implementers will build two persistence models.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Choose one session per date; delete the gratuitous multi-session path.
- **Proposed Edit:**
  - Location: US3 scenario 9, edge case "Same date, multiple sessions", FR-025, Key Entities, SC-007.
  - Change: Delete the multi-session edge case and the same-day ordering scenario. State in FR-025 and Key Entities: exactly one session per local date; a later turn on the same date appends to it. Replace SC-007 with a single-session turn count.

### B5 — Schema-version strategy undecided and currently destructive — [`egm-design`/`egm-zoom-out`/`egm-comprehension`] — Severity: High

- **Affected Scope:** lines 88, 168, 173, 247
- **Discrepancy Description:** The spec never says whether `schema_version` changes; the validator factory-resets on mismatch and the Drive serializer is a six-field allowlist.
- **Rationale:** Both branches can lose learner data.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Pin the additive path and the serializer change in the spec.
- **Proposed Edit:**
  - Location: FR-022, FR-027, Data Contracts, Assumptions.
  - Change: State that `schema_version` remains `1`; `sessions` is an additive field repaired through the existing `loadMemory` normalization with a `repaired_field` diagnostic for `sessions`; the Drive serializer MUST include `sessions`; older clients are an accepted limit documented in Risks.

### B6 — Migration prunes irreversibly and leaves an either/or — [`egm-design`/`egm-style`/`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 82, 88–90, 119–126, 169
- **Discrepancy Description:** FR-023 drops malformed entries with no recovery, and a bad correction may drop the turn or only the correction.
- **Rationale:** A strict rule can permanently delete reviewed content on first save.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Adopt the Stage 8 non-destructive-by-construction rule instead of a snapshot subsystem: tolerant parsing, per-entry drops, no write on load.
- **Proposed Edit:**
  - Location: FR-022, FR-023, edge case "missing or malformed correction tiers", Data Contracts migration outcome.
  - Change: State deterministic rules: unknown optional fields are ignored and preserved where possible; malformed session → drop that session; malformed turn → drop that turn; malformed correction → drop only that correction and keep the turn; every drop increments one `dropped_entries` count. State that normalization on load is read-only; the first save after a successful turn may persist the pruned record.

### B7 — Today's conversation has no owner or hydration rule — [`egm-zoom-out`/`egm-design`/`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 26, 68, 91–92, 122, 171, 179
- **Discrepancy Description:** Turns are appended to storage, but today's view is never required to render from them; reload, failed-send, and midnight behavior are undefined.
- **Rationale:** Without a rule, `plan.md` invents a reconciliation layer or two divergent histories.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. One direction of data flow is sufficient.
- **Proposed Edit:**
  - Location: new FR in "Today view" and edge cases.
  - Change: Add: "Today's view hydrates from today's stored session at mount and after a target-language change. The studio's in-session state mirrors into the session when a turn succeeds. There is no write-back from the view layer and no reconciliation." Add: a failed send is UI-only and not durable; a turn sent after local midnight switches the view to the new date's session, and the prior date is visible only in review.

### B8 — i18n test contradicts untranslated content — [`egm-style`] — Severity: High

- **Affected Scope:** lines 105, 110, 113, 196, 215
- **Discrepancy Description:** "No Spanish text remains" cannot hold while review shows learner/model Spanish and native-language explanations.
- **Rationale:** The two criteria cannot both pass.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Scope the assertion to interface-owned strings.
- **Proposed Edit:**
  - Location: US5 Independent Test and US5 scenarios 1–2.
  - Change: "No interface-owned string — label, control, empty state, tooltip, or accessible name — remains in the previous language. Learner-authored, model-authored, and correction-explanation content is shown verbatim per FR-044."

### B9 — Documentation-over-drawer state is unreachable — [`egm-style`/`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 128, 130, 143, 156, 159, 160
- **Discrepancy Description:** Documentation lives behind the modal drawer while focus is trapped, and the language control lives inside the drawer, so the stacked state cannot occur.
- **Rationale:** FR-017 and two edge cases are untestable.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Use the Input's documented-links alternative, which removes the second overlay entirely.
- **Proposed Edit:**
  - Location: US2 scenario 9, footer requirements, FR-007–FR-010, FR-017, edge cases 128 and 130, `DocumentationEntry`.
  - Change: Cut the in-app documentation viewer. Footer keeps four entries as external links: quick start, Drive setup, model configuration, and repository. All open in a new tab with `rel="noopener noreferrer"` and an accessible name stating that. Remove FR-008, FR-010, FR-017, and the two stacked-overlay edge cases. Keep the repository link requirement with the exact URL.

### M1 — Missing Problem Statement and Goals & Non-Goals — [`egm-structural`] — Severity: Medium

- **Affected Scope:** preamble, before line 11
- **Discrepancy Description:** Motivation is fragmented across five "Why this priority" paragraphs; non-goals are only inferred.
- **Rationale:** The standard requires both areas.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid; keep each to a short paragraph and a bullet list.
- **Proposed Edit:**
  - Location: after the Input, before `## User Scenarios`.
  - Change: Add `## Problem Statement` (first-turn friction and no visible practice history) and `## Goals & Non-Goals` (goals: direct today view, hidden nav, per-date review, lossless additive storage, full i18n; non-goals: URL routing, delete/export, retention, multi-device merge, in-app documentation viewer).

### M2 — `plan.md` is cited as normative but absent — [`egm-structural`/`egm-comprehension`/`egm-design`/`egm-style`] — Severity: Medium

- **Affected Scope:** lines 9, 200, 255
- **Discrepancy Description:** The spec delegates normative content to a missing file and the Input claims exact TypeScript contracts.
- **Rationale:** The document must stand alone at behavior level.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Keep field names normative in the spec and describe `plan.md` as a conformance target, not a source of truth.
- **Proposed Edit:**
  - Location: label line 9 `**Input** (verbatim, non-normative)`; rewrite line 200 and the final assumption.
  - Change: "The field names, value constraints, and relationships below are normative. TypeScript declarations produced in `plan.md` MUST conform to them; file placement and translation key names are decided there."

### M3 — No stable scenario IDs and incomplete traceability — [`egm-structural`] — Severity: Medium

- **Affected Scope:** all acceptance lists; FR groups
- **Discrepancy Description:** Scenario numbers restart per story; several FRs have no verifying scenario.
- **Rationale:** Tests cannot cite a scenario and coverage cannot be audited.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Add IDs and close the genuinely uncovered FRs after the cuts; skip the full matrix, per Stage 8.
- **Proposed Edit:**
  - Location: all `Acceptance Scenarios` lists.
  - Change: Prefix every scenario with `US<n>-<n>`. Add scenarios for documentation-link focus (none needed after the cut), active destination state (`aria-current`), default-memory empty history, review-read-only, and state announcements. Add one sentence per FR group in `plan.md` tasks to cite scenario IDs.

### M4 — Duplicate normative shapes and duplicate shipped types/renderers — [`egm-structural`/`egm-zoom-out`/`egm-style`] — Severity: Medium

- **Affected Scope:** lines 165–172, 198–230
- **Discrepancy Description:** Data Contracts and Key Entities both define the shapes; `SessionTurn` and `SessionCorrection` duplicate shipped `StudioTurn` and `Correction`; the shipped thread renderer already meets FR-035.
- **Rationale:** Two normative sources drift; two correction renderers drift.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. One shape section, reuse the shipped types and renderer.
- **Proposed Edit:**
  - Location: Data Contracts and Key Entities.
  - Change: Delete `SessionCorrection`; state that a tutor turn carries corrections of the shipped `Correction` shape (`original`, `corrected`, `tier`, `explanation`) and that `SessionTurn` mirrors the shipped studio turn (`id`, `role`, `content`, optional `corrections`). State that review mode reuses `ConversationThread` and `CorrectionCard` read-only. Keep Key Entities as prose without restating fields; delete the duplicate field list.

### M5 — No concurrency rule; whole-record overwrite — [`egm-design`] — Severity: Medium

- **Affected Scope:** lines 94, 173, 247
- **Discrepancy Description:** Drive uploads carry no ETag; two writers replace each other.
- **Rationale:** Concurrent use silently loses a day of transcript.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid risk; a merge layer is out of scope. Document the limit and add a cheap guard.
- **Proposed Edit:**
  - Location: Risks & Mitigations and Assumptions.
  - Change: "Multi-tab and multi-device editing is a single-writer, last-write-wins accepted limit in this release; there is no merge." Require a warning when a second tab is detected only if it costs no new storage, otherwise omit the guard.

### M6 — Backup and restore for legacy and new files undefined — [`egm-design`] — Severity: Medium

- **Affected Scope:** line 173, line 247
- **Discrepancy Description:** FR-027 says history travels through backup, but legacy backups lack `sessions` and no restoration behavior is specified.
- **Rationale:** Restoring a pre-007 backup could silently discard history or fail.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid gap. The reviewer's "incompatible" premise is overstated — `memoryBackup` does not require `sessions` — but the behavior is unspecified.
- **Proposed Edit:**
  - Location: FR-027 and a new scenario in US4.
  - Change: "A pre-007 backup restores successfully with `sessions: []` and a repairable-field diagnostic. A post-007 backup includes `sessions` and restores them unchanged. Backup validation MUST NOT require `sessions`."

### M7 — Unbounded history, silent cache failure — [`egm-design`/`egm-zoom-out`/`egm-structural`] — Severity: Medium

- **Affected Scope:** lines 132–133, 165–167, 209, 242
- **Discrepancy Description:** No cap or retention; `memoryCache.write` swallows quota errors.
- **Rationale:** Offline review can silently stop persisting.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid; retention is a non-goal for v1, but the UI must not claim durability it does not have.
- **Proposed Edit:**
  - Location: Risks & Mitigations, Assumptions, edge case "Disabled or unavailable Drive".
  - Change: State: no cap or pruning in this release; the Drive file is authoritative; the local cache is best-effort and its failure is not surfaced. Remove wording that presents offline cache as guaranteed durable.

### M8 — Persistence of failed/retried send undefined — [`egm-design`/`egm-zoom-out`/`egm-style`] — Severity: Medium

- **Affected Scope:** lines 26–28, 92, 171, 206–210, 251
- **Discrepancy Description:** "Turn succeeds" is never defined; retry duplication and learner-only turns are unspecified.
- **Rationale:** Failure is the most common real path.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Define success and retry identity.
- **Proposed Edit:**
  - Location: new FR in session history, edge case, US1 scenario 5.
  - Change: "A turn succeeds when the reply is a 2xx response, parses as the expected schema, and contains a non-empty tutor reply; corrections may be zero or more. A failed send persists nothing and remains UI-only; retry reuses the same turn id and MUST NOT append a duplicate learner turn."

### M9 — Interface-locale authority undefined — [`egm-design`] — Severity: Medium

- **Affected Scope:** lines 47, 101–113, 188, 192–193, 121
- **Discrepancy Description:** `ui_locale` exists in the memory record and also drives the shell; the spec never names the authority.
- **Rationale:** "All strings resolve" is untestable across a target switch.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. The shipped settings store is the only writer of interface locale; memory `ui_locale` is a loaded field.
- **Proposed Edit:**
  - Location: new FR in i18n, Assumptions.
  - Change: "The interface locale is owned by the settings store and applied through `i18next.changeLanguage`. The memory record's `ui_locale` is read during load and repaired when invalid; it is not a second authority. Changing the interface locale MUST NOT write to the Drive memory file."

### M10 — No learner control over stored transcripts — [`egm-design`] — Severity: Medium

- **Affected Scope:** requirements
- **Discrepancy Description:** Creation, append, validation, and storage are specified; deletion and export are not.
- **Rationale:** Ownership without erasure is a product and privacy gap.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid gap, but a delete/export feature is outside this feature's scope. Declare it explicitly and record the consequence.
- **Proposed Edit:**
  - Location: Goals & Non-Goals and Risks & Mitigations.
  - Change: "Delete, export, and clear-history are non-goals for this release; transcripts persist until the learner edits or replaces the Drive file." Add to Risks: shared-device exposure is accepted and documented.

### M11 — Focus trap and focus return contradict; stacking undefined — [`egm-design`/`egm-zoom-out`] — Severity: Medium

- **Affected Scope:** lines 44–50, 155–160
- **Discrepancy Description:** The background must be unreachable, including the menu button that must receive returned focus; three surfaces share no stacking model.
- **Rationale:** Implementers must choose between invalid focus return and a broken trap.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Exclude the trigger from the trapped region and define one focus-return rule. Cutting the docs overlay removes stacking.
- **Proposed Edit:**
  - Location: FR-012, FR-015, FR-016, FR-017.
  - Change: "While the drawer is open, `inert` applies to everything except the drawer and its trigger button; the trigger remains reachable and receives focus on close. Escape, outside click, and destination choice each return focus to the trigger." Delete FR-017.

### M12 — Documentation content workstream unplanned — [`egm-design`/`egm-zoom-out`/`egm-style`] — Severity: Medium

- **Affected Scope:** lines 49–50, 147–148, 192, 252
- **Discrepancy Description:** Three translated articles × two locales with no owner, budget, or quality bar; repo docs may also back them.
- **Rationale:** Six maintained prose bodies subject to parity is a hidden project.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. The Input permits documented links, so cut the translated prose.
- **Proposed Edit:**
  - Location: US2, footer FRs, FR-040, Assumptions.
  - Change: Footer entries link to repository documentation in a new tab; only the link labels and accessible names are translated. Delete all in-app article requirements and the "repo docs may back the viewer" assumption.

### M13 — Local date semantics invite an off-by-one — [`egm-design`/`egm-zoom-out`/`egm-style`] — Severity: Medium

- **Affected Scope:** lines 122, 124, 194, 204, 250
- **Discrepancy Description:** A bare `YYYY-MM-DD` parses as UTC midnight and renders as the previous day west of UTC; no timezone is stored.
- **Rationale:** The calendar's core claim becomes unreliable.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Define local-component parsing and the injected clock.
- **Proposed Edit:**
  - Location: FR-042, Assumptions, new edge case.
  - Change: "Session dates are parsed into local calendar components, never via UTC `Date` parsing. Session dates are fixed data and are not re-interpreted when the learner changes time zone. Calendar and session-date logic accept the injected clock/time zone already threaded through the shell."

### M14 — Header, week strip, footer cannot all hold at 320 px — [`egm-design`/`egm-style`/`egm-structural`] — Severity: Medium

- **Affected Scope:** lines 15, 24, 52, 142, 146, 147, 179, 181, 243
- **Discrepancy Description:** Four controls plus logo and name, 44×44 targets, translated labels, a week strip, and a footer, with no degradation order.
- **Rationale:** An implementer must silently drop one requirement.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Define "narrow" and the order in which labels collapse.
- **Proposed Edit:**
  - Location: FR-006, US2 scenario 11, SC-008.
  - Change: "Narrow means viewports at or below 480 CSS pixels; 320 pixels is the minimum tested width. On narrow screens the Drive pill collapses to icon plus accessible name, then the application name hides, then the target-language selector shows its code only. Controls keep 44×44 targets and the header never scrolls horizontally."

### M15 — Several success criteria are unfalsifiable — [`egm-design`/`egm-style`/`egm-structural`] — Severity: Medium

- **Affected Scope:** lines 88, 124, 129, 133, 145, 183, 220, 236–242
- **Discrepancy Description:** "Byte-for-byte equivalent in meaning", "rel-noopener-safe", "when appropriate", "accurate", "responsive", "without freezing", and interaction counts that include typing or reading.
- **Rationale:** Criteria that cannot fail will be reinterpreted during TDD.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Replace each with one deterministic outcome.
- **Proposed Edit:**
  - Location: US4 scenario 1, SC-001–SC-008, FR-005, FR-009, FR-034.
  - Change: Use "unchanged in value and type after normalization; serialization order may differ"; `target="_blank" rel="noopener noreferrer"`; enumerate Drive states requiring an action (error, local-only); "the set of marked dates equals the set of dates with sessions in the displayed month"; SC-001 counts activations only with the composer autofocused; SC-003 states current-week one activation, other past days at most three; SC-007 gives a one-second render bound for 200 turns.

### M16 — Drawer behavior on language change and destination choice untestable — [`egm-style`/`egm-comprehension`] — Severity: Medium

- **Affected Scope:** lines 34, 44, 129, 156
- **Discrepancy Description:** "Closes or remains consistent" admits two outcomes; the interface-language selector is listed as a destination without a close rule.
- **Rationale:** No test can assert "or".
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Choose one outcome for each.
- **Proposed Edit:**
  - Location: US2, FR-013–FR-015, edge case.
  - Change: "The drawer contains four navigation destinations plus a separate interface-language selector. Choosing a destination closes the drawer. Changing the interface language keeps the drawer open, re-renders it, and retains focus on the selector."

### M17 — Dual calendar modes and undefined week start — [`egm-zoom-out`/`egm-style`] — Severity: Medium

- **Affected Scope:** lines 66–67, 181–183, 238
- **Discrepancy Description:** The strip and monthly view are two control sets; SC-003 assumes the monthly view; week start is undefined.
- **Rationale:** Tests are locale-dependent and the success criterion contradicts the default state.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Partially contest Stage 8: the Input explicitly requires a quick weekly view plus a monthly dropdown, so the calendar stays. Define one week-start rule and align SC-003.
- **Proposed Edit:**
  - Location: FR-032–FR-034, US3 scenarios 1–2, SC-003.
  - Change: "The week strip is exactly seven consecutive days containing today and starts on Monday. The monthly view opens on the current month and supports previous/next navigation. SC-003: a current-week day is one activation; any other past day is at most three (expand, move month, select)."

### M18 — Scope welded together; every story P1 — [`egm-zoom-out`/`egm-structural`/`egm-design`] — Severity: Medium

- **Affected Scope:** lines 13, 32, 56, 78, 99; FR-001; FR-007–FR-010
- **Discrepancy Description:** Three shippable features are in one document and every story is P1.
- **Rationale:** No staged release path; the priority field carries no information.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid, with one exception: the logo is an explicit Input requirement and stays. Shell/nav moves to P2; documentation viewer is cut.
- **Proposed Edit:**
  - Location: story priorities; FR-001.
  - Change: US1 (today), US3 (review), US4 (persistence), US5 (i18n) remain P1. US2 (shell/nav) becomes P2. Keep the logo as one simplified FR in US2; delete the "when used alone" branch.

### M19 — Migrating navigation leaves tab ARIA orphaned — [`egm-zoom-out`] — Severity: Medium

- **Affected Scope:** lines 156–161, 248
- **Discrepancy Description:** AppShell panels reference `tab-*` labels that will no longer exist.
- **Rationale:** The assumption that work areas keep their behavior is false for assistive technology.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Replace tab semantics with a labelled region and `aria-current` links.
- **Proposed Edit:**
  - Location: FR-018, Assumptions.
  - Change: "The active destination carries `aria-current="page"`. Work areas render as one labelled region with a heading; the tablist/tabpanel roles are removed." Add the same statement to the "four work areas" assumption.

### M20 — `validateAndMigrateMemory` reintroduced in the Input — [`egm-zoom-out`] — Severity: Medium

- **Affected Scope:** line 9
- **Discrepancy Description:** The symbol does not exist and was rejected by Features 003 and 004.
- **Rationale:** `plan.md` may reintroduce a third name for the same call.
- **AI Suggestion:** CONTEST
- **Justification:** The Input is a verbatim quotation of the user's request and MUST NOT be rewritten; altering a quoted requirement falsifies the record. The body already says "the migration routine". The correct fix is a non-normative label plus the real name in the body.
- **Proposed Edit:**
  - Location: line 9 label; FR-022.
  - Change: Label the Input "verbatim, non-normative". In FR-022 use "the existing `loadMemory` normalization path". No edit to the quoted text.

### M21 — Correction cardinality and tier naming ambiguous — [`egm-style`/`egm-zoom-out`] — Severity: Medium

- **Affected Scope:** lines 26, 68, 166–167, 214
- **Discrepancy Description:** "Zero-or-more corrections with their three tiers" conflates count with tiers; prose "domain precision" differs from `domain_precision`.
- **Rationale:** Tests cannot assert a count or a literal.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Define count and reuse the shipped tier literals.
- **Proposed Edit:**
  - Location: FR-020–FR-021, Data Contracts.
  - Change: "A tutor turn carries zero or more corrections; each correction carries exactly one tier from `grammar`, `naturalness`, `domain_precision`." Use the literal in data-facing text and "domain precision" only in prose.

### M22 — Review-reset scenario conflates reload and in-app navigation — [`egm-style`] — Severity: Medium

- **Affected Scope:** lines 71, 249
- **Discrepancy Description:** Reload and switch-away-and-return are different triggers with one Then-clause.
- **Rationale:** The outcomes can differ.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Split the scenario and state the view-switch behavior.
- **Proposed Edit:**
  - Location: US3 scenario 6, Assumptions.
  - Change: "On reload, the application opens on today's session. When the learner opens another destination and returns to Today's Session, the review selection is cleared and today is shown."

### M23 — Logo has an unreachable standalone state — [`egm-style`/`egm-zoom-out`] — Severity: Medium

- **Affected Scope:** line 141
- **Discrepancy Description:** The logo always appears beside the application name; the standalone branch has no surface.
- **Rationale:** An untestable branch.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Keep the logo (Input requirement) and delete the branch.
- **Proposed Edit:**
  - Location: FR-001.
  - Change: "The product MUST render its own inline vector mark next to the translated application name. The mark is decorative and MUST be hidden from assistive technology; the adjacent text supplies the accessible name."

### M24 — Repository destination unidentified — [`egm-style`] — Severity: Medium

- **Affected Scope:** line 253
- **Discrepancy Description:** No URL or configuration source for the footer repository link.
- **Rationale:** A test cannot assert the destination.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. The repository URL is available from the Git remote.
- **Proposed Edit:**
  - Location: FR-009 and Assumptions.
  - Change: Use `https://github.com/jum1d1460/compai` as the canonical repository destination; define it once as a configuration constant in `plan.md` and require the footer link to use it.

### N1 — Terminology drift — Severity: Low

- **Affected Scope:** lines 15, 72, 88, 94, 119, 166, 168, 194, 208, 212, 217, 220, 229, 248
- **Discrepancy Description:** compa/tutor/model; notice/diagnostic; model setup/configuration; history/sessions; current date/current-date; behaviour/behavior; labelled/labeled.
- **Rationale:** Cross-references and translation keys become ambiguous.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Cheap and improves test naming.
- **Proposed Edit:**
  - Change: Define "compa" once as the tutor persona; use "compa reply" in prose and `compa` as the stored role; use "diagnostic" for the data-layer result and "notice" for the translated message; use "session history" for the collection and `sessions` for the field; standardize US English; use "current-date label"; use "model configuration".

### N2 — Identifier contracts inconsistent — Severity: Low

- **Affected Scope:** lines 172, 207, 165
- **Discrepancy Description:** Turn `id` is normative without a duplicate rule; FR-026 restates uniqueness twice.
- **Rationale:** Another invariant to validate and migrate.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid; keep ids but state their purpose.
- **Proposed Edit:**
  - Change: "Turn ids exist for stable rendering keys and retry identity; they are unique inside a session. Session ids are unique inside a language record and MUST be collision-resistant across devices (not sequential)." Reduce FR-026 to one sentence.

### N3 — Entity fields and orphan entities — Severity: Low

- **Affected Scope:** lines 192, 229–230
- **Discrepancy Description:** DocumentationEntry duplicates its accessible name; CalendarDay and DocumentationEntry have no FR IDs; "tooltip" appears only once.
- **Rationale:** Entities without requirements have no verification path.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid after the docs cut; only CalendarDay remains.
- **Proposed Edit:**
  - Change: Delete `DocumentationEntry`. Keep `CalendarDay` and attach it to FR-032–FR-034. Remove "tooltip" from FR-040 unless a tooltip requirement is added.

### N4 — Edge-case overlap and non-falsifiable case — Severity: Low

- **Affected Scope:** lines 121, 129
- **Discrepancy Description:** Two entries cover target-language change; one admits two outcomes.
- **Rationale:** Duplicate maintenance and an untestable case.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid; the drawer case is removed by M16's rule anyway.
- **Proposed Edit:**
  - Change: Keep one target-language-change edge case that states: the drawer is closed (it cannot be open while the header selector is used), the calendar resets to today, and the review selection is discarded.

### N5 — Formatting inconsistencies — Severity: Low

- **Affected Scope:** H4 requirement groups; horizontal rules; Requirements sub-levels
- **Discrepancy Description:** Sentence-case H4s among Title-Case headings; rules only between stories; mixed H4 and bold-bullet enumeration.
- **Rationale:** Visual inconsistency and harder section extraction.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Cheap in a rewrite.
- **Proposed Edit:**
  - Change: Title-case all H3/H4 headings; remove horizontal rules except between user stories; use H3 for each requirement group and bold bullets within.

### N6 — Mixed-language structure — Severity: Low

- **Affected Scope:** lines 9, 13–99
- **Discrepancy Description:** Spanish story titles inside English prose; a large Spanish Input paragraph.
- **Rationale:** Grep and review consistency.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid; the Input stays verbatim but is labeled.
- **Proposed Edit:**
  - Change: Translate story titles to English. Keep the Input verbatim with the non-normative label.

### N7 — Metaphorical persistence language — Severity: Low

- **Affected Scope:** lines 173, 225
- **Discrepancy Description:** "MUST travel through" and "Owns an identifier".
- **Rationale:** Weakens precise requirements.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Direct wording is clearer.
- **Proposed Edit:**
  - Change: "MUST be persisted, cached, backed up, and restored through the existing paths"; "Contains an identifier, a calendar date, and an ordered set of turns."

### N8 — FR-003 implies header elements appear after opening — Severity: Low

- **Affected Scope:** line 143
- **Discrepancy Description:** "until the menu is opened" suggests the nav may appear in the header afterward.
- **Rationale:** The listed controls live in the drawer.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** One-sentence correction.
- **Proposed Edit:**
  - Change: "The header MUST NOT contain any navigation list or interface-language control."

### N9 — FR-012 agency ambiguous — Severity: Low

- **Affected Scope:** line 155
- **Discrepancy Description:** Grammatically the button exposes the drawer's name.
- **Rationale:** Two different accessible-name obligations.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Split the clauses.
- **Proposed Edit:**
  - Change: "The button MUST expose its expanded state; the drawer MUST expose an accessible name."

### N10 — "Active state" has no ARIA mechanism — Severity: Low

- **Affected Scope:** line 161
- **Discrepancy Description:** Could be `aria-current`, `aria-selected`, or a class.
- **Rationale:** Implementation and test need one contract.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Covered by M19; state the literal.
- **Proposed Edit:**
  - Change: "The active destination MUST carry `aria-current="page"`."

### N11 — FR-028 duplicates the factory/migration rule — Severity: Low

- **Affected Scope:** line 174
- **Discrepancy Description:** Default-memory empty history is implied by FR-022 and the factory.
- **Rationale:** Redundant requirement.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Fold into the data section.
- **Proposed Edit:**
  - Change: Delete FR-028 and add "New records start with `sessions: []`" to the Data Contracts CompAIMemory bullet.

### N12 — Success-criteria wording mixes coverage and bounds — Severity: Low

- **Affected Scope:** lines 237–240
- **Discrepancy Description:** "100% of … in at most two interactions" mixes a set count with a per-item bound.
- **Rationale:** Ambiguous measurement.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Use "all" and one metric per criterion.
- **Proposed Edit:**
  - Change: "All navigation destinations are reachable in at most two activations"; "The parity check reports zero missing keys".

### N13 — Correction explanations frozen without a locale tag — Severity: Low

- **Affected Scope:** lines 211–215
- **Discrepancy Description:** If `native_language` changes, review shows stale-language explanations.
- **Rationale:** No way to identify or refresh historical copy.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid; storing a locale tag is cheap and avoids ambiguity.
- **Proposed Edit:**
  - Change: Add optional `explanation_locale` to correction storage; when absent, treat the explanation as immutable historical copy and do not re-translate.

### N14 — Drive connect inside an overlay risks popup blocking — Severity: Low

- **Affected Scope:** lines 145, 148
- **Discrepancy Description:** Connection may be initiated behind an overlay or after an await.
- **Rationale:** Popup blockers can break the OAuth gesture chain.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** One-line gesture requirement is sufficient.
- **Proposed Edit:**
  - Change: "Google authorization MUST be initiated directly by a learner activation with no intervening asynchronous step before the token request."

### N15 — Input promises contracts the body defers — Severity: Low

- **Affected Scope:** lines 9, 200, 255
- **Discrepancy Description:** "Incluye contratos TypeScript exactos" vs conceptual shapes.
- **Rationale:** Normative status is unclear.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Label plus a one-line note resolves it without editing the quote.
- **Proposed Edit:**
  - Change: Keep the quote; add directly below: "The quoted Input is recorded verbatim and is non-normative. Normative contracts are the field shapes in Data Contracts; TypeScript declarations are produced in `plan.md`."

### Z8-1 — Governance mitigations would add four subsystems — [`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 82, 132–133, 173, 245–255
- **Discrepancy Description:** The B3/M5/M7/M10 fixes as written add retention, delete/export, merge, and quota-error UI.
- **Rationale:** None is needed for the root problem.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Apply as accepted limits, not features.
- **Proposed Edit:**
  - Location: Goals & Non-Goals and Risks.
  - Change: Add the four limits verbatim: append-only, no cap, no delete/export, single-writer.

### Z8-2 — Documentation repair preserves the machinery — [`egm-zoom-out`] — Severity: High

- **Affected Scope:** lines 34, 49–50, 128–130, 147–148, 160, 192, 229
- **Discrepancy Description:** Moving docs into the drawer or main area keeps six translated articles and a second overlay.
- **Rationale:** The Input allows documented links, which removes the machinery.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid. Adopt link-only footer.
- **Proposed Edit:**
  - Location: US2 and footer requirements.
  - Change: Remove the viewer; keep four external links with translated labels.

### Z8-7 — Replace the calendar with a date list — [`egm-zoom-out`] — Severity: Medium

- **Affected Scope:** lines 58, 66–67, 74, 181–183, 230, 238, 243
- **Discrepancy Description:** The report proposes a reverse-chronological list instead of a grid.
- **Rationale:** Fewer modes and no week-start rule.
- **AI Suggestion:** CONTEST
- **Justification:** The quoted Input explicitly requires "un calendario compacto (vista semanal rápida + desplegable mensual)". Dropping the calendar removes a requested capability and is a scope decision for the user, not a review repair. The simpler date list is recorded as a rejected alternative in `## Alternatives Considered`.
- **Proposed Edit:**
  - Location: Alternatives Considered.
  - Change: Record the date list as rejected; keep the week strip plus monthly view with a Monday week start.

### Z8-9 — Findings as written add machinery in eight places — [`egm-zoom-out`] — Severity: High

- **Affected Scope:** document-wide
- **Discrepancy Description:** Literal compliance doubles the document.
- **Rationale:** Every mitigation must be paid for by a deletion.
- **AI Suggestion:** PROPOSE FIX
- **Justification:** Valid constraint on this resolution. The rewrite deletes the docs viewer, multi-session path, duplicate shape section, standalone logo branch, and FR-028, and adds only the hydration sentence and the schema/serializer statement.
- **Proposed Edit:**
  - Change: Apply the cuts listed in the Application Plan; do not add retention, erase, merge, snapshot, traceability matrix, or defect-matrix table.

---

## Application Plan

The applied rewrite keeps the template order and makes these structural changes:

1. Add `## Problem Statement` and `## Goals & Non-Goals` after the Input.
2. Add `### Current System Baseline` at the top of `## Requirements`.
3. Keep five user stories, with priorities P1, P2, P1, P1, P1; add `US<n>-<n>` scenario IDs; translate titles to English.
4. Rewrite edge cases to remove duplicates, unreachable states, and either/or outcomes.
5. Rewrite and renumber FRs after the deletions (shell, nav, data, today/review, i18n), adding the hydration, locale-authority, backup, success-definition, date-anchor, and degradation-order requirements.
6. Keep one self-contained `### Data Contracts`; delete the duplicate field list in Key Entities.
7. Add `## Alternatives Considered` (four bullets) and `## Risks & Mitigations` (six bullets) before `## Assumptions`.
8. Rewrite success criteria to be falsifiable; remove the 20-session fixture and the reading interaction.
9. Update Assumptions with the accepted limits, the canonical repository URL, and the non-normative plan reference.

**Expected resolution counts:** 45 proposed fixes, 2 contests, 0 escalations, 0 declinations.
