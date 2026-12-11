# Intermediate Zoom-Out Review — Feature 007: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Stage**: 8 (Intermediate Zoom Out, post-comprehension, post-critic)
**Target**: `specs/007-mobile-app-shell-calendar/spec.md` (full file, lines 1–255)
**Standard**: `zoom-out-standard.md` (reviewer read the repo copy; byte-identical to the bundle copy)
**Context**: Stage 5 zoom-out, Stage 6 comprehension, and Stage 7 critic reports. Prior findings are taken as read and are not repeated.

**Verdict:** This document no longer has a *specification* problem; it has a *remediation* problem. The three prior reviews are individually defensible, but their combined "required changes" would roughly double the document (Problem Statement, Goals & Non-Goals, Alternatives Considered, Risks & Mitigations, traceability matrix, defect matrix, hydration/source-of-truth layer) and, more importantly, would add five subsystems that are not in the root problem: retention/pruning, delete/export/clear-history UI, multi-writer conflict merge, migration snapshot-and-recovery, and a translated documentation content pipeline. That is category error, not rigor: the irreducible feature is "append one array to an existing per-language JSON file, render past days read-only, and stop showing a tab bar to a phone." The findings should be applied as **cuts and one-line rules**, not as new sections and new machinery. Applied that way — dropping the documentation viewer, the logo, multi-session-per-date, dual calendar modes, the governance features, and the snapshot — the spec returns to roughly its current length, keeps exactly one new accessibility obligation and one new persistence field, and becomes shippable as a single story. The failure mode to guard against at this stage is an author who complies with all 24 MAJORs and ships a 450-line spec for a 120-line feature.

---

## BLOCKER

### Z8-1 — The B3/M5/M7/M10 mitigation set is a data-governance subsystem, not a mitigations section
**Affected scope:** lines 82, 132–133, 173, 245–255; and the critic's M10 ("add delete-day, delete-session, and clear-history actions"), M5 ("require a merge-by-id rule on load or … single-writer guard"), M7 ("define a retention/size policy … surface cache-write failure as a translated notice").

Each of these is a feature with its own UI surface, translation keys, test file, and privacy review: a retention cap needs a policy object and a pruning trigger; delete/export needs per-day affordances inside review mode *and* confirmation flows; conflict merge needs per-record identity reconciliation across devices; quota handling needs error classification the app does not have. None of them is required for a learner to see yesterday's practice, and all of them are additive to a document already flagged as over-bundled at line 13/32/56/78/99.

**Simplicity rationale:** the standard's YAGNI clause rejects exactly this — building storage governance for speculative requirements (multi-device editing, erasure requests, growth beyond a single learner's file). The correct application of all four findings is one line, not four features: *"History is append-only in this release. There is no cap, no delete/export/clear-history, and a single-writer assumption; the Drive file is the only durable copy and the local cache is explicitly not durable."* That simultaneously resolves the durable-store-vs-cache contradiction at lines 82/132, converts M5/M7/M10 from MAJORs into an accepted-limits sentence, and deletes the proposed cache-failure notice UI (which would be a new surface — and a new parity key — for a cache the spec already says is not the source of truth).

### Z8-2 — The documentation repair preserves the machinery instead of removing it
**Affected scope:** lines 34, 49–50, 101, 128–130, 147–148, 150, 160, 192, 229, 252.

B9, M12, and the Stage 5 report all offer the same shape of fix: *move* documentation into the drawer, or *add* a help destination in the main content area. Both keep everything that makes this the heaviest part of the feature: three articles × two locales (six translated prose bodies subject to the parity test), a second overlay, Escape precedence (FR-017), focus return across two surfaces (FR-010), a `DocumentationEntry` entity, and a content workstream with no owner or length budget — while the Assumptions at 252 still say repo docs "may" back the viewer, i.e. two maintained copies.

