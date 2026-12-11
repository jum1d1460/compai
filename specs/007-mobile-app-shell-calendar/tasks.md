# Tasks: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Input**: `specs/007-mobile-app-shell-calendar/spec.md`, `plan.md`

**Prerequisites**: Features 001–006 complete; audited spec 007; plan above.

**Tests**: Mandatory. Every functional task starts `[RED]`, then `[GREEN]`, then `[REFACTOR]`. Filtered runs use `pnpm test:run <file>`. The full gate is `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`. Locally, clear the gitignored `VITE_*` variables when running tests (`VITE_LLM_API_KEY= VITE_GOOGLE_CLIENT_ID= VITE_LLM_BASE_URL= VITE_LLM_MODEL= pnpm test:run`).

## Phase 1: Data Contracts & Session History (P1)

- [x] **T001 [RED] Session calendar pure contract**
  - Create `src/test/sessionCalendar.test.ts`.
  - Assert `parseSessionDate` accepts `2026-12-11`, rejects `2026-02-30`, `2026-13-01`, `2026-00-10`, `2026-1-1`, and non-strings.
  - Assert `localDateKey` honors an injected time zone and never shifts a date-only value.
  - Assert `weekDates` returns exactly seven dates containing today and starting Monday (including a Sunday `today`).
  - Assert `monthCells` is Monday-first, opens on the current month, and `addMonths` crosses year boundaries.
  - Assert `formatFullDate`/`formatMonthLabel`/`formatWeekdayShort` produce different Spanish and English strings from `Intl`.
  - Run the file and confirm it fails because `src/services/sessionCalendar.ts` does not exist.

- [x] **T002 [GREEN] Implement `sessionCalendar.ts`**
  - Add the pure functions from `plan.md`; construct date-only values with `Date.UTC(year, month-1, day)` and format with `timeZone: 'UTC'`.
  - Reuse the locale tag map through an exported `intlLocaleTag` in `formatters.ts`.
  - Run `pnpm test:run src/test/sessionCalendar.test.ts`; `pnpm tsc --noEmit && pnpm oxlint`.

- [x] **T003 [REFACTOR] Remove duplicate date parsing**
  - Confirm no component parses `YYYY-MM-DD` with `new Date(string)`.
  - Confirm `formatters.ts` still passes its existing tests.
  - Run the calendar suite and the full gate.

- [x] **T004 [RED] Additive memory types and default record**
  - Extend `src/test/defaultMemory.test.ts`: default memory has `sessions: []`, and the frozen record includes a frozen empty array.
  - Add type-level assertions in `src/test/sessionMemory.test.ts` that `StudySession`/`SessionTurn` accept the spec shapes.
  - Run and confirm failure (missing `sessions` / types).

- [x] **T005 [GREEN] Extend `memory.ts` and `defaultMemory.ts`**
  - Add `SessionRole`, `StudySession`, `SessionTurn`, and `sessions` to `CompAIMemory`.
  - Add optional `explanation_locale` to the shipped `Correction` in `llm.ts`.
  - Initialize `sessions: []` in `createDefaultMemory`.
  - Run the focused suites; gate.

- [x] **T006 [RED] Legacy normalization and malformed history**
  - In `src/test/sessionMemory.test.ts`, build a pre-007 fixture without `sessions`.
  - Assert normalization returns `sessions: []`, preserves `error_ledger`, `collocations`, `pedagogy_config`, `learner_profile`, `language_config` unchanged, and emits one `repaired_field` for `sessions`.
  - Assert valid sessions/turns/corrections survive in order with no history diagnostic.
  - Assert a malformed session, impossible date, duplicate session id, duplicate date, malformed turn, and malformed correction are dropped at their own level with one `dropped_entries` count; valid siblings survive.
  - Assert a learner turn with corrections does not persist corrections.
  - Run and confirm failure (validator ignores `sessions`).

