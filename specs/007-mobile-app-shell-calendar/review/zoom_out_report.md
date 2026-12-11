# Zoom-Out Review — Feature 007: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Stage**: 5 (Initial Zoom Out)
**Target**: `specs/007-mobile-app-shell-calendar/spec.md` (full file, lines 1–255)
**Standard**: `zoom-out-standard.md`
**Context**: None supplied; reviewer read only the target document and the files it references.

**Verdict:** The specification is behaviorally thorough and stays mostly at the right altitude (conceptual contracts, no pseudocode), but it bundles three separable features into one P1 blob, re-specifies shipped UI primitives as if they were new work, and leaves the one question the whole feature depends on unanswered: whether the conversation of the day is owned by the memory record or by the existing in-memory studio hook. Persistence is the only part with real data-loss risk, and it is the least specified part. Before planning starts, the spec should name the existing `loadMemory`/`SyncBadge`/`TopBar`/`formatters` surfaces it intends to reuse, choose one session per date, collapse the calendar to a single mode, state how today's thread is hydrated from stored history, and decide the schema-version question.

---

## BLOCKER

### 1. Conversation ownership and hydration are unspecified — the live thread and the stored session have no stated relationship

**Affected scope:** lines 26, 68, 91–92, 122, 171, 179 (US1 #4, US3 #3, US4 #4–5, FR-025, FR-030, edge "Midnight boundary")

The spec requires turns to be appended to `sessions[]` (FR-025) and review mode to render a stored date (US3 #3), but it never requires **today's view to render from the stored session**. Today's thread today lives entirely in React local state inside the studio hook (`src/components/hooks/useStudioTurn.ts:82`, cleared on language change at lines 91–100) and is rendered straight from that state (`src/components/views/WrittenStudioView.tsx:74–77`). Three consequences are left dangling:

- Reload mid-day: US3 #6 only says the app "opens on today's session" — it does not say today's earlier turns are still there. If they are, the view must hydrate from memory, which is a change to the studio data flow.
- Failure path: a failed send keeps the learner turn visible in hook state while the spec persists only on success (FR-025), so live state and stored state diverge with no rule.
- Midnight: the edge case says a post-midnight turn starts a new session "even if the previous conversation is still on screen" — which is only definable once you state which of the two states is the screen.

**Simplest correct design needs one sentence per case:** `sessions` in memory is the source of truth for today's thread; the view hydrates from today's session on load and language change; unpersisted (failed) learner text remains UI-only and is explicitly not durable. Without this, `plan.md` will invent a reconciliation layer or two divergent histories.

---

## MAJOR

### 2. Schema-version handling contradicts the validator that exists

**Affected scope:** lines 168 (FR-022), 220 (migration outcome), 240 (SC-005)

`SCHEMA_VERSION` is `1` (`src/types/memory.ts:1`) and `normalizeMemory` factory-resets any record whose `schema_version` is not exactly `SCHEMA_VERSION` (`src/services/memoryValidator.ts:77–83`). FR-022 says the version "MUST accept records written before history existed" but never says whether the version stays at 1 or moves to 2. If `plan.md` bumps the version — the obvious reading of "schema version MUST accept records written before" — every existing learner file is reset to a factory record by the code that ships today, which is exactly the data loss SC-005 forbids. Pin the decision in the spec: `sessions` is an additive field repaired through the existing `buildMemory` path with a `repaired_field` diagnostic, and the schema version does **not** change.

### 3. The new turn/correction contracts duplicate types and renderers that already ship

**Affected scope:** lines 202–215 (Data Contracts), 225–227 (Key Entities), 184–185 (FR-035)

`SessionTurn` is structurally identical to the existing `StudioTurn` (`src/components/hooks/useStudioTurn.ts:16–21`: `id`, `role: 'learner' | 'compa'`, `content`, optional `corrections`), and `SessionCorrection` is field-for-field identical to the shipped `Correction` (`src/types/llm.ts:82–89`, including the same tier union). `ConversationThread` + `CorrectionCard` already render learner/compa turns grouped by the three tiers with translated headers (`src/components/studio/ConversationThread.tsx:12–69`, `src/components/studio/CorrectionCard.tsx:15–40`) — which is precisely FR-035's requirement. The spec should say "reuse the existing correction shape and thread renderer in read-only form," not define a parallel `SessionCorrection` and stay silent on the renderer. Two correction renderers is the classic drift trap here.

### 4. `validateAndMigrateMemory` is back from the dead

**Affected scope:** line 9 (quoted Input)

That name does not exist in the repo (`src/services/memoryValidator.ts` exports `parseMemoryJson`, `normalizeMemory`, `loadMemory`), and it was explicitly rejected as "a third name for the same call" in Feature 003 (`specs/003-drive-persistence-stores/research.md:43`) and removed again in Feature 004's plan (`specs/004-bilingual-ui/plan.md`, C-04). The requirement text correctly says "the migration routine"; the Input section should not name a symbol that the prior two features agreed not to add, or `plan.md` will reintroduce it. Say "the existing `loadMemory` normalization path" once.

### 5. Multiple sessions per date is speculative and contradicts the requirements that create sessions

**Affected scope:** lines 74 (US3 #9), 123 (edge "Same date, multiple sessions"), 225 (StudySession), vs. lines 91–92 (US4 #4–5) and 171 (FR-025)

FR-025 creates at most one session per local date and appends to it; US4 #4 says "rather than creating a second session for the same date." Yet the data model, an edge case, and an acceptance scenario all specify merging, grouping, and "most recent first inside a date" ordering for multiple sessions of one date — a state no requirement can produce. That dead path adds grouping logic, per-date ordering rules, dedupe semantics, and an `id`-vs-`date` identity duality for zero behavioral gain. Choose one: key the session by `date` (still keep an `id` if you want a stable handle) and delete the multi-session rules, or state what creates a second session for a date (e.g., language restart within the day) and then keep the grouping rules.

### 6. The documentation viewer is the most complex surface in the feature, for three read-only articles

**Affected scope:** lines 128–130 (edge), 148 (FR-008), 150 (FR-010), 160 (FR-017), 192 (FR-040), 252 (Assumption)

The design stacks a documentation modal above a navigation drawer, then generates a whole requirement (FR-017), an acceptance rule, and an edge case just to define which surface Escape closes and where focus returns. The codebase has exactly one small `role="dialog"` with a hand-rolled Tab loop (`src/components/ui/ConfirmInline.tsx:52–57`), so this feature introduces both focus-trap machinery and nested-overlay precedence at once. Separately, the three doc articles must be translated into both dictionaries (FR-040) while the assumption says repo docs may back the viewer — that is two maintained copies of the same prose, guaranteed to drift, and it inflates the locale parity surface.

**Simpler:** one overlay primitive, used for navigation *and* documentation (docs replace the drawer's content, or open as the drawer itself); or a help destination rendered in the existing main content area, since `ViewId` already models views without URL routing (`src/types/ui.ts`). Pick one language-neutral home for doc prose (repo markdown, or one translated docs module) and keep the parity test on UI chrome keys only. That deletes FR-017, its edge case, and one focus-trap implementation.

### 7. Existing shell and date behavior is re-specified as new work

**Affected scope:** lines 144 (FR-004), 145 (FR-005), 170 (FR-024), 194 (FR-042)

Three requirements describe code that ships and should be named explicitly, or `plan.md` will rebuild them:

- **Drive pill (FR-005):** `SyncBadge` + `useSyncBadge` already render `idle/syncing/saved/offline/error` with translated labels and error/notice sub-lines (`src/components/layout/SyncBadge.tsx:12–47`). The requirement should say "the existing sync badge, relocated into the header," not define a new pill.
- **Target-language selector (FR-004):** preset list, custom-code entry, `isValidLanguageCode` validation, and translated invalid-code message already exist in `src/components/layout/TopBar.tsx:47–112`. This is a move, not a build.
- **Date formatting and date validity (FR-042, FR-024):** `formatDate`/`formatDateTime` already map UI locale → locale tag and handle date-only values, and `parseTimestamp` already rejects impossible calendar dates (`src/services/formatters.ts:20–76`). Weekday/month/day-label formatting is a genuine extension; it belongs in that module, not in a second date utility inside the calendar.

### 8. Scope: three shippable features are welded into one, and the least essential parts sit in P1

**Affected scope:** lines 13, 32, 56, 78, 99 (five P1 stories), 141 (FR-001 logo), 147–150 (footer docs)

Two different root problems are in one document: (a) first-turn friction in a tabbed workspace, and (b) no visible history of practice. Either could ship alone. Worse, a bespoke SVG logo with a conditional accessible-name rule and a four-entry footer documentation system are prioritized identically to a migration that can destroy learner data. Split into at least: session persistence + review, and shell/navigation redesign. The logo and footer docs are the correct cut line for a follow-up — they add brand surface without reducing friction.

### 9. The calendar has two modes rendering the same dataset

**Affected scope:** lines 66–67 (US3 #1–2), 181–183 (FR-032–033), 238 (SC-003)

Week strip + expandable month means two sets of day controls, an expansion state, and two layouts for one array of sessions. SC-003 already describes the path as "open calendar month, pick day," which contradicts the week-strip default in US3 #1. One compact month grid with the current week emphasized satisfies US3 #1–#8 and SC-003 with a single rendering path. Month navigation (FR-034) is justified once history accumulates; the mode toggle is not.

### 10. Migrating navigation out of the tablist leaves the existing ARIA wiring undefined

**Affected scope:** lines 156–161 (FR-013–018), 248 (Assumption)

`AppShell` renders four `role="tabpanel"` sections with `aria-labelledby="tab-*"` and `hidden` (`src/components/layout/AppShell.tsx:160–207`), and `AppNav` owns the matching `role="tablist"` (`src/components/layout/AppNav.tsx:42–59`). If navigation moves into a drawer of "destinations," those `aria-labelledby` references point at elements that no longer exist, and the assumption that the work areas "keep their behavior; only their entry point moves" is false for assistive technology. The spec needs one sentence: drop tab semantics in favor of a single visible region with a heading (list items in the drawer are links/buttons with `aria-current`), or keep the tab pattern. FR-018 ("active state") is the only hint, and it does not settle it.

---

## NIT

### 11. The logo's conditional accessible name is a branch with no second case
**Affected scope:** line 141 (FR-001). The logo is used in exactly one place, always next to the application name. Pick "decorative, name carried by the adjacent text" and delete the "when used alone" rule.

### 12. Turn identifiers have no behavior behind them
**Affected scope:** line 207 (SessionTurn `id`), 172 (FR-026). Turns are append-only and ordered; no requirement selects, references, or reorders a single turn. Keep `id` only if review/React keys need stability, and say so — otherwise it is another uniqueness invariant to validate and migrate.

### 13. SC-007 is not measurable, and its 20×10 shape conflicts with the one-session-per-date rule
**Affected scope:** line 242. "Without freezing the interface" has no pass/fail threshold, and "20 sessions of 10 turns" is only possible under the multi-session model flagged in finding 5. Restate as a bounded turn count in one day, or drop it as a premature performance criterion.

### 14. "Today" has no testability contract
**Affected scope:** lines 122 (midnight edge), 250 (local-date assumption). The midnight rule is explicitly required, but nothing requires an injectable clock. `AppShell` already threads `now` and `timeZone` (`src/components/layout/AppShell.tsx:32–33, 52–53`) and `formatters` accepts `timeZone`; the spec should require the calendar and session-date logic to accept the same injected clock, or the midnight test is flaky by construction.

### 15. The durability boundary for a sent-but-unanswered turn is implicit
**Affected scope:** lines 92, 171. US4 #5 and FR-025 only persist on success, so a reload after a failed send silently loses the learner's message. That is a defensible choice — but it should be one sentence in the edge cases, because it is the difference between "history is complete" and "history is complete for successful turns."

### 16. Language controls are split across two surfaces
**Affected scope:** lines 142 (FR-002), 156 (FR-013). Target language stays in the header; interface language moves into the drawer. Defensible (content language vs chrome language), but it asks learners to understand the distinction and hunt in two places. Consider both in the drawer, or visibly distinct labels in the header. FR-003's prohibition only needs to exist because of this split.

### 17. FR-028 restates the default-memory factory
**Affected scope:** line 174. "Default-memory creation MUST start with an empty history" is one line in `createDefaultMemory` plus the migration rule already in FR-022; it does not need its own functional requirement.

---

## What to keep

- Additive `sessions` inside the existing per-language `compai_memory_<lang>.json`, traveling through the current save/cache/backup paths — no new file, no new storage layer (FR-027).
- Lossless legacy migration that reports a repairable-field notice instead of an error, and drops only malformed entries with a dropped-entries notice — reusing the diagnostics that `memoryValidator` already has (`repaired_field`, `dropped_entries`).
- The rule that opening the app never persists an empty session, and that review mode never writes (US1 #6, FR-038).
- "Default to today on every start/reload" and "target-language change resets the calendar and discards the review selection" — both cheap, both prevent confusing stale state (FR-029, FR-039).
- Read-only review with an obvious return-to-today and a translated empty state for inactive days (FR-035–037).
- Zero-hardcoded-copy rule and `Intl`-driven date labels using the existing locale mapping — the project's non-negotiable, and the parity check already exists.
- Preserving the current failure behavior: message retained, translated error banner, retry/settings actions unchanged (US1 #5).
- The keyboard and focus requirements for the drawer (Escape, outside click, focus return, focus containment, exposed expanded state) — these are the genuinely new accessibility work and they are stated testably.
- Reusing the existing `StatusAnnouncer`, `EmptyState`, `ErrorBanner`, `Badge`, `Select`, and `ConversationThread`/`CorrectionCard` rather than building parallel equivalents.
