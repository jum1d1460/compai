# Critic Review — Feature 007: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Stage**: 7 (Critic Review)
**Target**: `specs/007-mobile-app-shell-calendar/spec.md` (lines 1–255)
**Reviewers**: `egm-design`, `egm-structural`, `egm-style` (all completed; none failed)
**Standard**: `feature-spec-standard.md`
**Context**: None supplied; reviewers read only the target document and the files it references.

**Standard fidelity note:** two reviewers could not read the canonical bundle path and fell back to `specs/001-second-brain/review/standards/feature-spec-standard.md`. The two files were compared after the review and are byte-identical, so no compliance judgment is affected.

**Verdict:** The document pins down drawer interaction, calendar affordances, accessibility obligations, and conceptual data shapes with discipline, but it is not approvable. It fails the mandatory Alternatives Rule and has no Risks & Mitigations or security content. More concretely, its central promise — lossless, additive per-date history in the learner's Drive file — has no mechanism behind it: the validator factory-resets any version mismatch, the Drive serializer is a six-field allowlist, the local cache silently drops writes when storage is full, and the migration deletes malformed entries with no snapshot. On top of that, session cardinality is contradictory, today's conversation has no stated owner, and several acceptance criteria are either relative to an undescribed baseline or mutually contradictory.

---

## BLOCKER

### B1 — Most criteria are defined relative to an existing system the document never describes
**Sources:** C1, T-M2, Z7
**Affected:** lines 15, 25, 27, 94, 145, 195, 254

The spec defines required behavior as "exactly as the existing studio does", "exactly as today", "the existing synchronization, offline fallback, and backup behaviour is unchanged", "the existing status-announcement pattern", and "keep their current flows". It simultaneously re-specifies shipped surfaces (target-language selector, Drive pill, date formatting) as new work. A fresh engineer cannot tell which observable behavior is normative, and the two readings lead to different implementations: rebuild versus relocate.

**Required change:** Name the concrete reused surfaces and restate each borrowed contract as observable behavior. Example: "expanding the bar and changing register calls the existing pedagogy update action and persists `register`"; "the existing sync badge is relocated into the header". Move or delete requirements that merely restate current behavior.

### B2 — No Alternatives Considered section
**Sources:** D1, S1
**Affected:** whole document; nothing between `### Key Entities` (L223) and `## Assumptions` (L245)

The standard fails a spec that proposes a single path without documenting rejected viable designs. Three choices here are load-bearing and undefended: one growing memory file versus per-day files or local-only history; drawer-only navigation versus a persistent tab bar or URL routing; always-visible week strip versus on-demand calendar.

**Required change:** Add an `## Alternatives Considered` section with the rejected option, the reason, and the cost accepted. At minimum cover history storage, navigation model, and calendar presentation.

### B3 — No Risks & Mitigations section and no security content
**Sources:** D2, S2
**Affected:** whole document; `## Assumptions` (L245) is not a risk register

The feature changes the sensitivity of the only durable artifact: before 007 the Drive file aggregates an error ledger and collocations; after 007 it holds verbatim learner transcripts and model output, mirrored into `localStorage`. The document never addresses transcript exposure on shared devices, retention, erasure, malformed-entry pruning as a destruction vector, mixed-version clients, quota limits, or concurrent writers.

**Required change:** Add `## Risks & Mitigations` covering privacy/exposure, irreversible pruning, record growth and quota, multi-device conflicts, and mixed-version clients, each with a mitigation or an explicitly accepted limit.

### B4 — Session cardinality is contradictory, and the ordering key is missing
**Sources:** D3, C3, T-B1, Z5
**Affected:** lines 74, 91, 123, 171, 225, 242

FR-025 and US4 #4 allow exactly one session per date and append to it. Key Entities (L225), the "Same date, multiple sessions" edge case (L123), and SC-007 (L242) assume many. Line 74 then requires "most recent first inside a date", but `StudySession` carries only `id` and `date`, so same-day ordering has no key. No requirement can produce the multi-session state, and no field can order it.

**Required change:** Choose one model. Simplest: exactly one session per date, delete the multi-session edge case and ordering rule, and restate SC-007 as a bounded turn count in one session. If multiple sessions are real, define their trigger (explicit action, inactivity boundary, import) and add a required ordering field such as `created_at`.

### B5 — Schema-version strategy is undecided, and both branches currently destroy data
**Sources:** D4, Z2, C16
**Affected:** lines 88, 168 (FR-022), 173 (FR-027), 247 (assumption that persistence is unchanged)

