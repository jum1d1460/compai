# Implementation Plan: Second Brain Core & i18n Foundation

**Branch**: `001-second-brain` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-second-brain/spec.md`

## Summary

Build the pure data foundation of CompAI in four modules: the strict `CompAIMemory` type, the preset-driven memory factory, the defensive JSON parser/normalizer, and the i18next dictionaries plus parity test. This phase ships **no I/O, no React, no Drive client, and no persistence**. Every function is deterministic and unit-testable without mocks. All user-facing copy comes from `src/locales/es.json` and `src/locales/en.json`; no string literal ships in a component.

The work follows the constitution's TDD loop: each task writes a failing Vitest test derived from a Given/When/Then scenario, then the minimum implementation, then refactor under `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`.

## Technical Context

**Language/Version**: TypeScript `~7.0.2` (repo), `strict: true` required by the constitution. React 19.3.1.

**Primary Dependencies**: none added. Uses the existing `i18next` 27.2.11 and `react-i18next` 18.0.3. No schema library (no Zod, no Ajv), no validation helper.

**Storage**: Google Drive JSON files named `compai_memory_<lang_code>.json`; one record per target language. This phase defines the **in-memory contract only**. The read boundary is typed but not implemented.

**Testing**: Vitest 5.1.2, React Testing Library 16.3.3, jsdom 31.0.1 (`vitest.config.ts`).

**Target Platform**: Browser SPA built by Vite. Vite in the repo is `^8.4.0`, which drifts from the constitution's pinned Vite 6 (see Risks).

**Project Type**: Single-project web SPA (`src/`), with colocated tests.

**Performance Goals**:
- `normalizeMemory` is O(n) over the record size; one load under 5 ms for a 1,000-entry ledger on a mid-range laptop.
- The parity test completes under 100 ms.
- No network, no filesystem, no timers anywhere in this phase.

**Constraints**:
- Every exported function is pure: same inputs → same outputs, no mutation of arguments, no global state. The single exception is `createI18n`, which builds a stateful i18next instance; it performs no I/O and touches no global singleton.
- No `any` in `src/`; `readonly` on all record fields.
- No hardcoded user-facing strings; dictionary leaves only.
- No React imports in `src/services/` or `src/config/`.
- Node and browser APIs (`crypto`, `Date`, `Intl`) are not called inside the modules; callers pass any nondeterministic value (date, id, locale) as an argument.

**Scale/Scope**: 2 UI locales, 4 dedicated presets plus 1 generic, 6 top-level memory fields, 12 reason codes, 25 edge cases.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Evidence |
| --- | --- | --- |
| I. Zero-backend client-side | PASS | No server, no network, no Drive call. The read boundary is a type only. |
| II. Language and model agnosticism | PASS | `UILocale` is a parameter; presets are data; labels live in `src/config/`; no vendor named. Dictionaries hold every visible string. |
| III. Spec-driven development | PASS | `spec.md` reviewed through the Goldfish pipeline; this plan plus `tasks.md` precede code. |
| IV. Test-first engineering | PASS | Each task maps to a Vitest test written first; no DOM needed for the pure modules. |
| V. Verification gate | PASS (with prerequisite) | Commands are `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`. See prerequisite R0. |
| Technology stack | PASS | No dependency added, `pnpm` only, pinned libraries untouched. |
| Second Brain persistence | PASS | File-name contract honored in `fileName`; no cross-language read or write. |
| Directory boundaries | PASS | Files land in `src/types/`, `src/config/`, `src/services/`, `src/locales/`. Services import no React. |

### Prerequisite R0 — repository drift that blocks the gate

The constitution records two known drifts and a third exists in the verification command. These MUST be fixed in a separate change before the Definition of Done can be met; the plan does not hide them:

1. `tsconfig.app.json` lacks `"strict": true`, so `pnpm tsc --noEmit` cannot enforce Principle V.
2. `package.json` pins `vite ^8.4.0` while the constitution pins Vite 6.
3. `tsc --noEmit` at the repository root reads a solution-style `tsconfig.json` with `files: []`, so it checks nothing. The gate needs `tsc -b --noEmit` or a per-project invocation.

CONSTITUTION GATE: **CONDITIONAL PASS** — the plan's design violates no principle; the verification gate is inoperable until R0 is fixed. No Complexity Tracking entry is needed because the plan introduces no deliberate violation.

## Project Structure

### Documentation (this feature)

```text
specs/001-second-brain/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   ├── memory-contract.md
│   └── i18n-contract.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 output (/speckit.tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── types/
│   ├── memory.ts             # CompAIMemory, LanguageRef, diagnostics, results
│   └── i18n.ts               # LocaleKey union, dictionary shape
├── config/
│   ├── languagePresets.ts    # 4 dedicated presets + generic fallback
│   ├── defaultMemory.ts      # createDefaultMemory()
│   └── i18n.ts               # i18next instance configuration
├── services/
│   ├── memoryValidator.ts    # parse + normalize + load (pure)
│   └── uiLocale.ts           # resolveUiLocale() (pure)
├── locales/
│   ├── es.json
│   └── en.json
└── test/
    ├── setup.ts
    ├── languagePresets.test.ts
    ├── defaultMemory.test.ts
    ├── memoryValidator.test.ts
    ├── uiLocale.test.ts
    └── localeParity.test.ts
```

**Structure Decision**: Single project, no backend. The four modules the user asked for map to `src/types/memory.ts`, `src/config/defaultMemory.ts`, `src/services/memoryValidator.ts`, and `src/config/i18n.ts` + `src/locales/*.json`. Presets and the locale resolver are split out because the factory and the validator both consume them and neither may import React or touch the DOM.

## Phase 0: Research

Output: [research.md](./research.md). Decisions resolved there:

| ID | Unknown | Decision |
| --- | --- | --- |
| R1 | Validation approach | Hand-written type guards; no schema library |
| R2 | Immutability model | `readonly` interfaces plus copy-on-write helpers |
| R3 | JSON edge handling | Strip BOM, reject non-objects, `JSON.parse` with a caught error |
| R4 | Reason-code typing | String-literal union, exhaustive switch in tests |
| R5 | i18next v27 API | `init({ lng, fallbackLng, resources, parseMissingKeyHandler, missingKeyHandler, interpolation })` |
| R6 | Locale resolution | Pure function over `{ cached, browser, stored }`; detection happens at the edge |
| R7 | Parity check | One Vitest test walking both JSON trees; fails the suite |
| R8 | Legacy handling | Normalize unversioned records to v1; no migration registry |
| R9 | Labels | Declared in presets; generic uses the raw code; no `Intl.DisplayNames` |
| R10 | Time and ids | Never generated inside pure modules; passed in |

## Phase 1: Design

Outputs: [data-model.md](./data-model.md), [contracts/memory-contract.md](./contracts/memory-contract.md), [contracts/i18n-contract.md](./contracts/i18n-contract.md), [quickstart.md](./quickstart.md).

### 1. Exact type contracts — `src/types/memory.ts`

The full file is specified in data-model.md. The exported surface is:

```ts
export const SCHEMA_VERSION = 1;

export type UILocale = 'es' | 'en';
export type Direction = 'ltr' | 'rtl';
export type Register = 'casual' | 'neutral' | 'formal';
export type Strictness = 'lenient' | 'balanced' | 'strict';
export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type FocusArea =
  | 'pronunciation' | 'grammar' | 'vocabulary'
  | 'fluency' | 'register_formality' | 'writing';
export type ErrorCategory =
  | 'grammar' | 'lexis' | 'pronunciation'
  | 'register' | 'orthography' | 'pragmatics';
export type ErrorStatus = 'active' | 'resolved';
export type CollocationStatus = 'learning' | 'mastered';
export type PresetSource = 'dedicated' | 'generic';

export interface LanguageRef {
  readonly code: string;
  readonly label: string;
  readonly direction: Direction;
}

export interface LanguageConfig {
  readonly ui_locale: UILocale;
  readonly native_language: LanguageRef;
  readonly target_language: LanguageRef;
}

export interface PedagogyConfig {
  readonly register: Register;
  readonly domain_context: string; // may be ''
  readonly strictness: Strictness;
}

export interface LearnerProfile {
  readonly current_level: CEFRLevel;
  readonly target_level: CEFRLevel;
  readonly focus_areas: readonly FocusArea[];
}

export interface ErrorLedgerEntry {
  readonly id: string;
  readonly category: ErrorCategory;
  readonly pattern: string;
  readonly correction: string;
  readonly occurrences: number; // integer >= 1
  readonly status: ErrorStatus;
  readonly last_seen: string; // ISO-8601 date
}

export interface CollocationEntry {
  readonly id: string;
  readonly expression: string;
  readonly meaning: string;
  readonly status: CollocationStatus;
}

export interface CompAIMemory {
  readonly schema_version: number; // === SCHEMA_VERSION
  readonly language_config: LanguageConfig;
  readonly pedagogy_config: PedagogyConfig;
  readonly learner_profile: LearnerProfile;
  readonly error_ledger: readonly ErrorLedgerEntry[];
  readonly collocations: readonly CollocationEntry[];
}

export type ReasonCode =
  | 'empty_file' | 'invalid_json' | 'invalid_shape' | 'invalid_version'
  | 'unsupported_future_version' | 'language_mismatch' | 'repaired_field'
  | 'dropped_entries' | 'ui_locale_fallback' | 'generic_preset'
  | 'same_language_pair' | 'invalid_target_language_code';

export interface Diagnostic {
  readonly code: ReasonCode;
  readonly field_path?: string;
  readonly key?: string;
  readonly file?: string;
}

export type MemoryOrigin = 'stored' | 'factory';

export interface FactoryResult {
  readonly memory: CompAIMemory;
  readonly preset_source: PresetSource;
}

export interface LoadResult {
  readonly memory: CompAIMemory;
  readonly origin: MemoryOrigin;
  readonly diagnostics: readonly Diagnostic[];
}

export interface LoadContext {
  readonly activeTargetLanguage: string; // BCP-47, non-empty
  readonly fileName: string;             // compai_memory_<code>.json
  readonly uiLocale: UILocale;
  readonly nativeLanguage: LanguageRef;
  readonly label: string;                // endonym for the active target
  readonly direction: Direction;
  readonly today: string;                // ISO date for any filled last_seen
}
```

`Diagnostic.detail` is intentionally absent: the spec fixes four fields, and `field_path` carries entry identity (`error_ledger[3]`).

### 2. Factory — `src/config/defaultMemory.ts`

```ts
export interface FactoryOptions {
  readonly uiLocale?: UILocale;
  readonly nativeLanguage?: LanguageRef;
}

export function createDefaultMemory(
  targetLanguageCode: string,
  options?: FactoryOptions,
): FactoryResult;
```

Behavior contract:

- Non-string or empty (after no trimming, per spec; whitespace is a valid string) throws `TypeError` with `invalid_target_language_code` in the message.
- Dedicated code → preset data, `preset_source: 'dedicated'`.
- Unknown code → generic preset with `label === targetLanguageCode`, `preset_source: 'generic'`.
- `error_ledger` and `collocations` are `[]`; `domain_context` is `''`.
- Native default is `{ code: 'es', label: 'Español', direction: 'ltr' }`.
- UI locale default comes from `resolveUiLocale({ cached: null, browser: null, stored: null })`, the only place that names `es`.
- Output is frozen (`Object.freeze` recursively) so callers cannot mutate a preset.

`src/config/languagePresets.ts` exports:

```ts
export interface LanguagePreset {
  readonly code: string;
  readonly label: string;
  readonly direction: Direction;
  readonly register: Register;
  readonly strictness: Strictness;
  readonly currentLevel: CEFRLevel;
  readonly targetLevel: CEFRLevel;
  readonly focusAreas: readonly FocusArea[];
}

export const LANGUAGE_PRESETS: Readonly<Record<string, LanguagePreset>>;
export const GENERIC_PRESET: LanguagePreset; // code '', label '', neutral defaults
export function resolvePreset(code: string): LanguagePreset;
export function isDedicatedPreset(code: string): boolean;
```

### 3. Validator — `src/services/memoryValidator.ts`

```ts
export function parseMemoryJson(raw: string | null): {
  readonly value: unknown;
  readonly diagnostics: readonly Diagnostic[];
};

export function normalizeMemory(value: unknown, ctx: LoadContext): LoadResult;

export function loadMemory(raw: string | null, ctx: LoadContext): LoadResult;
```

Pipeline, in order:

1. `raw === null` or `trim() === ''` → factory record, `empty_file`.
2. Strip a UTF-8 BOM, `JSON.parse` inside try/catch → factory record, `invalid_json`.
3. Not a plain object (array, string, number, `null`) → factory record, `invalid_shape`.
4. `schema_version` checks: non-integer → `invalid_version`; `> SCHEMA_VERSION` → `unsupported_future_version`; missing/`null`/`0` → treat as version 1 and repair.
5. `language_config.target_language.code !== ctx.activeTargetLanguage` → factory record, `language_mismatch`.
6. Field-by-field repair against presets and enums; each replacement appends `repaired_field` with `field_path`.
7. Entry-level triage: drop invalid ledger/collocation entries and duplicate ids (first wins); one `dropped_entries` per array with `field_path`.
8. Duplicate native/target code → keep the record, append `same_language_pair`.
9. Never throw; never write; never call a clock.

Determinism rule: diagnostics are ordered by pipeline stage, then by array index and field declaration order. The order is part of the contract and is asserted in tests.

### 4. i18n — `src/config/i18n.ts`, `src/locales/es.json`, `src/locales/en.json`

```ts
export const FALLBACK_LOCALE: UILocale = 'es'; // defined once, next to the resolver

export function createI18n(options?: {
  readonly lng?: UILocale;
  readonly onMissingKey?: (locale: string, key: string) => void;
}): i18n;
```

Contract:

- `resources` built from the two JSON imports; `fallbackLng: FALLBACK_LOCALE`; `lng` defaults to `FALLBACK_LOCALE`.
- `parseMissingKeyHandler: (key) => key` renders the key path when a key is missing from both dictionaries.
- `missingKeyHandler` forwards to `onMissingKey` when provided, otherwise stays silent.
- `interpolation: { escapeValue: false }`; `returnNull: false`.
- `src/locales/*.json` contain only shell copy for this phase: app title, loading state, retry, locale switcher, and the load-diagnostic notices. No markdown, no nested objects with mixed leaf types.
- Parity test walks both trees and asserts: identical leaf paths, identical `{{placeholder}}` sets per leaf, every leaf a non-empty string, and identical plural suffix sets where a key carries them.

## TDD Task Map

`tasks.md` (Phase 2) will expand each row into RED → GREEN → REFACTOR. The order below respects dependencies.

| # | Task | Test file (RED first) | Spec source |
| --- | --- | --- | --- |
| 1 | Preset catalogue and generic fallback | `languagePresets.test.ts` | FR-010, FR-011, US4 |
| 2 | Factory for the four presets | `defaultMemory.test.ts` | FR-009, FR-012, US1 |
| 3 | Factory rejection contract | `defaultMemory.test.ts` | FR-009, US1.4 |
| 4 | Pure locale resolver | `uiLocale.test.ts` | FR-031, US3.5 |
| 5 | Parse layer: BOM, empty, invalid JSON, shape | `memoryValidator.test.ts` | FR-016, Edge Cases |
| 6 | Version checks and legacy normalization | `memoryValidator.test.ts` | FR-020–FR-024 |
| 7 | Language mismatch and field repair | `memoryValidator.test.ts` | FR-018, FR-025 |
| 8 | Entry triage and duplicate ids | `memoryValidator.test.ts` | FR-006, FR-007, Edge Cases |
| 9 | Diagnostic ordering | `memoryValidator.test.ts` | FR-015 |
| 10 | Dictionaries and parity test | `localeParity.test.ts` | FR-028–FR-030, FR-035 |
| 11 | i18n init and missing-key behavior | `i18n.test.ts` | FR-031, FR-032 |

Task 11 uses `react-i18next`? No: it tests the `i18next` instance directly, no React required.

## Verification Plan

Per task: `pnpm test:run` (new test fails first), then implementation, then `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`. Feature done when all three exit `0` and the parity test is part of the suite.

## Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| R0 drift: no `strict`, Vite 8, `tsc --noEmit` checks nothing | The Definition of Done cannot be proven | Fix in a separate change before task 1; record in the PR |
| Over-repairing: the validator "fixes" data the spec says to reject | Silent data loss | Tests assert exact diagnostic lists, not just outcome |
| Diagnostic order drift | Unstable snapshots, merge churn | Order is specified per stage and asserted |
| Dictionary growth from wiki text | Parity churn | This phase only ships shell keys; long-form docs stay out |
| Frozen-object cost on large ledgers | Minor CPU | Freeze only at the factory boundary, not on every validation step |
| Learner data privacy: `pattern`, `correction`, `domain_context` are free text and later flow into third-party LLM prompts | Data disclosure | This phase defines no prompts and no logging; add a privacy classification and retention note before the prompt feature |
| Unbounded record growth | Main-thread parse cost, Drive latency, later token cost | Defer a size cap to the persistence feature; record the gap here so it is not forgotten |

## Open Specification Conflicts

The Stage 7 critic review found requirement pairs that cannot both be satisfied. They MUST be resolved in `spec.md` before the RED step for the affected task, or the tests will encode contradictory expectations.

| ID | Conflict | Plan's interim position | Affected task |
| --- | --- | --- | --- |
| C1 | US2.5/SC-005 promise a deeply equal record, but unknown top-level keys are dropped (L98) | Treat idempotence as functional: `normalize(normalize(x)) === normalize(x)`. Equality with the raw input holds only for schema-conforming input. Spec must say so | Task 6 |
| C2 | FR-020 says `unsupported_future_version`; FR-024 says `invalid_version` for the same input | Use `unsupported_future_version` only; FR-024's clause is dead because no registry ships. Spec must delete it | Task 6 |
| C3 | US1.4 wants label `Undetermined` and one diagnostic; FR-011 wants label = code and `generic_preset` | Follow US1.4: `und`/`Undetermined`, one diagnostic; FR-011 needs an explicit exception | Task 3 |
| C4 | FR-013 says the native-language `es` default and the UI-locale `es` fallback must both live only in the FR-031 resolver | Split the rule: the UI-locale literal lives in the resolver; the native-language default lives in `defaultMemory.ts`. Spec must reword | Task 4 |
| C5 | FR-031 lets the record's `ui_locale` override a browser-cached value; on two devices the two stores can disagree | Follow FR-031 (record wins, cache updated); document the momentary switch as a known consequence. No write path ships here | Task 4 |
| C6 | FR-011 forces `direction: ltr` for every non-preset language, including RTL scripts | Follow the spec and record the limitation. Direction derivation for non-preset codes is out of scope for this feature | Task 1 |

These are specification defects, not plan choices. Fixing them is a spec amendment; the plan does not silently overrule the approved document.

## Complexity Tracking

No constitution violations. R0 is repository drift, tracked as a prerequisite, not a design exception.