- [x] **T007 [GREEN] Implement `triageSessions` in `memoryValidator.ts`**
  - Add `sessions` to `buildMemory`.
  - Missing field → `[]` + one `repaired_field`; present but invalid → drop at the entry level + one `dropped_entries`.
  - Validate real calendar dates, non-empty ids, role/content, correction tiers, optional `explanation_locale`, unique session ids, and one session per date.
  - Run the focused suite; gate.

- [x] **T008 [GREEN] Include `sessions` in the Drive serializer**
  - Add `sessions: memory.sessions` to `serializeMemoryForDrive`.
  - Assert a round-trip of a post-007 record is deeply equal with zero diagnostics.
  - Assert the file name stays `compai_memory_<lang>.json` and other serialized fields are unchanged.
  - Run `googleDrive` + `sessionMemory` suites; gate.

- [x] **T009 [RED] Legacy and post-007 backup restore**
  - Assert a pre-007 backup validates with `sessions: []` and a repairable diagnostic.
  - Assert a post-007 backup restores sessions unchanged.
  - Assert `validateBackup` does not require `sessions`.
  - Run and confirm failure only on the history assertions.

- [x] **T010 [GREEN] Keep `memoryBackup` tolerant**
  - Verify no `sessions` entry is added to `REQUIRED_FIELDS`; rely on `loadMemory` for repair.
  - Run the backup suite; gate.

- [x] **T011 [RED] Store append, dedupe, and isolation**
  - In `src/test/sessionStore.test.ts`, assert the first successful turn creates exactly one session with today's injected date and the learner + compa turns.
  - Assert a second turn appends to the same session and does not create another.
  - Assert duplicate turn ids are ignored.
  - Assert no session is created on load, on `applyTurnUpdates` alone, or for an invalid date.
  - Assert two stores create different session ids.
  - Assert a session from one language does not appear after loading another language.
  - Run and confirm failure (missing action).

- [x] **T012 [GREEN] Implement `appendSessionTurns`**
  - Add the action to `MemoryStoreActions` and the factory.
  - Validate the date through the pure calendar service; create a `crypto.randomUUID()`-based id with a random fallback.
  - Dedupe turn ids; keep one session per date; commit through the existing `commit` path (cache + debounced Drive save).
  - Run the store suite; gate.

- [x] **T013 [REFACTOR] Verify single-writer and no-write boundaries**
  - Confirm review/load paths call no store action.
  - Confirm `replaceMemory` still validates the record and does not require `sessions`.
  - Run the full data-layer suites; gate.

## Phase 2: Visual Identity, Header, Drawer & Footer (P2)

- [x] **T014 [RED] Logo and header contract**
  - Create `src/test/components/CompAILogo.test.tsx`: inline SVG, `aria-hidden="true"`, `focusable="false"`, no text alternative of its own.
  - Create `src/test/components/TopBar.test.tsx`: order mark+name, target picker, Drive pill, menu button; no navigation list and no UI-locale control; menu button exposes `aria-expanded`; target preset change and invalid custom code follow the shipped behaviour; narrow classes collapse the name, pill, and picker code.
  - Run and confirm failure.

- [x] **T015 [GREEN] Author `CompAILogo.tsx` and rewrite `TopBar.tsx`**
  - Draw a compass-speech mark in one consistent stroke; ink + accent fills.
  - Header: sticky paper surface, serif wordmark, compact picker with invisible full-size `<select>`, `SyncBadge compact`, connect/settings actions, 44 px menu button.
  - Remove `uiLocale` selector from the header; keep `uiLocale` only for formatting.
  - Run the focused suites; gate.

- [x] **T016 [RED] Accessible hidden drawer**
  - Create `src/test/components/MobileNavDrawer.test.tsx`.
  - Assert closed by default, no navigation visible before interaction.
  - Assert opening moves focus into a `role="dialog"` with an accessible name, trigger `aria-expanded="true"`.
  - Assert exactly four destinations + a separate Spanish/English selector.
  - Assert Escape, backdrop click, and destination choice close and return focus to the trigger.
  - Assert destination sets `aria-current="page"`; language change keeps it open, relabels, and keeps focus on the selector.
  - Assert Tab stays within drawer + trigger, and `inert` excludes main/footer.
  - Run and confirm failure.