FR-022 never says whether `schema_version` changes. The shipped validator factory-resets on any version mismatch (`src/services/memoryValidator.ts:77–83`), and the Drive serializer writes exactly six fields (`src/services/googleDrive.ts:58–67`), so it would drop `sessions` on the next save if the field were not added. If the version stays at 1, an older client silently drops history on save. If it moves to 2, an older client replaces the whole record, including the Second Brain, with factory defaults. The spec promises losslessness without deciding which risk it accepts.

**Required change:** State explicitly that `sessions` is an additive field repaired through the existing normalization path with a `repaired_field` diagnostic, and that `schema_version` remains 1 for this release. Also require the Drive serializer to include `sessions`, and state the mixed-version behavior as a known limit.

### B6 — Migration prunes irreversibly with no snapshot, quarantine, or recovery
**Sources:** D5, T-M5
**Affected:** lines 82, 88–90, 119–126, 169 (FR-023)

FR-023 drops malformed sessions, turns, and corrections and reports a dismissible notice. The next successful turn overwrites the Drive file with the pruned record. There is no preserved copy, no quarantine, and no rollback. The same migration failure also permits two different outcomes for a malformed correction ("turn is dropped or the correction is omitted", L124).

**Required change:** Define a deterministic defect matrix (malformed session → drop session; malformed turn → drop turn; malformed correction → drop only that correction and keep the turn). Require either a preserved pre-migration copy or a read-only degraded mode before the first overwrite, and require the notice to identify what was dropped.

### B7 — Today's conversation has no stated owner or hydration rule
**Sources:** Z1, D6
**Affected:** lines 26, 68, 91–92, 122, 171, 179

Turns must be appended to `sessions`, but today's view is never required to render from them. The current studio keeps the thread in local hook state and clears it on language change. Three cases are therefore undefined: reload mid-day (does the earlier thread return?), a failed send (the learner turn remains on screen but is not persisted), and midnight (which state does "the previous conversation is still on screen" refer to?).

**Required change:** Make the stored session the single source of truth for today's thread; require hydration from today's session on load and language change; state that unpersisted failed-send text is UI-only and not durable; define that a turn sent after local midnight opens or appends to the new date's session.

### B8 — The i18n acceptance test contradicts the no-translation-of-content rule
**Sources:** T-B2
**Affected:** lines 105, 110, 113, 196, 215

US5 requires that "no Spanish text remains" while review mode displays learner-written and model-written Spanish and correction explanations explicitly stored in the learner's native language. A test cannot satisfy both.

**Required change:** Scope the assertion to interface-owned strings — labels, controls, empty states, tooltips, accessible names — and add the content carve-out from FR-044 to the independent test and US5 #2.

### B9 — The documentation-over-drawer state is unreachable
**Sources:** T-B3
**Affected:** lines 128, 130, 143, 156, 159, 160

Documentation lives in the footer, which is behind the modal drawer and unreachable while focus is trapped; the interface-language control is inside the drawer, so changing language while documentation is open is also unreachable. FR-017 and two edge cases describe a state the specified navigation cannot produce.

**Required change:** Either define a reachable path (documentation entries also in the drawer, or a help destination in the main content area) or delete FR-017 and reduce the edge cases to one surface at a time. If both surfaces remain possible, define stacking and focus ownership.

---

## MAJOR

### M1 — Missing Problem Statement and Goals & Non-Goals
**Sources:** S3
**Affected:** preamble (L9–19); before `## User Scenarios` (L11)

Motivation is fragmented across five `Why this priority` paragraphs; non-goals exist only by inference from three assumptions. Add one problem statement and one explicit goals/non-goals section.

### M2 — `plan.md` is cited as normative but does not exist in the feature package
**Sources:** S4, C2, D-N3, T-N1
**Affected:** lines 9, 200, 255

Two clauses delegate normative content to a file that is absent, while the Input claims the spec includes exact TypeScript contracts. Either add `plan.md` or remove the deferral and keep the conceptual contracts self-contained.

### M3 — Acceptance scenarios have no stable IDs and traceability is incomplete
**Sources:** S5, S6
**Affected:** all acceptance scenario lists; FR groups L139–196

Scenario numbers restart at 1 per story and no FR cites a scenario. At least FR-010, FR-018, FR-028, FR-038, and the announcement clause of FR-043 have no verifying scenario; FR-002 ordering, FR-005 states, FR-006 touch size, FR-012 expanded state, and FR-015 focus return are only partially covered. Add `US<n>-<n>` IDs and a requirement→scenario matrix, then close the uncovered requirements.

### M4 — Two normative descriptions of the same shapes, and duplication of shipped types and renderers
**Sources:** S7, Z3, T-N12
**Affected:** lines 165–172, 198–230