**Simplicity rationale:** the root problem for a footer is "give me a way to find setup help," which an external link already solves. Cut the footer documentation viewer and the three articles from 007; keep at most the single repository anchor (FR-009, one `rel` attribute, one translated accessible name) or cut the footer entirely to a follow-up. That deletes FR-007/FR-008/FR-010/FR-017, three edge cases (128–130), `DocumentationEntry` (229), the docs half of SC-004 and US5, and roughly a third of the new i18n surface — versus relocating the same machinery behind a drawer.

---

## MAJOR

### Z8-3 — M3's traceability matrix is process machinery sized to the document it is about to shrink
**Affected scope:** all acceptance scenario lists (21–28, 40–52, 64–74, 86–95, 107–113), FR groups 139–196.

A requirement→scenario matrix over 44 FRs is defensible for a frozen spec. Here it would be built against a requirement set that the same review recommends deleting (FR-001, FR-004/005 bodies, FR-008/010/017, FR-028, the multi-session rules at 91/123/225). The half-day of maintenance it demands buys traceability for identifiers that will not exist next revision.

**Simplicity rationale:** do the cheap half first — stable `US<n>-<n>` IDs and a sentence closing the four or five genuinely uncovered FRs — and build the matrix (if the standard demands it) *after* the cuts, over the surviving ~30 FRs. Sequencing, not abolition.