- [x] **T017 [GREEN] Implement `MobileNavDrawer.tsx`**
  - Fixed backdrop + right-side paper panel; one authored slide/fade, reduced-motion safe.
  - Focus first destination on open; document Escape; backdrop close; focus trap including the trigger; `aria-modal`.
  - Destination rows use full borders and accent tint (no side stripe), lucide icons, `aria-current`.
  - Interface-language `<select>` with translated label.
  - Run the drawer suite; gate.

- [x] **T018 [RED] Footer documentation links**
  - Create `src/test/components/AppFooter.test.tsx`.
  - Assert four translated links: quick start, Drive setup, model configuration, repository.
  - Assert each `href`, `target="_blank"`, `rel="noopener noreferrer"`, and an accessible name stating it opens in a new tab.
  - Assert no in-app docs dialog exists.
  - Run and confirm failure.

- [x] **T019 [GREEN] Implement `AppFooter.tsx` + `config/links.ts`**
  - Use `REPOSITORY_URL = https://github.com/jum1d1460/compai`.
  - Map README, `docs/google-drive-setup.md`, `docs/llm-setup.md`, and the repository root.
  - Footer sticks to the bottom, wraps at 320 px, uses translated labels/aria and an external-link icon.
  - Run the footer suite; gate.

- [x] **T020 [GREEN] Add the two documentation files**
  - Create `docs/google-drive-setup.md` and `docs/llm-setup.md` with concise setup steps.
  - Confirm the footer targets resolve in the repository.
  - Gate.

## Phase 3: Today's Session & Session Calendar (P1)

- [x] **T021 [RED] Calendar UI contract**
  - Create `src/test/components/SessionCalendar.test.tsx`.
  - Assert seven day buttons containing today, Monday first, activity marks matching the seeded dates.
  - Assert expanding opens the current month, previous/next navigation, and month marks.
  - Assert selecting a day calls `onSelectDate`; today is conveyed by text/accessible name and not colour alone.
  - Assert English/Spanish labels come from `Intl` and every day control is focusable.
  - Run and confirm failure.

- [x] **T022 [GREEN] Implement `SessionCalendar.tsx`**
  - Week strip with weekday short labels + day numbers + activity dot + `calendar.today` marker; `aria-pressed` for selection.
  - Expand button with `aria-expanded`; month panel with previous/next, Monday-first grid, month label from `Intl`.
  - Full accessible date labels with activity state; `tabular-nums`.
  - Run the calendar suite; gate.

- [x] **T023 [RED] Collapsed pedagogy strip**
  - In `src/test/components/HomeSessionView.test.tsx`, assert the register/domain/strictness controls are not visible at first, the secondary strip is translated, expanding shows stored values, and changing one writes through the existing pedagogy action.
  - Run and confirm failure.

- [x] **T024 [GREEN] Implement `PedagogyDisclosure.tsx`**
  - Button with `aria-expanded`/`aria-controls`, translated show/hide labels, summary from stored values, renders the shipped `PedagogyBar` when open.
  - Run the focused test; gate.

- [x] **T025 [RED] Today view and hydration**
  - Assert the default view is today's session with the composer autofocused.
  - Seed today's session and assert the thread hydrates.
  - Assert a successful send appends learner + compa turns to today's session exactly once and clears the composer.
  - Assert a failed send shows the existing retry/Settings actions, keeps the message, and persists nothing.
  - Assert an empty day creates no session.
  - Run and confirm failure.

- [x] **T026 [GREEN] Rewrite the studio hook and create `HomeSessionView.tsx`**
  - `useStudioTurn` accepts `today`, `initialTurns`, and `appendSessionTurns`; on success appends learner + compa before/after `applyTurnUpdates`.
  - `HomeSessionView` computes today with `localDateKey`, renders date line + title + calendar (above on narrow, right rail on wide) + pedagogy disclosure + banner + thread + composer.
  - `Composer` gains autofocus support.
  - Run the focused suite; gate.