`### Data Contracts` and `### Key Entities` both define StudySession/SessionTurn/SessionCorrection; the second restates the first. `SessionTurn` duplicates the shipped `StudioTurn` and `SessionCorrection` duplicates the shipped `Correction`; `ConversationThread` and `CorrectionCard` already render exactly what FR-035 requires. One section must own the shape, and the spec should require reuse of the existing correction model and thread renderer in read-only mode.

### M5 — No concurrency or conflict rule; whole-record overwrite loses history
**Sources:** D7
**Affected:** lines 94, 173, 247; contracts L202–221

Drive uploads carry no ETag/`If-Match`. Two tabs or two devices each write a full record and the last write replaces the other's day. Either require a merge-by-id rule on load or state concurrent editing as a known lossy limit with a single-writer guard.

### M6 — Backup and restore behavior for legacy and new files is undefined
**Sources:** D8
**Affected:** line 173 (FR-027), line 247

`memoryBackup.ts` validates a fixed six-field set. FR-027 asserts history "travels through" backup, but there is no requirement for restoring a pre-007 backup (no `sessions`) or for preserving history when a new backup is restored. Specify both directions and the user-facing outcome.

### M7 — Unbounded history with no retention policy, against a cache that fails silently
**Sources:** D9, Z13, S10
**Affected:** lines 132–133, 165–167, 209, 242

No cap on turns, sessions, content length, or file size; no pruning or archival. `memoryCache.write` swallows `setItem` failures, so offline persistence can stop silently. Define a retention/size policy or declare boundlessness an accepted limit, and surface cache-write failure as a translated notice.

### M8 — Persistence of a failed or retried send is undefined
**Sources:** D10, Z15, T-M16
**Affected:** lines 26–28, 92, 171, 206–210, 251

"Turn succeeds" is the trigger but is never defined. It is unclear whether a failed send persists the learner turn, whether retry duplicates it, and whether a learner-only turn is legal. Define success (2xx, schema-valid, non-empty reply, zero-or-more corrections) and the retry identity rule (reuse the turn id, never append a duplicate).

### M9 — Interface-locale authority is undefined
**Sources:** D11
**Affected:** lines 47, 101–113, 188, 192–193, 121

`ui_locale` exists inside the per-language memory record and also drives the application shell. The spec never says whether the drawer selector writes through to memory (causing a Drive write per toggle), is a separate setting, or which wins after a target-language switch. Name one source of truth and its synchronization rule.

### M10 — No learner control over stored transcripts
**Sources:** D12
**Affected:** requirements L137–196

Creation, append, validation, and storage are specified; deletion, export, and clear-history are not. Add delete-day, delete-session, and clear-history actions, or state their absence as a deliberate non-goal with the privacy consequence acknowledged.

### M11 — Focus trap and focus return contradict each other; overlay stacking is undefined
**Sources:** D13, Z6
**Affected:** lines 44–50, 155–160

FR-016 makes the background unreachable, including the menu button; FR-012/FR-015 require focus placement in and return to that button. Three surfaces (drawer, documentation, footer) share no dialog/stacking model. Define the trigger as outside the trapped region (or use `inert` on everything except the drawer and accept trigger exclusion), and define one overlay contract for both surfaces.

### M12 — Three translated help articles are an unplanned content workstream
**Sources:** D14, Z6, T-M8
**Affected:** lines 49–50, 147–148, 192, 252

FR-008 requires six articles (three topics × two locales) inside the dictionaries, subject to parity, with no owner, length budget, or quality bar. Meanwhile the assumption says repository docs "may" back the viewer, implying two maintained copies. Choose one source of truth and keep the parity test on interface chrome only.

### M13 — Local date semantics invite an off-by-one calendar
**Sources:** D15, Z14, T-M11
**Affected:** lines 122, 124, 194, 204, 250

A bare `YYYY-MM-DD` parsed by `Date` is UTC midnight and renders as the previous day west of UTC. No timezone offset is stored with a session. Define the date-anchor rule (format for display and parse into local components, never UTC parse), require an injectable clock/time zone for tests, and state whether a session's date is fixed data or a local view.

### M14 — Header geometry, week strip, and footer cannot all satisfy 320 px as written
**Sources:** D16, T-M18, S10
**Affected:** lines 15, 24, 52, 142, 146, 147, 179, 181, 243

Four header controls plus logo and name, each with 44×44 targets, plus long translated Drive labels, plus a seven-day strip and four footer entries, on every view. No degradation order, truncation, icon-only fallback, or breakpoint definition exists, yet SC-008 demands zero horizontal scroll at 320 px. Define "narrow" (for example ≤480 px), the degradation order, and the 320 px minimum as a test width.