### Z8-4 — B1's remediation ("restate each borrowed contract as observable behavior") re-creates the duplication Z3/M4 flag
**Affected scope:** lines 144, 145, 170, 194 (and the critic's B1 example remedy).

The complaint against this document is that it (a) defines behavior by reference to an undescribed system and (b) re-specifies shipped surfaces as new work. Restating each borrowed contract as a new normative requirement fixes (a) and worsens (b): FR-004 becomes three paragraphs re-describing preset validation, custom-code entry, and error messaging that already ship.

**Simplicity rationale:** the cheaper repair is subtraction plus a relocation statement. Delete the FR bodies for the relocated selector and sync pill; add one line — *"the header reuses the existing `TopBar` target-language selector and `SyncBadge` unchanged; only their position moves"* — and one line for date helpers ("weekday/month formatting extends the existing `formatters` module"). Net result: −2 FRs, −0 new described behavior, and the reader still knows what is normative (existing code) and what is new (position).

### Z8-5 — B7's hydration rule will be read as a licence for a state-ownership refactor unless it is explicitly capped
**Affected scope:** lines 26, 68, 91–92, 122, 171, 179.

"Stored session is the single source of truth for today's thread" is the right call and one sentence of spec. It is also, in a codebase where the thread currently lives in hook state, an invitation to `plan.md` to build a two-way sync layer, an optimistic-write path, and a reconciliation step — precisely the architecture the Stage 5 report warned about at line 24.

**Simplicity rationale:** pin the minimal data flow in the same sentence, so the interface cannot grow: *one direction only* — today's view hydrates from today's stored session at mount and on target-language change; the studio's in-session state is mirrored into `sessions` when a turn succeeds; no reconciliation, no merge, no write-back from the view layer, because there is one writer. State also that a failed send is UI-only and non-durable (resolving line 92 in one clause, not a requirement).

### Z8-6 — B6's "preserved pre-migration copy or read-only degraded mode" is a recovery subsystem for data that is new and already unreadable
**Affected scope:** lines 88–90, 119, 124, 169 (FR-023).

A snapshot-before-migration plus a degraded read-only mode means: a copy path in the Drive layer, a restore affordance, a UI state with its own translations, and a test suite for the recovery flow — all to protect `sessions`, a field that does not exist in any current file and whose only at-risk contents are entries the validator has already judged malformed.

**Simplicity rationale:** make migration non-destructive by construction instead. Two rules replace the entire mechanism: (1) normalization on load never writes; (2) one deterministic drop rule at the malformed entry's own level — bad session → drop session, bad turn → drop turn, bad correction → drop *only that correction* and keep the turn — with the count in the existing dropped-entries notice. That is a single sentence, closes the "dropped or omitted" disjunction at line 124, needs no snapshot, no quarantine, no second mode, and reuses the diagnostics already named for reuse.

### Z8-7 — Collapsing the calendar to "one compact month grid" simplifies the wrong axis
**Affected scope:** lines 58, 66–67, 74, 181–183, 230, 238, 243.

The grid keeps every cost the reviewers identified and adds one: a 7-column grid still needs a week-start rule (the Spanish-Monday / English-Sunday divergence flagged under M17), still needs focusable day cells with full formatted labels at 320 px, still needs prev/next month state, still needs today-not-by-colour-alone, and still needs the `CalendarDay` entity. Removing the *expansion toggle* removes one boolean, not the complexity.

**Simplicity rationale:** for v1, "find a past day" is satisfied by a reverse-chronological list of practiced dates (formatted date + turn count), grouped under month headers, with today pinned first. It renders the same `sessions` array, has no week-start question, no grid at 320 px, no cell-level keyboard model, and no mode. Keep the grid as the P2 upgrade, which is exactly how the logo and footer should be treated; then SC-003/SC-008/FR-032–034 and the `CalendarDay` entity simplify or disappear rather than being reworded.

### Z8-8 — B7's hydration rule introduces a date-rollover view question that no current requirement answers
**Affected scope:** lines 122 (midnight edge), 171 (FR-025), 178 (FR-029), 250.

Once today's view renders from the stored session, a learner who opens the app at 23:58 with today's thread on screen and sends at 00:01 causes FR-025 to open/appending a session for the *new* date while the visible view is still the previous date's content. The current midnight edge case only says a new session is started "even if the previous conversation is still on screen" — it does not say the screen changes. Neither the zoom-out nor the critic report resolves this, because it only becomes reachable once hydration is mandated.

**Simplicity rationale:** one clause, no new concept: "when a sent turn crosses local midnight, the view switches to the new date's session; the prior date's turns remain visible only in review." This is the kind of second-order detail the zoom-out standard wants stated as an observable rule rather than discovered in `plan.md` as a reconciliation branch.

### Z8-9 — The net effect of the findings as written is new machinery in eight places
**Affected scope:** document-wide.

Applied literally, the three reports add: a state-ownership/hydration layer, a migration snapshot mode, a retention/pruning policy, a delete/export surface, a conflict-merge rule, a translated documentation pipeline, a second overlay with stacking semantics, a traceability matrix, and a defect matrix. The root problem at lines 15, 34, 58, 80 appears in none of them.

**Simplicity rationale:** treat the findings as a budget. Every acceptance of a mitigation should be paid for by a deletion. The deletions available on the table right now — documentation viewer (34, 49–50, 128–130, 148–150, 160, 192, 229, 252), custom logo (141), multi-session-per-date rules (74, 123, 225), calendar mode toggle (67, 181), duplicate data-contract section (198–221 vs 223–230), FR-028 (174), and the governance features above — are more than sufficient to fund the two things that genuinely must be added: the hydration sentence and the `schema_version`-stays-1 / serializer-includes-`sessions` statement.

---

## NIT

None of the following are scope additions; each is listed because accepting the larger form of the mitigation would be.

- **Injectable clock (from the Stage 5 finding on lines 122/250):** one clause on FR-042 ("session-date and calendar formatting take the injected clock/time zone already threaded through the shell"), not a `Clock` interface or a new module.
- **Defect matrix (B6):** express as one sentence of drop rules, not a table with columns; a table invites exhaustive per-case enumeration the spec does not need.
- **Terminology pairs (N1):** fix in place; do not add a glossary — a 15-line glossary in a document whose problem is bulk is a net negative.
- **Logo (FR-001, line 141):** with the logo already a P2 candidate, resolve M23 by deleting the requirement and its "when used alone" branch, not by rewording it to `aria-hidden`.
- **Repository URL (line 253):** one Assumptions line naming the constant, not a requirement change.
- **US5 carve-out (lines 105, 110):** one parenthetical in the Independent Test ("excluding learner- and model-authored content per FR-044"), not a new scenario.
- **Reload vs switch-away (line 71):** one edge-case bullet, not a split scenario in every story.
- **Risks & Mitigations (B3):** five single-line bullets, four of them "accepted limit: …"; do not build a per-risk registry with owners and thresholds for a single-user, single-file store.
- **Alternatives Considered (B2):** three bullets, one sentence each, and only for decisions the cuts have already made (one file vs per-day files; drawer vs tab bar; grid vs date list). Longer than that is prose theater, which the standard's minimalism clause does not reward.
- **Where the consolidated shape lives:** keep one shape section *in the spec* (delete one of 198–221 / 223–230) rather than delegating both to `plan.md`; the spec should stand alone at behavior level without a second document.

---

## Simplest defensible scope

1. **Persistence.** One additive `sessions` array in the existing per-language file, one session per local date, appended only on a successful turn. `schema_version` stays 1; the field is repaired through the existing normalization path with the existing diagnostic; the Drive serializer includes the field. No write on load, no snapshot, no cap, no delete/export, single-writer accepted.
2. **Today view.** The existing studio surface with navigation chrome removed; today's thread hydrates from today's stored session at mount and on target-language change; unpersisted failed sends are UI-only; a post-midnight send switches the view to the new date's session. One direction of data flow, one writer.
3. **Navigation.** Header = existing selector + existing sync badge + menu button (relocated, not rebuilt); drawer = the four existing destinations with focus trap, Escape, outside-click, focus return, and exposed expanded state. Drop tab semantics for one labelled region with `aria-current` links.
4. **Review.** Read-only rendering of a selected date reusing the shipped correction model, `ConversationThread`, and `CorrectionCard`; translated empty state for inactive dates; clearly labelled return to today; default to today on every reload; review never writes.
5. **History surface.** v1 = reverse-chronological list of practiced dates with month headers and today pinned (grid deferred); markers and today-distinct-by-more-than-colour preserved with no new week-start rule.
6. **i18n.** Existing parity check extended to the new *chrome* keys only; date labels via `Intl` through the existing formatter locale mapping; no translated documentation prose.

Deferred to follow-up features: custom SVG logo, footer documentation viewer and articles, month-grid calendar and month navigation, multi-session-per-date with ordering keys, delete/export/retention, multi-device merge.

---

## What to keep

- **One session per local date, created only on a successful turn, never on open** (lines 28, 171, 251) — the invariant that makes everything else testable.
- **Hydration as a one-sentence rule with one direction** (Z8-5) — the only genuinely new data-flow decision, and it is cheap.
- **Reuse over invention:** existing `StudioTurn`/`Correction`, `ConversationThread`/`CorrectionCard`, `SyncBadge`, `TopBar` selector, `formatters`, `repaired_field`/`dropped_entries` diagnostics, `EmptyState`/`ErrorBanner`/`Badge`, `StatusAnnouncer`.
- **`schema_version` stays 1 + serializer includes `sessions`,** stated once (fixes the data-loss branch without a migration framework).
- **Non-destructive load + one deterministic drop rule + one notice** (replaces the snapshot subsystem).
- **The drawer's focus/Escape/outside-click/return/expanded-state obligations** (lines 44–48, 155–159) — the genuinely new accessibility work, already stated testably; plus the `aria-current` decision that replaces the orphaned tablist.
- **Review never writes, and review resets to today on reload** (lines 71, 178, 187, 249) — cheap and prevents stale-state confusion.
- **Zero-hardcoded-copy rule and `Intl`-driven date labels** (lines 192–196) — the project non-negotiable, and the parity check already exists.
- **One section of normative shapes, self-contained** — after deleting the duplicate, and after replacing the invented `SessionCorrection`/`SessionTurn` with the shipped types.
- **A three-bullet Alternatives Considered and a five-line Risks & Mitigations**, sized to the decisions the cuts above actually made.
