---

description: "Task list for feature 001-second-brain"
---

# Tasks: Second Brain Core & i18n Foundation

**Input**: Design documents from `/specs/001-second-brain/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: TDD is mandatory (AGENTS.md Gate 3). Every task below is split into [RED], [GREEN], and [REFACTOR]. The REFACTOR step always ends with `pnpm test:run`, `pnpm tsc --noEmit`, and `pnpm oxlint` green.

**Organization**: Tasks are grouped by user story so each story is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US4, mapped to the spec's user stories
- Every task names the exact file path it touches

## Canonical constraints

Field rules live in [data-model.md](./data-model.md). Tasks cite `Entity.field` instead of restating them. Where a task adds a rule, it says so.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: make the verification gate real before any feature code exists. Plan prerequisite R0.

- [X] T001 Enable TypeScript strict mode and prove the gate catches errors, in `tsconfig.app.json`
  - [RED] Add `src/test/strictProbe.ts` containing `export const probe: string = 1;`. Run `pnpm tsc --noEmit`. Confirm it exits `0`, which proves strict checking is not active.
  - [GREEN] Add `"strict": true` to `tsconfig.app.json`. Re-run `pnpm tsc --noEmit`. Confirm it now fails on the probe.
  - [REFACTOR] Delete the probe. Run `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`; all three exit `0`.
- [X] T002 Make `pnpm tsc --noEmit` check the project sources, in `tsconfig.json` / `package.json`
  - [RED] Add a temporary `src/test/typeProbe.ts` with an obvious type error. Run `pnpm tsc --noEmit`; confirm exit `0` (the solution-style root with `files: []` checks nothing).
  - [GREEN] Point the `tsc` script at a command that checks the app project (for example `tsc -b --noEmit`). Re-run; confirm the probe now fails.
  - [REFACTOR] Delete the probe. Run the three gate commands; all exit `0`. Note the Vite 8 vs constitution-6 drift in the PR description; do not change the Vite major in this feature.
- [X] T003 [P] Confirm Vitest and Oxlint run on an empty feature surface, in `vitest.config.ts`
  - [RED] Add `src/test/gateSmoke.test.ts` with `expect(true).toBe(false)`. Run `pnpm test:run`; confirm the suite fails.
  - [GREEN] Change the assertion to `true`. Run `pnpm test:run`; confirm it passes.
  - [REFACTOR] Keep the smoke test or fold it into the first real test file. Run all three gate commands green.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the shared type surface every story imports. No story work starts before this phase.

**⚠️ CRITICAL**: these types are the contract. Any later change starts in `data-model.md` first.

- [X] T004 Define the memory type surface in `src/types/memory.ts`
  - [RED] Write `src/test/types.test.ts` importing the module and asserting `SCHEMA_VERSION === 1` and `expectTypeOf<CompAIMemory['schema_version']>().toEqualTypeOf<number>()`. The import fails because the module does not exist.
  - [GREEN] Implement every constant, union, entity, and transport type from data-model.md sections 1–3. Cite and follow: `CompAIMemory.schema_version`, `CompAIMemory.language_config`, `CompAIMemory.pedagogy_config`, `CompAIMemory.learner_profile`, `CompAIMemory.error_ledger`, `CompAIMemory.collocations`, `LanguageRef.code`, `LanguageRef.label`, `LanguageRef.direction`, `LanguageConfig.ui_locale`, `LanguageConfig.native_language`, `LanguageConfig.target_language`, `PedagogyConfig.register`, `PedagogyConfig.domain_context`, `PedagogyConfig.strictness`, `LearnerProfile.current_level`, `LearnerProfile.target_level`, `LearnerProfile.focus_areas`, `ErrorLedgerEntry.id`, `ErrorLedgerEntry.category`, `ErrorLedgerEntry.pattern`, `ErrorLedgerEntry.correction`, `ErrorLedgerEntry.occurrences`, `ErrorLedgerEntry.status`, `ErrorLedgerEntry.last_seen`, `CollocationEntry.id`, `CollocationEntry.expression`, `CollocationEntry.meaning`, `CollocationEntry.status`, `Diagnostic.code`, `Diagnostic.field_path`, `Diagnostic.key`, `Diagnostic.file`, `FactoryResult.memory`, `FactoryResult.preset_source`, `LoadResult.memory`, `LoadResult.origin`, `LoadResult.diagnostics`, `LoadContext.activeTargetLanguage`, `LoadContext.fileName`, `LoadContext.uiLocale`, `LoadContext.nativeLanguage`, `LoadContext.label`, `LoadContext.direction`, `LoadContext.today`.
  - [REFACTOR] Remove type duplication; every union declared once. Run the three gate commands green.
- [X] T005 [P] Define the dictionary key type in `src/types/i18n.ts`
  - [RED] Write `src/test/i18n-types.test.ts` that imports `LocaleKey` and uses `expectTypeOf` to reject a key outside the union. It fails to compile because the module is missing.
  - [GREEN] Declare `LocaleKey` as the union of the shell keys listed in `contracts/i18n-contract.md`.
  - [REFACTOR] Ensure the union has no duplicate members and is exported once. Run the three gate commands green.

**Checkpoint**: `src/types/` compiles and the gate is trustworthy.

---

## Phase 3: User Story 1 — Memory isolated per target language (Priority: P1) 🎯 MVP

**Goal**: a factory produces a complete, valid record for the requested target language and touches nothing else.

**Independent Test**: `createDefaultMemory('de-DE')` returns a complete record with the German preset values; `createDefaultMemory('pt-BR')` returns the generic preset; `createDefaultMemory('')` throws the documented `TypeError`.

### Implementation

- [X] T006 [US1] Implement the preset catalogue in `src/config/languagePresets.ts`
  - [RED] Write `src/test/languagePresets.test.ts` asserting `resolvePreset('de-DE')` equals the table row and `resolvePreset('pt-BR')` returns the generic preset with `label === 'pt-BR'`. Fails: module missing.
  - [GREEN] Export `LANGUAGE_PRESETS`, `GENERIC_PRESET`, `resolvePreset`, `isDedicatedPreset`. Follow `data-model.md: LanguagePreset.code`, `LanguagePreset.label`, `LanguagePreset.direction`, `LanguagePreset.register`, `LanguagePreset.strictness`, `LanguagePreset.currentLevel`, `LanguagePreset.targetLevel`, `LanguagePreset.focusAreas`.
  - [REFACTOR] Freeze the catalogue objects; no duplicated literals across entries. Run the three gate commands green.
- [X] T007 [US1] Implement `createDefaultMemory` in `src/config/defaultMemory.ts`
  - [RED] Write `src/test/defaultMemory.test.ts` asserting for `de-DE`: `schema_version === 1`, `register === 'formal'`, `strictness === 'strict'`, levels `A2`/`B1`, `error_ledger` and `collocations` empty, `domain_context === ''`, `preset_source === 'dedicated'`. Fails: module missing.
  - [GREEN] Compose the record from `resolvePreset`; accept `options.uiLocale` and `options.nativeLanguage`; default the native reference to `{ code: 'es', label: 'Español', direction: 'ltr' }`. Follow `data-model.md: CompAIMemory.schema_version`, `CompAIMemory.error_ledger`, `CompAIMemory.collocations`.
  - [REFACTOR] Deep-freeze the result; remove any literal that duplicates a preset value. Run the three gate commands green.
- [X] T008 [US1] Implement the factory rejection contract in `src/config/defaultMemory.ts`
  - [RED] Write cases in `src/test/defaultMemory.test.ts`: `''`, `undefined`, `42`, `{}` each throw a `TypeError` whose message contains `invalid_target_language_code`; `'   '` does not throw. Fails.
  - [GREEN] Add the guard at the top of `createDefaultMemory`. Do not trim. Follow `contracts/memory-contract.md` "Errors".
  - [REFACTOR] Keep the guard a single expression; no duplicated message string. Run the three gate commands green.
- [X] T009 [US1] Prove factory purity in `src/test/defaultMemory.test.ts`
  - [RED] Add a test that calls the factory twice and asserts deep equality, and a test that freezes the options object and confirms no mutation. Fails or errors.
  - [GREEN] Make the implementation copy inputs and return a frozen record.
  - [REFACTOR] Remove any accidental shared reference between presets and returned records. Run the three gate commands green.

**Checkpoint**: US1 is testable alone with `pnpm test:run src/test/defaultMemory.test.ts`.

---

## Phase 4: User Story 2 — Defensive read of damaged or incomplete memory (Priority: P1)

**Goal**: every malformed input yields a schema-valid record, an ordered diagnostic list, and no exception.

**Independent Test**: feed `loadMemory` an empty string, invalid JSON, an array, a future version, a wrong-language record, and a bad `strictness`; every call returns a record and the documented diagnostics.

### Implementation

- [X] T010 [US2] Implement `parseMemoryJson` in `src/services/memoryValidator.ts`
  - [RED] Write `src/test/memoryValidator.test.ts` covering: `null` → `empty_file`; `'   '` → `empty_file`; `'\uFEFF{}'` → parses; `'{"a":'` → `invalid_json`; `'[]'`, `'"x"'`, `'null'` → `invalid_shape`. Fails.
  - [GREEN] Strip one BOM, wrap `JSON.parse` in try/catch, classify the root value. Never throw.
  - [REFACTOR] Keep one error boundary; no `any`. Run the three gate commands green.
- [X] T011 [US2] Implement version checks and legacy normalization in `src/services/memoryValidator.ts`
  - [RED] Add cases: `schema_version: '1'`, `1.5`, `true` → `invalid_version` + factory; `2` → `unsupported_future_version` + factory; missing/`null`/`0` → record normalized to `1` with `repaired_field` per gap. Fails.
  - [GREEN] Implement the version stage before field repair. Follow `data-model.md: CompAIMemory.schema_version` and plan conflict C1 (idempotence is functional).
  - [REFACTOR] Extract the version predicate; no coercion. Run the three gate commands green.
- [X] T012 [US2] Implement language mismatch and field repair in `src/services/memoryValidator.ts`
  - [RED] Add cases: target `fr-FR` loaded as `de-DE` → factory + `language_mismatch`; `strictness: 'extreme'` → stored + `repaired_field` at `pedagogy_config.strictness`; `domain_context: ''` accepted; unknown `focus_areas` tokens dropped in order; invalid `direction` replaced. Fails.
  - [GREEN] Compare `language_config.target_language.code` to `ctx.activeTargetLanguage` before repair. Follow `data-model.md: LanguageConfig.target_language`, `PedagogyConfig.strictness`, `PedagogyConfig.domain_context`, `LearnerProfile.focus_areas`, `LanguageRef.direction`.
  - [REFACTOR] Repair helpers per section; every replacement appends `field_path`. Run the three gate commands green.
- [X] T013 [US2] Implement entry triage in `src/services/memoryValidator.ts`
  - [RED] Add cases: ledger entry missing `pattern` dropped; `occurrences: 0`, `-1`, `1.5` dropped; duplicate ids keep the first; collocation missing `meaning` dropped; one `dropped_entries` per array with `field_path`. Fails.
  - [GREEN] Filter arrays with a single pass each; preserve sibling order. Follow `data-model.md: ErrorLedgerEntry.id`, `ErrorLedgerEntry.pattern`, `ErrorLedgerEntry.correction`, `ErrorLedgerEntry.occurrences`, `CollocationEntry.id`, `CollocationEntry.expression`, `CollocationEntry.meaning`.
  - [REFACTOR] Remove duplicate id logic by using one shared helper for both arrays. Run the three gate commands green.
- [X] T014 [US2] Implement diagnostic ordering and `same_language_pair` in `src/services/memoryValidator.ts`
  - [RED] Add a case with three faults and assert the exact code order from `contracts/memory-contract.md`; add native === target → `same_language_pair`. Fails.
  - [GREEN] Emit diagnostics in the contractual stage order; finish with the warning.
  - [REFACTOR] Assert order with a single `toEqual` of codes, not a subset check. Run the three gate commands green.
- [X] T015 [US2] Compose `loadMemory` in `src/services/memoryValidator.ts`
  - [RED] Add cases: parse failure yields `origin: 'factory'` and the parse diagnostic; invalid active code yields the `und` record and only `invalid_target_language_code`; valid input yields `origin: 'stored'`. Fails.
  - [GREEN] Call `parseMemoryJson` then `normalizeMemory`; map factory failures. Follow `contracts/memory-contract.md` and plan conflict C3.
  - [REFACTOR] Export only the three public functions; keep helpers private. Run the three gate commands green.
- [X] T016 [US2] Enforce validator determinism and non-mutation in `src/test/memoryValidator.test.ts`
  - [RED] Add: two calls deep-equal; a frozen input object does not throw; output is not the same reference as input.
  - [GREEN] Copy on write; never mutate `value`.
  - [REFACTOR] Remove any in-place `sort` or assignment. Run the three gate commands green.

**Checkpoint**: US2 is testable alone; no Drive, no clock, no network.

---

## Phase 5: User Story 3 — Fully translatable interface with guaranteed parity (Priority: P2)

**Goal**: two dictionaries with identical structure, a pure locale resolver, and a working missing-key path.

**Independent Test**: the parity test fails on an injected one-sided key and passes on the shipped files; `resolveUiLocale` follows the cached → browser → `es` order; `createI18n` renders a fallback value and the key path.

### Implementation

- [X] T017 [US3] Implement `resolveUiLocale` in `src/services/uiLocale.ts`
  - [RED] Write `src/test/uiLocale.test.ts`: cached `'en'` wins; cached `'xx'` + browser `['en-GB']` → `'en'`; all invalid → `'es'` with `fallback: true`. Fails.
  - [GREEN] Implement the pure three-step resolver with exact and primary-subtag matching. Follow `data-model.md: LanguageConfig.ui_locale` and plan conflicts C4/C5.
  - [REFACTOR] No `navigator` access; inputs only. Run the three gate commands green.
- [X] T018 [US3] Create the dictionaries in `src/locales/es.json` and `src/locales/en.json`
  - [RED] Write `src/test/localeParity.test.ts` that imports both files and asserts identical leaf paths, identical `{{placeholder}}` sets, and non-empty strings. Fails because the files are missing.
  - [GREEN] Add the shell keys from `contracts/i18n-contract.md` in both locales.
  - [REFACTOR] Keep key order identical across files; no wiki prose. Run the three gate commands green.
- [X] T019 [US3] Implement the parity failure cases in `src/test/localeParity.test.ts`
  - [RED] Add table-driven cases for an injected missing key, placeholder mismatch, non-string leaf, empty leaf, and plural-category mismatch; each must fail the check function. Fails.
  - [GREEN] Extract `diffDictionaries(es, en)` into the test or a small helper; assert each case reports the key and file.
  - [REFACTOR] One assertion helper for all five cases. Run the three gate commands green.
- [X] T020 [US3] Implement `createI18n` in `src/config/i18n.ts`
  - [RED] Write `src/test/i18n.test.ts`: a known key resolves in `es` and `en`; a key missing in `en` resolves from `es`; a key missing in both renders the key path; `onMissingKey` fires. Fails.
  - [GREEN] Use `i18next.createInstance()` with `resources`, `fallbackLng`, `parseMissingKeyHandler`, `missingKeyHandler`, `interpolation.escapeValue: false`, `returnNull: false`, `initImmediate: false`. Follow `contracts/i18n-contract.md`.
  - [REFACTOR] Export `FALLBACK_LOCALE` once; no second `'es'` literal. Run the three gate commands green.

**Checkpoint**: US3 is testable without React.

---

## Phase 6: User Story 4 — Per-language pedagogy profiles without code changes (Priority: P3)

**Goal**: prove preset values are data and that no layer duplicates them.

**Independent Test**: all four presets match the table exactly; editing `domain_context` survives a reload; adding a preset changes no other file.

### Implementation

- [X] T021 [US4] Add the preset conformance matrix in `src/test/languagePresets.test.ts`
  - [RED] Add one case per preset asserting every field from `data-model.md: LanguagePreset.register`, `LanguagePreset.strictness`, `LanguagePreset.currentLevel`, `LanguagePreset.targetLevel`, `LanguagePreset.focusAreas`, `LanguagePreset.direction`, `LanguagePreset.label`. Fails until the data is exact.
  - [GREEN] Correct any preset value that drifted.
  - [REFACTOR] Drive the matrix from one table so a new preset adds one row. Run the three gate commands green.
- [X] T022 [US4] Prove learner edits survive a reload in `src/test/memoryValidator.test.ts`
  - [RED] Add: a stored record with `domain_context: 'software engineering'` survives `loadMemory` untouched; an empty `domain_context` is accepted. Fails.
  - [GREEN] Ensure repair only triggers on invalid values, never on valid non-default values. Follow `data-model.md: PedagogyConfig.domain_context`.
  - [REFACTOR] Remove any "reset to preset" logic that runs on valid data. Run the three gate commands green.
- [X] T023 [US4] Add the no-duplicated-literal audit in `src/test/noLiteralAudit.test.ts`
  - [RED] Write a test that reads `src/config/languagePresets.ts`, extracts the four preset values, and asserts none appear in `src/services/` or `src/types/`. Fails if a literal leaks.
  - [GREEN] Move any leaked literal back into the catalogue.
  - [REFACTOR] Keep the audit read-only and fast (<100 ms). Run the three gate commands green.

**Checkpoint**: all four stories pass independently.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: close the loop against `quickstart.md` and the gate.

- [X] T024 [P] Add the `quickstart.md` scenario suite in `src/test/quickstart.test.ts`
  - [RED] Encode scenarios 1–20 from `quickstart.md` as tests. They fail where behavior is missing.
  - [GREEN] Fix only the implementation, never the scenario.
  - [REFACTOR] Group by story; keep one assertion per outcome plus its diagnostic codes. Run the three gate commands green.
- [X] T025 [P] Add the boundary tests for the unresolved spec conflicts in `src/test/specConflicts.test.ts`
  - [RED] Encode the plan's interim positions: C1 functional idempotence, C2 `unsupported_future_version` only, C3 `und`/`Undetermined`, C6 `ltr` for non-preset codes.
  - [GREEN] Align implementation.
  - [REFACTOR] Add a comment naming the spec section each test pins, so an amendment updates one place. Run the three gate commands green.
- [X] T026 Run the full gate and record the result in the PR
  - [RED] Run `pnpm test:run`; if any test fails, the task is not started.
  - [GREEN] Run `pnpm tsc --noEmit` and `pnpm oxlint`; fix violations.
  - [REFACTOR] Run all three again from a clean checkout. Report exit codes and the R0 drift status. Do not claim done while any gate is red.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: starts immediately. T001 → T002 → T003.
- **Phase 2 (Foundational)**: depends on Phase 1. Blocks all stories.
- **Phase 3 (US1)**: depends on T004. MVP.
- **Phase 4 (US2)**: depends on T004 and T006 (presets). Can start before US1's factory tasks finish if it imports the catalogue only.
- **Phase 5 (US3)**: depends on T004 and T005. Independent of US1/US2 except shared types.
- **Phase 6 (US4)**: depends on US1 (T007) and US2 (T012) for the reload test.
- **Phase 7 (Polish)**: depends on all desired stories.

### Within Each Story

- RED before GREEN, always. A test that passes before the implementation is a defect.
- Types before factories; factories before validators; dictionaries before i18n init.
- REFACTOR ends only when all three gate commands are green.

### Parallel Opportunities

- T001 is sequential (it changes the tsconfig the others rely on).
- T004 and T005 are `[P]` (different files).
- US1 and US3 can run in parallel after Phase 2.
- Within US2, T010 and T011 touch the same file, so they are sequential; the test file can grow in parallel with review.
- T024 and T025 are `[P]` (different test files).

---

## Parallel Example: User Stories 1 and 3

```bash
# After Phase 2, two developers can split:
Task: "T006 [US1] Implement the preset catalogue in src/config/languagePresets.ts"
Task: "T017 [US3] Implement resolveUiLocale in src/services/uiLocale.ts"
Task: "T018 [US3] Create the dictionaries in src/locales/es.json and src/locales/en.json"
```

---

## Implementation Strategy

### MVP First (US1)

1. Phase 1: make the gate real.
2. Phase 2: types.
3. Phase 3: presets and factory.
4. **STOP and validate**: `pnpm test:run src/test/defaultMemory.test.ts`, then the full gate. This is the first shippable slice.

### Incremental Delivery

1. US1 → factory records.
2. US2 → defensive load on top of the factory.
3. US3 → locale and dictionaries.
4. US4 → proof that pedagogy is data.
5. Polish → quickstart and conflict pins.

### Notes

- Do not add a schema library, a Drive client, React, or a write path.
- Do not resolve the open spec conflicts silently; T025 pins the interim behavior and names the spec section.
- A red gate is never "done", regardless of how much of the task works.