### M15 — Several success criteria are not falsifiable
**Sources:** D17, T-M1, T-M3, T-M6, T-M7, T-M14, T-M15, S11
**Affected:** lines 88, 124, 129, 133, 145, 183, 220, 236–242

Concrete defects: "byte-for-byte equivalent in meaning" mixes byte and semantic equality; "rel-noopener-safe" names no contract (`rel="noopener noreferrer"`); "when appropriate", "accurate", "responsive", "without freezing" have no thresholds; SC-001 counts autofocus as an interaction and omits typing; SC-003 counts reading as an interaction and assumes the monthly view; SC-007 bundles two guarantees with no limit. Replace each with one deterministic outcome and a number where relevant; use "all" for set coverage rather than "100% of … in at most N".

### M16 — Drawer behavior on language change and on destination choice is untestable
**Sources:** T-M6, T-M10, C6
**Affected:** lines 34, 44, 129, 156

"The drawer closes or remains consistent" admits two outcomes. The interface-language control is listed as a destination but changing language is not said to close or keep the drawer. Choose one observable rule for each case and apply it to the acceptance scenarios.

### M17 — Dual calendar modes conflict with the success criterion and leave week start undefined
**Sources:** Z9, T-M11, T-M15
**Affected:** lines 66–67, 181–183, 238

A seven-day strip plus monthly view means two day-control sets and an expansion state; SC-003 says "open calendar month, pick day", which contradicts the strip default. `Intl` does not define week start, so Spanish (Monday) and English-US (Sunday) differ. Prefer one compact month grid with the current week emphasized, and state the week-start rule if a strip remains.

### M18 — Three shippable features are welded into one, with every story at P1
**Sources:** Z8, S13, D-N2
**Affected:** lines 13, 32, 56, 78, 99; FR-001; FR-007–010

Persistence and review can ship without the shell redesign, and the shell can ship without a bespoke logo and a four-article documentation system. All five stories are P1, so the priority field carries no sequencing information. Split into at least "history + review" and "shell + navigation", and demote logo/footer documentation to P2.

### M19 — Migrating navigation out of the tablist leaves the ARIA wiring orphaned
**Sources:** Z10
**Affected:** lines 156–161, 248

`AppShell` sections carry `aria-labelledby="tab-*"` and `AppNav` owns the tablist; both disappear with drawer navigation. The assumption that work areas keep their behavior is false for assistive technology. Decide: drop tab semantics for a labelled region with `aria-current` links, or keep the tab pattern inside the drawer, and update the requirement accordingly.

### M20 — `validateAndMigrateMemory` is a rejected name reintroduced in the Input
**Sources:** Z4
**Affected:** line 9

The symbol does not exist; Features 003 and 004 explicitly rejected it as a third name for the same call. Replace with "the existing `loadMemory` normalization path" or the concrete exported function.

### M21 — Correction cardinality and tier naming are ambiguous
**Sources:** T-M9, Z3
**Affected:** lines 26, 68, 166–167, 214

"Zero-or-more corrections with their three tiers" conflates count with tiers. The prose "domain precision" differs from the stored `domain_precision`. State: a tutor turn carries zero or more corrections, each with exactly one tier from `grammar`, `naturalness`, `domain_precision` — or exactly one per tier if that is the schema.

### M22 — Review-reset scenario conflates reload with in-app navigation
**Sources:** T-M12
**Affected:** lines 71, 249

Reload and switch-away-and-return are different triggers with possibly different outcomes. Split into two scenarios and state the intended behavior for both in the assumptions.

### M23 — Logo has an unreachable standalone state
**Sources:** T-M13, Z11
**Affected:** line 141

The logo always appears beside the application name; the "when used alone" accessible-name branch has no surface and cannot be tested. Mark the mark decorative (`aria-hidden`) and delete the branch.

### M24 — Repository destination is unidentified
**Sources:** T-M17
**Affected:** line 253

FR-009 requires an external repository link but gives no URL or configuration source. State the exact URL or the build-time constant that supplies it.

---

## NIT