- [x] **T027 [RED] Review mode**
  - Assert selecting a seeded past day shows its conversation read-only through `ConversationThread`/`CorrectionCard`, with no composer.
  - Assert selecting an empty past day shows the translated empty state and still offers back-to-today.
  - Assert back-to-today restores today; selecting a past day does not mutate memory.
  - Assert navigating away and back resets review state (shell integration).
  - Run and confirm failure.

- [x] **T028 [GREEN] Implement review mode in `HomeSessionView.tsx`**
  - Derive the selected session from `memory.sessions`; render only stored turns.
  - Add the labelled back-to-today action and the translated empty state.
  - Add the status announcer for review/today changes.
  - Run the focused suite; gate.

- [x] **T029 [REFACTOR] Remove the old studio view**
  - Delete `src/components/views/WrittenStudioView.tsx` and its old test; replace imports with `HomeSessionView`.
  - Confirm no orphan `nav.studio` or `role="tab"` remains.
  - Gate.

## Phase 4: App Shell Integration & Internationalization (P1)

- [x] **T030 [RED] Shell integration**
  - Rewrite `src/test/components/AppShell.test.tsx`.
  - Assert the default destination is Today's Session, no navigation list is visible, the drawer reaches all four destinations, the footer is present on every view, UI locale changes via the drawer, target-language change returns to today, and the last-sync timestamp stays localized.
  - Assert Drive connect still starts from a direct activation and the missing-client-id path opens Settings.
  - Run and confirm failure.

- [x] **T031 [GREEN] Rewrite `AppShell.tsx`**
  - Default `view: 'today'`; conditional active region with a translated label; remove tablist/tabpanel and `AppNav`.
  - Wire logo/header, drawer state/ref, `inert` background, footer, existing startup/diagnostics banners, and `HomeSessionView`.
  - Reset to today on target-language change.
  - Run the shell suite; gate.

- [x] **T032 [GREEN] Complete the i18n dictionaries**
  - Add every key from the plan to `es.json` and `en.json` with identical structure and placeholders.
  - Replace `nav.studio` with `nav.today`; make `nav.wiki` the "Second Brain & Anki" label.
  - Update `i18nProvider`/`i18n-types`/`UiPrimitives` tests to the new keys; remove the `AppNav` arrow-key test with the component.
  - Run `localeParity`, `i18n-types`, `i18nProvider`, and the full gate.

- [x] **T033 [REFACTOR] Zero hardcoded interface copy audit**
  - Grep the new/changed components for JSX text, `aria-label="`, `title="`, and `placeholder="` literals; every one must be `t('...')`.
  - Confirm learner/model content is rendered verbatim and never translated.
  - Gate.

## Phase 5: Visual Finish & Verification (P1)

- [x] **T034 [REFACTOR] Theme and craft-floor pass**
  - Apply the `@theme` tokens; warm hairlines; accent focus rings; themed selection/caret; one drawer motion moment with `prefers-reduced-motion` fallback.
  - Verify contrast (body/placeholder ≥4.5:1), 65–75ch body measure, balanced headings, tabular numerals, 44 px targets, no horizontal scroll at 320 px, and all states (empty, error, loading, disabled, focus, open/closed).
  - Run the `impeccable` detector on changed UI files and fix mechanical findings.

- [x] **T035 [REFACTOR] Final quality gate**
  - Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build` with the local `VITE_*` variables cleared.
  - Verify zero hardcoded JSX strings, 100 % `es.json`/`en.json` parity, and `git status` clean apart from the intended feature files.
  - Record the total green test count.

- [x] **T036 [SHIP] Commit and publish**
  - `git add .`
  - `git commit -m "feat(ux): mobile-first shell, hidden nav drawer, session history calendar and footer docs (spec 007)"`
  - `git push origin main`
  - Report the commit hash, test total, and visual summary.