- **N1 — Terminology drift.** `compa`/tutor/model (L15, 166, 208, 212); notice/diagnostic (L88, 168, 220); "model setup"/"model configuration" (L34, 147, 229); history/sessions (L119, 217); "current date label"/"current-date label" (L72, 194); behaviour/behavior (L94, 248); labelled/labeled. Define each pair once and apply it consistently.
- **N2 — Identifier contracts are inconsistent.** `SessionTurn.id` is normative (L207) but absent from FR-020, has no duplicate rule, and FR-026 restates FR-019's uniqueness twice. Keep uniqueness in FR-019/FR-024 and say whether ids must be collision-resistant across devices/backups.
- **N3 — Unused or duplicated entity fields.** `DocumentationEntry` lists an accessible name that should derive from its title (L229); `CalendarDay` and `DocumentationEntry` have no FR IDs (L229–230); "tooltip" appears only in FR-040 (L192).
- **N4 — Edge cases overlap and one admits two outcomes.** L121 and L129 both cover target-language change; L129's "closes or remains consistent" is not a case.
- **N5 — Formatting inconsistencies.** H4 requirement groups are sentence case while all other headings are Title Case (L139–190); horizontal rules appear only between user stories; Requirements mixes H4 subsections with bold-bullet lists.
- **N6 — Mixed-language structure.** Spanish story titles (L13–99) and one ~1,600-character Spanish Input paragraph inside English prose (L9). Translate titles or declare a bilingual convention; label the Input as verbatim/non-normative.
- **N7 — Metaphorical persistence language.** "MUST travel through" (L173) → "MUST be persisted, cached, backed up, and restored"; "Owns an identifier" (L225) → "Contains".
- **N8 — FR-003 wording implies header elements appear after opening.** L143 should say the header contains no navigation, documentation, or interface-language control at all.
- **N9 — FR-012 agency is ambiguous.** L155 should read "the button exposes its expanded state; the drawer exposes an accessible name."
- **N10 — "Active state" has no ARIA mechanism.** L161 should name `aria-current="page"` or the chosen pattern.
- **N11 — FR-028 duplicates the factory/migration rule.** L174 can be folded into FR-022.
- **N12 — SC wording mixes coverage and bounds.** Prefer "All navigation destinations are reachable in at most two activations" and keep one metric per criterion (L237–240).
- **N13 — Correction explanations are frozen without a locale tag.** L211–215: if `native_language` changes, review shows stale-language explanations. Record the language or declare historical copy immutable.
- **N14 — Drive connect action inside an overlay risks popup blocking.** L145/L148: require connection to start from a direct learner gesture or document the fallback.
- **N15 — The Input promises exact TypeScript contracts the body defers.** L9 vs L200/L255: mark the Input as non-normative.

---

## Traceability Matrix

| Consolidated | Source findings |
|---|---|
| B1 | C1, T-M2, Z7 |
| B2 | D1, S1 |
| B3 | D2, S2 |
| B4 | D3, C3, T-B1, Z5 |
| B5 | D4, Z2, C16 |
| B6 | D5, T-M5 |
| B7 | Z1, D6 |
| B8 | T-B2 |
| B9 | T-B3 |
| M1 | S3 |
| M2 | S4, C2, D-N3, T-N1 |
| M3 | S5, S6 |
| M4 | S7, Z3, T-N12 |
| M5 | D7 |
| M6 | D8 |
| M7 | D9, Z13, S10 |
| M8 | D10, Z15, T-M16 |
| M9 | D11 |
| M10 | D12 |
| M11 | D13, Z6 |
| M12 | D14, Z6, T-M8 |
| M13 | D15, Z14, T-M11 |
| M14 | D16, T-M18, S10 |
| M15 | D17, T-M1, T-M3, T-M6, T-M7, T-M14, T-M15, S11 |
| M16 | T-M6, T-M10, C6 |
| M17 | Z9, T-M11, T-M15 |
| M18 | Z8, S13, D-N2 |
| M19 | Z10 |
| M20 | Z4 |
| M21 | T-M9, Z3 |
| M22 | T-M12 |
| M23 | T-M13, Z11 |
| M24 | T-M17 |
| N1–N15 | Nits from D, S, T, Z as annotated above |

**Reviewer status:** `egm-design` completed. `egm-structural` completed. `egm-style` completed. No reviewer was recorded as not run.

## Strong points

- Acceptance scenarios are written as genuine Given/When/Then with observable outcomes, including negative paths (Escape, outside click, empty day, reload).
- The i18n non-negotiable is respected: `Intl.DateTimeFormat` for all date labels, dictionary parity, and an explicit carve-out that learner/model content is never translated.
- Empty states, no-session days, and reload-resets-to-today are specified rather than left implicit.
- Additivity is stated as a hard product constraint with a named consequence: per-language file, no shared history, no new storage layer.
- Accessibility is treated as testable behavior — focus return, expanded state, accessible names, non-colour-only today marker.
- Scope boundaries exist: in-memory view selection, no empty sessions, local date semantics, unchanged domain engine and prompt compiler.
