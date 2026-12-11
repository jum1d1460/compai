---

description: "Task list for feature 002-prompt-compiler-llm-client"
---

# Tasks: Prompt Compiler & Agnostic LLM Client

**Input**: Design documents from `/specs/002-prompt-compiler-llm-client/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: TDD is mandatory (AGENTS.md Gate 3). Every task below is split into `[RED]`, `[GREEN]`, and `[REFACTOR]`. A task is complete only when its `[REFACTOR]` step ends with **Gate 4** green:

```bash
pnpm test:run && pnpm tsc --noEmit && pnpm oxlint
```

`pnpm tsc` maps to `tsc -b --noEmit`; it must be run from the repository root so both project references are checked.

**Organization**: Tasks are grouped by user story so each story is independently testable. The requester-mandated dependency order is preserved: **Types + i18n → Prompt Compiler (US1, then US4) → Agnostic LLM Client (US2, then US3)**. US4 is a P2 prompt-compiler story, so it runs before the client stories to keep all prompt work contiguous; it depends on US1's shared rendering core, not on the client.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US4, mapped to the spec's user stories
- Every task names the exact file path it touches
- Every `[RED]` step names the file, the scenarios, the command, and the *expected reason* for failure (missing export, wrong code, missing key, or timeout). A test that fails for the wrong reason is not RED.

## Path Conventions

Single-project SPA: `src/` at repository root, tests colocated under `src/test/`.

```text
src/types/llm.ts                     # NEW
src/types/memory.ts                  # EDIT
src/types/i18n.ts                    # EDIT
src/services/promptBuilder.ts        # NEW
src/services/llmClient.ts            # NEW
src/services/memoryValidator.ts      # EDIT
src/locales/es.json                  # EDIT
src/locales/en.json                  # EDIT
src/test/fixtures/memoryFixture.ts   # NEW
src/test/promptBuilder.test.ts       # NEW
src/test/llmClient.test.ts           # NEW
src/test/writtenStudioResponse.test.ts # NEW
src/test/llmTypes.test.ts            # NEW
src/test/i18n-types.test.ts          # EDIT
```

## Canonical constraints

Field rules live in [data-model.md](./data-model.md). Tasks cite `Entity.field` instead of restating constraints; where a task adds a rule (e.g. ordering, rendering), the addition is stated explicitly. Global rules for every task:

- No `any` in `src/`; the single `as unknown as Response` cast lives in the test response helper (plan §9.2).
- `import type` for type-only imports (`verbatimModuleSyntax`); no `enum` or parameter properties (`erasableSyntaxOnly`).
- Prompts and services never mutate their inputs; Feature 001 records are deep-frozen.
- Generated prompts use LF only, are deterministic, and carry no vendor name, no human-language literal, and no unresolved `{{…}}`, `[TODO]`, `TBD`, or `FIXME`.
- No user-facing error sentence outside `src/locales/*.json`; `LLMError.message === error.i18nKey`.
- No network in tests: transport is always injected or stubbed.
- No new dependency in `package.json`.

Feature 001 fields are cited against `src/types/memory.ts`. Feature 002 fields are cited against [data-model.md](./data-model.md) using the form `data-model.md: Entity.field`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: prove the verification gate is real before feature code exists.

- [X] T001 Confirm the verification gate and the dependency freeze in `src/test/gateSmoke.test.ts` and `package.json`
  - [RED] Temporarily add `it('probe', () => expect(false).toBe(true))` to `src/test/gateSmoke.test.ts`. Run `pnpm test:run src/test/gateSmoke.test.ts`; confirm exactly one failure, in this file, so the reported signal is not a stub.
  - [GREEN] Restore the passing assertion. Re-run the file; confirm it passes.
  - [REFACTOR] Run `git diff --stat -- package.json pnpm-lock.yaml` and confirm no dependency was added. Run Gate 4 (`pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`); all exit `0`.

---

## Phase 2: Foundational (Blocking Prerequisites) — Types + i18n

**Purpose**: the shared type surface and dictionary keys every later task imports. No prompt or client work starts before this phase.

**⚠️ CRITICAL**: these contracts are normative. Any later change starts in `data-model.md` first.

- [X] T002 [P] Single-source `ERROR_CATEGORIES` in `src/types/memory.ts` and reuse it in `src/services/memoryValidator.ts`
  - [RED] Extend `src/test/types.test.ts` to import `ERROR_CATEGORIES` and assert the exact six-tuple plus `expectTypeOf<ErrorCategory>().toEqualTypeOf<(typeof ERROR_CATEGORIES)[number]>()`. Run `pnpm test:run src/test/types.test.ts src/test/memoryValidator.test.ts`; confirm RED reason is the missing named export (not a type error in the test).
  - [GREEN] Add `export const ERROR_CATEGORIES = [...] as const` and derive `ErrorCategory` from it (`data-model.md`: §1 `ERROR_CATEGORIES`). Delete the private copy in `src/services/memoryValidator.ts` and import the new constant. Both test files pass; existing validator tests stay green.
  - [REFACTOR] Confirm exactly one runtime copy of the category list exists (`rg "orthography" src/`). Gate 4 green.

- [X] T003 [P] Implement connection, message, client, and error contracts in `src/types/llm.ts`
  - [RED] Create `src/test/llmTypes.test.ts` with type-level assertions and one runtime assertion: `LLMClientConfig` has exactly the four readonly fields; `LLMConfig`, `ChatMessage`, `StudioTurnResponse` are assignable both ways with their canonical types; `LLMClientResult<T>` discriminates on `ok`; `new LLMError({ code: 'AUTH_ERROR', i18nKey: 'llm.errors.auth', httpStatus: 401 })` has `name === 'LLMError'`, `message === i18nKey`, and the three fields. Run `pnpm test:run src/test/llmTypes.test.ts`; confirm RED reason is the missing module.
  - [GREEN] Implement plan §7.0's non-studio half with real declarations: `LLMErrorCode`, `LLMErrorI18nKey`, `LLMClientConfig` (alias `LLMConfig`), `LLMClientDeps`, `LLMRole`, `LLMMessage` (alias `ChatMessage`), `LLMRequest`, `LLMResponse`, `LLMClient`, `LLMErrorInfo`, `LLMClientResult<T>`, `LLMError`. Cite `data-model.md: LLMClientConfig.baseUrl`, `LLMClientConfig.apiKey`, `LLMClientConfig.model`, `LLMClientConfig.timeoutMs`, `LLMClientDeps.fetchImpl`, `LLMMessage.role`, `LLMMessage.content`, `LLMRequest.messages`, `LLMResponse.content`, `LLMErrorInfo.code`, `LLMErrorInfo.i18nKey`, `LLMErrorInfo.httpStatus`, `LLMError`, `LLMClientResult<T>`. Assign class fields in the constructor body (no parameter properties).
  - [REFACTOR] Every field `readonly`; `LLMError` implements `LLMErrorInfo` once; no unused imports (`noUnusedLocals`). Gate 4 green.

- [X] T004 Implement the Written Studio response types and the top-level guard in `src/types/llm.ts`
  - [RED] Create `src/test/writtenStudioResponse.test.ts`: accepts a minimal valid object with empty arrays; rejects `null`, arrays, strings, numbers, booleans; rejects missing, empty, and whitespace-only `reply`; rejects missing or non-array `corrections`; rejects missing or non-object `memory_updates`. Run `pnpm test:run src/test/writtenStudioResponse.test.ts`; confirm RED reason is the missing export.
  - [GREEN] Add `CorrectionTier`, `Correction`, `NewErrorSuggestion`, `CollocationSuggestion`, `MemoryUpdates`, `WrittenStudioResponse` (alias `StudioTurnResponse`), and `isWrittenStudioResponse` top-level checks. Cite `data-model.md: WrittenStudioResponse.reply`, `WrittenStudioResponse.corrections`, `WrittenStudioResponse.memory_updates`, `MemoryUpdates.new_errors`, `MemoryUpdates.suggested_collocations`, `Correction.tier`, `NewErrorSuggestion.category`.
  - [REFACTOR] The guard takes `unknown` and never throws; every property access is preceded by a plain-object check. Gate 4 green.

- [X] T005 Extend `isWrittenStudioResponse` with the nested-validation matrix in `src/types/llm.ts`
  - [RED] Extend `src/test/writtenStudioResponse.test.ts`: each correction rejects a missing/non-string/whitespace `original`, `corrected`, `explanation`; `tier` outside `grammar | naturalness | domain_precision` is rejected; `new_errors` rejects a non-array, a non-object element, a `category` outside the six `ERROR_CATEGORIES`, and missing/empty `pattern` or `correction`; `suggested_collocations` rejects missing/empty `expression` or `meaning`; unknown extra keys are ignored at every level; empty `corrections` and empty update arrays are accepted. Run the file; confirm RED on the newly asserted cases, not on the top-level suite.
  - [GREEN] Implement element predicates reusing `ERROR_CATEGORIES` from `src/types/memory.ts`. Cite `data-model.md: Correction.original`, `Correction.corrected`, `Correction.tier`, `Correction.explanation`, `NewErrorSuggestion.category`, `NewErrorSuggestion.pattern`, `NewErrorSuggestion.correction`, `CollocationSuggestion.expression`, `CollocationSuggestion.meaning`. Ignore unknown keys; keep empty arrays valid.
  - [REFACTOR] One shared non-empty-string helper; no duplicated category list; no `any`. Gate 4 green.

- [X] T006 [P] Add the five `llm.errors.*` keys to both dictionaries and the compile-time key list in `src/locales/es.json`, `src/locales/en.json`, and `src/types/i18n.ts`
  - [RED] Update `src/test/i18n-types.test.ts`: extend the `LocaleKey` union with the five keys and assert `LOCALE_KEYS` has length 16, still unique. Add a case importing both JSON files and asserting each `llm.errors.{auth,rateLimit,network,timeout,invalidJson}` leaf is a non-empty string in both. Run `pnpm test:run src/test/i18n-types.test.ts src/test/localeParity.test.ts`; confirm RED reason is the missing union members / missing dictionary leaves.
  - [GREEN] Add the exact `llm` → `errors` structure with the shipped copy from [contracts/llm-i18n-contract.md](./contracts/llm-i18n-contract.md) §2 to both dictionaries, and append the five keys to `LOCALE_KEYS` in the contractual order. Cite `data-model.md: LLMErrorI18nKey`. Do not weaken the length or uniqueness assertions.
  - [REFACTOR] Both files have identical key order and structure; no Voice Bridge keys (contract §7); no placeholder text. Gate 4 green.

**Checkpoint**: `src/types/` compiles, the guard is complete, and both dictionaries expose the five keys. No story work before this point.

---

## Phase 3: User Story 1 — Compile the Written Studio prompt (Priority: P1) 🎯 MVP

**Goal**: turn any `CompAIMemory` into a deterministic, fully resolved Written Studio system prompt with the eight required sections and the exact JSON response contract.

**Independent Test**: build a memory with a known language pair, non-default pedagogy, two active errors, one resolved error, and two collocations; compile twice; assert byte identity, exact header array, every dynamic value, zero resolved errors, zero mastered collocations, and no vendor name or placeholder.

### Implementation

- [X] T007 [P] [US1] Create the deep-frozen memory fixture factory in `src/test/fixtures/memoryFixture.ts`
  - [RED] Start `src/test/promptBuilder.test.ts` with a describe block importing `makeMemory` from `./fixtures/memoryFixture`; assert the default record has a deterministic language pair, one active error, one resolved error, one learning collocation, one mastered collocation, and that `Object.isFrozen` is true on the record, its ledger, and each entry. Run `pnpm test:run src/test/promptBuilder.test.ts`; confirm RED reason is the missing fixture module.
  - [GREEN] Implement `makeMemory(overrides?: DeepPartial<CompAIMemory>): CompAIMemory` on top of `createDefaultMemory('de-DE')`, with deterministic ids, ISO `last_seen` values, and a deep-freeze pass. Fixture inputs come from Feature 001 `src/types/memory.ts`: `ErrorLedgerEntry.occurrences`, `ErrorLedgerEntry.last_seen`, `ErrorLedgerEntry.status`, `CollocationEntry.status`; the projection under test is `data-model.md: ActiveErrorPriority`.
  - [REFACTOR] No `Date`, `Math.random`, or `structuredClone`-dependent ids; overrides are applied before freezing; no `any`. Gate 4 green.

- [X] T008 [US1] Implement the shared selection rules in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: `MAX_ACTIVE_ERRORS === 5` and `MAX_RELEVANT_COLLOCATIONS === 5`; `selectActiveErrors` returns ids in `occurrences` desc → `last_seen` desc → `id` asc order for a 7/7/2 tie matrix; excludes `resolved`; returns exactly five for six active entries; `selectLearningCollocations` excludes `mastered`, preserves stored order, and returns five for six entries; a frozen record does not throw and is not mutated (`structuredClone` snapshot before/after). Run the file; confirm RED reason is the missing exports.
  - [GREEN] Export both selectors and both constants. Implement filter → copy → sort (numeric `occurrences`, code-unit `<`/`>` for `last_seen` and `id`, never `localeCompare`) → `slice`. Cite `data-model.md: ActiveErrorPriority` and `RelevantCollocation`, plus §1 `MAX_ACTIVE_ERRORS` / `MAX_RELEVANT_COLLOCATIONS`. Satisfies FR-004/FR-006.
  - [REFACTOR] One comparator pair, no in-place sort of memory, no locale-dependent comparison. Gate 4 green.

- [X] T009 [US1] Implement the shared context core and the Written Studio section skeleton in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: `buildWrittenStudioPrompt` returns a string whose `^## (.+)$` headers equal exactly `['Role','Language pair','Learner profile','Pedagogy','Active error priorities','Relevant collocations','Correction policy','Response contract']`; the language-pair section contains both codes, both labels, both directions, the reply-in-target instruction, and the explanation-in-native instruction; the learner profile contains `current_level`, `target_level`, and `focus_areas` joined with `, `; the pedagogy section contains `register`, `strictness`, and the verbatim `domain_context`; empty `focus_areas` renders the explicit sentence; empty `domain_context` states that no specialised domain is configured. Run the file; confirm RED reason is the missing builder export.
  - [GREEN] Implement module-private `renderContextSections(memory)` for sections 1–5 and `buildWrittenStudioPrompt` assembling all eight sections with `'\n\n'` separators, no trailing newline. Cite `data-model.md: PromptSection.title`, `PromptSection.body`; source the values from Feature 001 `src/types/memory.ts`: `CompAIMemory.language_config`, `CompAIMemory.learner_profile`, `CompAIMemory.pedagogy_config`, `LanguageRef.code`, `LanguageRef.label`, `LanguageRef.direction`, `PedagogyConfig.register`, `PedagogyConfig.domain_context`, `PedagogyConfig.strictness`, `LearnerProfile.current_level`, `LearnerProfile.target_level`, `LearnerProfile.focus_areas`. Keep static persona text in module-level constants with no learner value, language name, or vendor name (plan §12 P7).
  - [REFACTOR] Headers emitted exactly once; no template placeholder survives; all learner values interpolated from the record. Gate 4 green.

- [X] T010 [US1] Render active-error priorities and relevant collocations with empty states in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: the top five active errors appear with `category`, `pattern`, `correction`, `occurrences`, and `recorded <last_seen>`; a sixth active entry is absent; a resolved entry appears nowhere in the whole prompt; the section frames entries as priorities to watch, not text to quote; learning collocations appear as `<expression> — <meaning>` and are framed as expressions to reuse; a mastered collocation appears nowhere; empty ledger renders exactly `No active errors are recorded.`; an all-resolved ledger renders the same sentence; empty/all-mastered collocations render exactly `No collocations are in learning.`; more than five learning collocations render the first five in stored order. Confirm RED on these assertions only.
  - [GREEN] Render section 5 from `selectActiveErrors` and section 6 from `selectLearningCollocations`; implement the two explicit empty-state sentences. Cite `data-model.md: ActiveErrorPriority`, `RelevantCollocation`; render these Feature 001 `src/types/memory.ts` fields: `ErrorLedgerEntry.category`, `ErrorLedgerEntry.pattern`, `ErrorLedgerEntry.correction`, `ErrorLedgerEntry.occurrences`, `ErrorLedgerEntry.last_seen`, `CollocationEntry.expression`, `CollocationEntry.meaning`.
  - [REFACTOR] No duplicated selection logic inside the renderer; limits come only from the constants. Gate 4 green.

- [X] T011 [US1] Implement the Written Studio correction policy in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: the section defines exactly three tiers — `grammar` (structural correctness), `naturalness` (idiomatic/native-like), `domain_precision` (accuracy inside the configured domain); `lenient` renders the meaning-blocking + encouragement policy, `balanced` renders grammar + naturalness, `strict` also covers minor naturalness and domain precision; each stored `strictness` value selects exactly one policy and no per-learner branch text leaks; with empty `domain_context`, `domain_precision` is forbidden; with non-empty `domain_context`, the domain appears verbatim and `domain_precision` is permitted; the prompt contains no vendor name. Confirm RED on the new assertions.
  - [GREEN] Add a single strictness → policy table keyed by the stored union and render it from the record. Cite Feature 001 `src/types/memory.ts`: `PedagogyConfig.strictness`, `PedagogyConfig.domain_context`, and `data-model.md: Correction.tier`. Satisfies FR-013–FR-015.
  - [REFACTOR] One policy source; no `switch` duplication in two sections; no vendor literal. Gate 4 green.

- [X] T012 [US1] Implement the Written Studio response contract in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: the response section requires exactly one bare JSON object with no surrounding prose and no markdown fence; it includes the `reply`, `corrections`, `memory_updates` skeleton with `original`, `corrected`, `tier`, `explanation`, `new_errors` (`category`, `pattern`, `correction`), and `suggested_collocations` (`expression`, `meaning`); it states that `corrections`, `new_errors`, and `suggested_collocations` may be empty; it limits `memory_updates` to genuinely new errors and newly useful collocations and forbids rewriting the full ledger; no `{{…}}` remains. Confirm RED on the new assertions.
  - [GREEN] Render the skeleton from [contracts/prompt-builder-contract.md](./contracts/prompt-builder-contract.md) §7 using non-linguistic placeholders. Cite `data-model.md: WrittenStudioResponse.reply`, `WrittenStudioResponse.corrections`, `WrittenStudioResponse.memory_updates`, `MemoryUpdates.new_errors`, `MemoryUpdates.suggested_collocations`, `Correction.original`, `Correction.corrected`, `Correction.tier`, `Correction.explanation`, `NewErrorSuggestion.category`, `NewErrorSuggestion.pattern`, `NewErrorSuggestion.correction`, `CollocationSuggestion.expression`, `CollocationSuggestion.meaning`.
  - [REFACTOR] The skeleton is emitted verbatim from one constant; the prompt forbids fences while the client will tolerate them (plan §12 P5, documented, not a contradiction). Gate 4 green.

- [X] T013 [US1] Enforce determinism, purity, and anti-literal rules for the Written Studio prompt in `src/test/promptBuilder.test.ts`
  - [RED] Add: two calls on the same record are byte-identical; output contains no `{{`, `[TODO]`, `TBD`, or `FIXME`; no vendor name from `openai|anthropic|gemini|mistral|cohere|groq|ollama|deepseek` (case-insensitive); no hardcoded human-language name outside the memory values; the input record is unchanged after compilation; `selectActiveErrors` is stable across calls. Run `pnpm test:run src/test/promptBuilder.test.ts`; confirm any genuinely missing guarantee fails and record which.
  - [GREEN] Remove any remaining clock/locale/environment dependency from `src/services/promptBuilder.ts`; emit `last_seen` verbatim; keep `'\n\n'` / `'\n'` separators.
  - [REFACTOR] Run the same file under two timezones (`TZ=UTC` and `TZ=Pacific/Kiritimati`) and confirm both pass. Add `toMatchSnapshot()` for the five-record matrix (empty ledger, tie-break, six active errors, empty domain, RTL target is added in T017) and write the snapshots with `pnpm test:run src/test/promptBuilder.test.ts -u`; review the generated `src/test/__snapshots__/promptBuilder.test.ts.snap` before committing. Gate 4 green.

**Checkpoint**: US1 is independently testable with `pnpm test:run src/test/promptBuilder.test.ts src/test/writtenStudioResponse.test.ts`. This is the MVP slice.

---

## Phase 4: User Story 4 — Compile the portable Voice Bridge prompt (Priority: P2)

**Goal**: compile the same memory into a standalone plain-text voice system prompt with nine sections, non-intrusive oral correction, and language-code-derived prosody guidance — and no JSON requirement.

**Independent Test**: compile from an empty-ledger record and from an active-error record; assert the nine headers in order, byte-identical shared sections with the Written Studio prompt, pacing/oral-correction prose, focus-area and RTL branches, and zero `json`, vendor, CompAI, storage, or Drive references.

### Implementation

- [X] T014 [US4] Implement `buildVoiceBridgePrompt` with nine sections and shared-core identity in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: `buildVoiceBridgePrompt` headers equal exactly `['Role','Language pair','Learner profile','Pedagogy','Active error priorities','Conversational pacing','Oral correction policy','Pronunciation and prosody focus','Portability']`; for the same memory, sections 1–5 are character-identical to the Written Studio prompt's sections 1–5; the output is a plain string with no trailing newline. Run the file; confirm RED reason is the missing export.
  - [GREEN] Implement the builder on top of `renderContextSections` plus four mode-specific sections. Cite `data-model.md: PromptSection.title`, `PromptSection.body`, and the §5 section-order table. Satisfies FR-008/FR-022.
  - [REFACTOR] The shared core is called, not copied; no duplicated persona/language/pedagogy text. Gate 4 green.

- [X] T015 [US4] Implement conversational pacing and oral correction rules in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: the pacing section requires short turns, natural pauses, no monologues, at most one question at a time, and allows interruption; the oral-correction section requires: never interrupt, recast naturally, at most one item per learner turn, prioritise active ledger patterns, continue the conversation after the recast; neither section mentions written corrections. Confirm RED on the new assertions.
  - [GREEN] Add both static sections with no learner value or vendor name. Satisfies FR-023/FR-024.
  - [REFACTOR] Static text lives in named constants; no sentence duplicated between the two sections. Gate 4 green.

- [X] T016 [US4] Implement pronunciation/prosody focus and portability in `src/services/promptBuilder.ts`
  - [RED] Extend `src/test/promptBuilder.test.ts`: the section names the target `code`, `label`, and `direction` and requires segmental accuracy, stress, rhythm, intonation, and connected speech; `pronunciation ∈ focus_areas` prioritises segmental accuracy and corrective recasts; `fluency ∈ focus_areas` prioritises rhythm and flow over isolated accuracy; neither present still requires natural stress, rhythm, and intonation; `direction === 'rtl'` adds the right-to-left reading/script instruction; empty `focus_areas` does not throw; the portability section states the prompt is standalone plain text, requires no JSON/structured output, and references no CompAI screen, storage, Drive, or vendor syntax. Confirm RED on the new assertions.
  - [GREEN] Derive the prosody branches from `learner_profile.focus_areas` and `target_language` only; add the portability section. Source values from Feature 001 `src/types/memory.ts`: `LearnerProfile.focus_areas`, `LanguageRef.code`, `LanguageRef.label`, `LanguageRef.direction`. Satisfies FR-025–FR-028.
  - [REFACTOR] No per-language phonetic inventory and no language literal in module constants. Gate 4 green.

- [X] T017 [US4] Enforce Voice Bridge determinism and portability in `src/test/promptBuilder.test.ts`
  - [RED] Add: two calls are byte-identical; the full prompt contains no `json` (case-insensitive), no vendor name, no `CompAI`, no `Drive`, no `localStorage`, no `{{`, and no unresolved placeholder; the five shared sections still equal the Written Studio blocks after all Voice edits; a frozen record is unchanged. Confirm RED on any guarantee not yet held.
  - [GREEN] Remove any remaining violation in `src/services/promptBuilder.ts` (for example a `JSON` mention, a vendor literal, or a storage reference).
  - [REFACTOR] Add the RTL voice record to the five-record snapshot matrix and update snapshots with `pnpm test:run src/test/promptBuilder.test.ts -u`; review the diff. Run the file under `TZ=UTC` and `TZ=Pacific/Kiritimati`; both pass. Gate 4 green.

**Checkpoint**: both prompts are independently testable and byte-stable; the prompt compiler is complete with no client dependency.

---

## Phase 5: User Story 2 — Call any OpenAI-compatible endpoint (Priority: P1)

**Goal**: one stateless typed client that normalizes the endpoint, sends exactly one `POST` per call, and returns assistant content or JSON through an injectable transport.

**Independent Test**: inject a stub `fetch`, verify URL/method/headers/body for with and without an API key, endpoint normalization for zero/one/many trailing slashes, `choices[0].message.content` extraction, fenced/bare JSON acceptance, and exactly one transport call per invocation.

### Implementation

- [X] T018 [US2] Implement `normalizeChatEndpoint` in `src/services/llmClient.ts`
  - [RED] Create `src/test/llmClient.test.ts` with the matrix from [contracts/llm-client-contract.md](./contracts/llm-client-contract.md) §3: no trailing slash, one, many, surrounding whitespace, already-ending in `/chat/completions`, and `…/chat/completions///` unchanged. Run `pnpm test:run src/test/llmClient.test.ts`; confirm RED reason is the missing export.
  - [GREEN] Implement `CHAT_COMPLETIONS_PATH = '/chat/completions'` and the literal algorithm: `trim()` → suffix check → strip trailing slashes → append one path. Cite `data-model.md: LLMClientConfig.baseUrl` and §1 `CHAT_COMPLETIONS_PATH`. Satisfies FR-031.
  - [REFACTOR] No `URL` parsing, no other rewriting; the two unsupported query/fragment shapes stay documented, not fixed. Gate 4 green.

- [X] T019 [US2] Implement `createLLMClient` configuration validation and the stateless factory in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: non-string or whitespace-only `baseUrl`; non-string or blank `model`; non-string `apiKey`; `timeoutMs` of `0`, negative, `NaN`, `Infinity`, and `'5000'` each throw synchronously a `TypeError` whose message contains `invalid_llm_config`; `fetchMock` is never called; a valid config returns a client exposing `config` and both methods. Cite `data-model.md: LLMClientConfig.apiKey` (empty string is valid), `LLMClientConfig.model`, `LLMClientConfig.timeoutMs`, `LLMClientDeps.fetchImpl`. Confirm RED reason is the missing factory.
  - [GREEN] Implement `assertValidConfig` (finite positive number check, no coercion) and a factory that freezes a copy of the config and resolves `fetchImpl` at call time. Satisfies FR-029/FR-032/FR-036.
  - [REFACTOR] Validation happens before any transport; no half-valid client; no mutation of `config`/`deps`; no React import. Gate 4 green.

- [X] T020 [US2] Implement the `complete()` request shape, headers, and body in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: exactly one call per invocation; `POST` to the normalized URL; `Content-Type: application/json` always; `Authorization: Bearer <key>` only for a non-empty key and absent for `''`; body is `JSON.stringify({ model, messages, stream: false })` with messages forwarded as-is; `init.signal` is an `AbortSignal`; omitting `fetchImpl` uses a stubbed `globalThis.fetch` (restore with `vi.unstubAllGlobals()`). Cite `data-model.md: LLMClientConfig.model`, `LLMClientDeps.fetchImpl`, `LLMMessage.role`, `LLMMessage.content`, `LLMRequest.messages`. Confirm RED reason is a wrong/missing request.
  - [GREEN] Implement `buildHeaders` and the request path with a per-call `AbortController`. No retry, no reordering, no message validation. Satisfies FR-030/FR-036.
  - [REFACTOR] Header construction has one branch (key present/absent); body built from config plus request only. Gate 4 green.

- [X] T021 [US2] Implement assistant-content extraction in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: a 2xx `{ choices: [{ message: { content: 'Hola' } }] }` resolves `{ content: 'Hola' }`; `content: ''` resolves `{ content: '' }`; payload not an object, missing `choices`, non-array/empty `choices`, non-object first choice, missing message, and non-string content each reject with `INVALID_LLM_JSON` and `llm.errors.invalidJson`; the body is read exactly once. Cite `data-model.md: LLMResponse.content` and §8 rules 3–7. Confirm RED reason is the missing extraction.
  - [GREEN] Implement `extractAssistantContent` with plain-object and non-empty-array checks; throw `new LLMError({ code: 'INVALID_LLM_JSON', i18nKey: 'llm.errors.invalidJson' })`. `complete()` returns `{ content }` (plan §12 P2: `Promise<LLMResponse>`). Satisfies FR-033.
  - [REFACTOR] No provider fields (`usage`, `finish_reason`) read or stored; no `any`. Gate 4 green.

- [X] T022 [US2] Implement `completeJSON` fence extraction in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts` with the grammar table from contract §6: empty/whitespace content rejects; bare JSON parses; one fenced block with and without a `json` tag parses; prose before/after a complete fence is ignored; first fence empty and second non-empty selects the second; multiple non-empty fences selects the first; an unclosed opener is not a complete block (parses trimmed content → reject for prose); `~~~` is not recognised. Use a permissive object guard so the assertions target extraction, not schema. Confirm RED reason is the missing `completeJSON`.
  - [GREEN] Implement a linear fence scan (opener `^\s*` + ≥3 backticks + optional single-token tag + EOL; closer is a line starting with an equal-or-longer backtick run), first non-empty body wins, otherwise parse trimmed content; `JSON.parse` failure → `INVALID_LLM_JSON`. Satisfies FR-035.
  - [REFACTOR] No catastrophic regex, no nested-fence support claimed; extraction returns `unknown` without forcing object-ness. Gate 4 green.

- [X] T023 [US2] Integrate the response guard into `completeJSON` in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: a bare object and a fenced object accepted by `isWrittenStudioResponse` resolve the validated value; valid JSON failing the guard rejects `INVALID_LLM_JSON`; a guard that throws rejects `INVALID_LLM_JSON` with no parsed value or stack attached; `complete` is called exactly once per `completeJSON`. Confirm RED on the guard cases.
  - [GREEN] Run extraction → parse → `validate(value)` inside `try/catch`; `false` or a throw both map to `INVALID_LLM_JSON`. Satisfies FR-034/FR-045.
  - [REFACTOR] No provider text in the error; the guard call is the only schema knowledge in the client. Gate 4 green.

- [X] T024 [US2] Implement `settle()` and prove statelessness in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: `settle` resolves `{ ok: true, data }`; converts an `LLMError` to `{ ok: false, error }` preserving `code`/`i18nKey`/`httpStatus`; re-throws a non-`LLMError`; two sequential calls produce two independent requests and no shared per-call state; the caller's `config` object is not mutated. Cite `data-model.md: LLMClientResult<T>` (success/failure variants). Confirm RED reason is the missing export.
  - [GREEN] Implement `settle<T>(operation)` exactly as contract §7 and keep the factory closure free of mutable state. Satisfies plan §12 P4.
  - [REFACTOR] Only `LLMError` is converted; no log, cache, or retry added. Gate 4 green.

- [X] T025 [US2] Implement timeout abort and timer cleanup in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts` with fake timers (`vi.useFakeTimers()` in `beforeEach`, real timers restored in `afterEach`): advancing `timeoutMs` aborts the captured signal and rejects `TIMEOUT_ERROR` / `llm.errors.timeout`; `vi.getTimerCount()` is `0` after success and after an HTTP failure; a stalled `response.json()` also times out after advancing the clock. Run with `pnpm test:run src/test/llmClient.test.ts --testTimeout=2000`; confirm RED reason is the new timeout cases hanging/failing for lack of an abort timer, not a syntax error.
  - [GREEN] Arm `setTimeout` before `fetch`, keep it through the body read, set a `timedOut` flag, abort the controller, and `clearTimeout` in `finally`. Satisfies FR-037.
  - [REFACTOR] Timer covers connect, headers, and body; a foreign abort is not misreported as a timeout (pinned in T028). Gate 4 green.

**Checkpoint**: US2 is independently testable with `pnpm test:run src/test/llmClient.test.ts`. No live network is required.

---

## Phase 6: User Story 3 — Typed, translatable errors (Priority: P2)

**Goal**: every failure yields exactly one of five typed codes, one stable i18n key, and no provider text or secret material.

**Independent Test**: drive 401, 403, 429, 408, 504, 400, 404, 500, transport rejection, foreign abort, timeout, malformed JSON, and a throwing guard; assert the exact code/key/status, `message === i18nKey`, `LLMError` as the only rejection shape, and no API key or provider marker in `String(error)` / `JSON.stringify(error)`.

### Implementation

- [X] T026 [US3] Implement the exhaustive `ERROR_I18N_KEYS` map in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmTypes.test.ts`: `ERROR_I18N_KEYS` has exactly the five codes as keys and maps each to the contractual key (`AUTH_ERROR` → `llm.errors.auth`, `RATE_LIMIT` → `llm.errors.rateLimit`, `NETWORK_ERROR` → `llm.errors.network`, `TIMEOUT_ERROR` → `llm.errors.timeout`, `INVALID_LLM_JSON` → `llm.errors.invalidJson`); a `Record<LLMErrorCode, LLMErrorI18nKey>` type assertion prevents omissions. Run the file; confirm RED reason is the missing export.
  - [GREEN] Implement the frozen record and route every `LLMError` construction through it so `message` is derived from `i18nKey`. Cite `data-model.md` §6 error mapping and §1 `LLMErrorCode` / `LLMErrorI18nKey`. Satisfies FR-042.
  - [REFACTOR] No scattered key literals in `src/services/llmClient.ts` (`rg "llm\\.errors\\." src/services`); exactly one map. Gate 4 green.

- [X] T027 [US3] Implement the HTTP status mapping matrix in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: 401 and 403 → `AUTH_ERROR` + `llm.errors.auth`; 429 → `RATE_LIMIT` + `llm.errors.rateLimit`; 408 and 504 → `TIMEOUT_ERROR` + `llm.errors.timeout`; 400, 404, 500 → `NETWORK_ERROR` + `llm.errors.network`; every case preserves `httpStatus`; non-2xx bodies are never read (a `json` spy is not called). Cite `data-model.md: LLMErrorInfo.httpStatus` and §6. Confirm RED on the new status cases.
  - [GREEN] Implement `mapHttpStatus(status)` and throw before reading the body. Satisfies FR-039 and plan §12 P13.
  - [REFACTOR] One status → code map; no duplicated numeric literals outside it. Gate 4 green.

- [X] T028 [US3] Implement transport, abort, and body-decode mapping in `src/services/llmClient.ts`
  - [RED] Extend `src/test/llmClient.test.ts`: a rejecting `fetch` → `NETWORK_ERROR` with no `httpStatus`; a synchronous `TypeError` from `fetch` → `NETWORK_ERROR`; a foreign `AbortError` (not the internal timer) → `NETWORK_ERROR`; a 2xx `response.json()` rejection → `INVALID_LLM_JSON`; the same stalled body after the timer fires → `TIMEOUT_ERROR`; a missing `globalThis.fetch` is wrapped, not thrown raw. Confirm RED on the new cases.
  - [GREEN] Funnel every thrown value through `toLLMError`: `LLMError` passes through; `timedOut` → `TIMEOUT_ERROR`; everything else → `NETWORK_ERROR` or `INVALID_LLM_JSON` at the decode boundary. Satisfies FR-040 and the "only LLMError escapes" invariant.
  - [REFACTOR] No raw `throw` of a caught provider error; no `cause` attached. Gate 4 green.

- [X] T029 [US3] Prove the no-leak and only-typed-error contract in `src/test/llmClient.test.ts`
  - [RED] Add a table over every failure path with API key `sk-test-secret` and provider marker `PROVIDER_BODY_MARKER`: `rejects.toBeInstanceOf(LLMError)`; `error.message === error.i18nKey`; `error.code` exact; `httpStatus` exact when a response was received; `String(error)`, `error.stack`, and `JSON.stringify(error)` contain neither the key nor the marker; the provider body is absent from the error object's own enumerable keys. Confirm RED where the contract is not yet met.
  - [GREEN] Remove any leaking field or message construction in `src/services/llmClient.ts`; ensure `LLMError` carries only `code`, `i18nKey`, `httpStatus`.
  - [REFACTOR] One shared assertion helper for the whole table; no `any`. Gate 4 green.

- [X] T030 [US3] Wire codes to keys to dictionaries and audit literal copy in `src/test/llmTypes.test.ts`, `src/test/localeParity.test.ts`, and `src/test/noLiteralAudit.test.ts`
  - [RED] Extend `src/test/llmTypes.test.ts`: every code in `ERROR_I18N_KEYS` exists exactly once in `LOCALE_KEYS` and resolves to a non-empty leaf in both `es.json` and `en.json`. Extend `src/test/noLiteralAudit.test.ts` to scan `src/components/`, `src/services/`, and `src/store/` for the two shipped `llm.errors.network` sentences and any literal `"401"`-style user copy, asserting zero matches outside `src/locales/`. Confirm RED reason is the missing wiring/audit assertion.
  - [GREEN] Fix any code→key mismatch; move any literal error sentence back into the dictionaries. Do not add `voiceBridge.*` keys (i18n contract §7). Satisfies FR-043/FR-044 and SC-008/SC-009.
  - [REFACTOR] The audit is read-only and deterministic; parity stays green with 16 keys. Gate 4 green.

**Checkpoint**: all four user stories are independently testable, and every failure mode maps to exactly one typed code and key. Feature behavior is complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: close the loop against `quickstart.md`, non-functional guarantees, and the gate.

- [X] T031 Add the cross-module composition harness and quickstart scenarios in `src/test/fixtures/llmHarness.ts` and `src/test/quickstart.test.ts`
  - [RED] Add `src/test/quickstart.test.ts` importing a not-yet-existing `createStubTransport`/`captureRequest` from `./fixtures/llmHarness`; encode quickstart S1–S10 as assertions, including the end-to-end path `makeMemory` → `buildWrittenStudioPrompt` → `completeJSON` over a stub returning fenced JSON → `isWrittenStudioResponse`. Run `pnpm test:run src/test/quickstart.test.ts`; confirm RED reason is the missing harness module.
  - [GREEN] Implement the typed stub transport and request capture in `src/test/fixtures/llmHarness.ts` (one `as unknown as Response` cast, no `any`); confirm all scenarios pass without product-code changes.
  - [REFACTOR] Scenarios are grouped by story and named after the quickstart section; record any scenario that only duplicates an earlier test and tighten it to assert the composition. Gate 4 green.

- [X] T032 Run the final Gate 4, review the golden prompts, and record R0 drift in `specs/002-prompt-compiler-llm-client/tasks.md`
  - [RED] From the repository root, run `pnpm test:run` and confirm zero failures; a red suite means the task is not started. Confirm `pnpm test:run src/test/i18n-types.test.ts` passes with the 16-key union and length assertion, and `pnpm test:run src/test/quickstart.test.ts` passes.
  - [GREEN] Run `pnpm tsc --noEmit` and `pnpm oxlint`; fix violations in `src/` only, never by weakening tests or the 16-key/length assertions.
  - [REFACTOR] Review `src/test/__snapshots__/promptBuilder.test.ts.snap`: five records, ordered headers, no placeholders, no vendor names, no JSON in the voice prompt. Confirm `git diff --stat -- package.json` shows no dependency. Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint` once more and record the three exit codes plus the Vite 8 vs constitution-6 drift (plan prerequisite R0) in this file's notes.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: starts immediately.
- **Phase 2 (Foundational)**: depends on Phase 1. **Blocks all stories.** T002, T003, and T006 are parallel; T004 depends on T003 (same file); T005 depends on T004 and T002 (`ERROR_CATEGORIES`).
- **Phase 3 (US1)**: depends on T002 (categories), T003–T005 (guard), and T006 (keys not strictly needed for prompts but this phase must not start before Foundational). T007 is `[P]`; T008 → T009 → T010 → T011 → T012 → T013 are sequential (same module/test file).
- **Phase 4 (US4)**: depends on US1's shared core (T008–T010) and T006. T014 → T015 → T016 → T017 are sequential (same module/test file).
- **Phase 5 (US2)**: depends on T003 (client/error types) and T006. T018 → T019 → T020 → T021 → T022 → T023 → T024 → T025 are sequential (same module/test file). Independent of the prompt compiler; ordered after it per the requester's dependency order.
- **Phase 6 (US3)**: depends on US2 (T018–T025), T006 (keys), and T026 (`ERROR_I18N_KEYS` produced by T026 itself before T027). T026 → T027 → T028 → T029 → T030 are sequential.
- **Phase 7 (Polish)**: depends on all desired stories. T031 may start once all stories are complete; T032 is last.

### User Story Dependencies

- **US1 (P1)**: after Foundational. No dependency on other stories. MVP.
- **US4 (P2)**: needs US1's `renderContextSections`; independently testable with `src/test/promptBuilder.test.ts`.
- **US2 (P1)**: after Foundational; does not import prompt code. Can start in parallel with US1 if staffed, but the mandated order keeps it after the prompt compiler.
- **US3 (P2)**: extends US2's module and error paths; cannot be completed before US2.

### Within Each Task

- RED before GREEN, always. A test that passes before the implementation is a defect; tighten the assertion.
- A RED step must fail for the named reason. A compile error unrelated to the missing export is not RED.
- REFACTOR ends only when `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint` exits `0`.
- Snapshots are written only in REFACTOR, after the structural assertions pass, and are reviewed before commit.

### Parallel Opportunities

- T002, T003, T006: different files, no mutual dependency → `[P]`.
- T007 (fixture) can run alongside T002/T003 because it imports only Feature 001 types.
- T031 starts only after all stories so the composition path exists; it is not parallel with T032, which must run last.
- No two tasks marked `[P]` write the same file. All `src/services/promptBuilder.ts` tasks are sequential; all `src/services/llmClient.ts` tasks are sequential.

---

## Parallel Example: Foundational Phase

```bash
# Three developers, one contract each:
Task: "T002 [P] Single-source ERROR_CATEGORIES in src/types/memory.ts"
Task: "T003 [P] Implement connection/error contracts in src/types/llm.ts"
Task: "T006 [P] Add llm.errors.* keys to src/locales/*.json and src/types/i18n.ts"

# Then, only after T003:
Task: "T004 Implement Written Studio response types + top-level guard"
Task: "T005 Extend guard nested-validation matrix"
```

## Parallel Example: Prompt Compiler vs LLM Client

```bash
# If staffed, after Foundational and US1's shared core:
Task: "T015 [US4] Voice Bridge pacing and oral correction in src/services/promptBuilder.ts"
Task: "T019 [US2] createLLMClient config validation in src/services/llmClient.ts"
```

---

## Implementation Strategy

### MVP First (Setup + Foundational + US1)

1. Phase 1: prove the gate.
2. Phase 2: types, guard, and dictionary keys.
3. Phase 3: Written Studio prompt (`T007`–`T013`).
4. **STOP and validate**: `pnpm test:run src/test/promptBuilder.test.ts src/test/writtenStudioResponse.test.ts`, then Gate 4. This is the first shippable slice: any memory compiles to a complete, deterministic studio prompt.

### Incremental Delivery

1. Foundational → contracts and copy ready.
2. US1 → Written Studio prompt (MVP).
3. US4 → Voice Bridge prompt (prompt compiler complete).
4. US2 → transport, extraction, JSON, timeout (client success path).
5. US3 → typed error taxonomy, i18n wiring, leak audit (feature complete).
6. Polish → quickstart composition, snapshots, final gate.

### Notes

- Do not add a schema library, a React import, a retry layer, streaming, or Drive I/O.
- Do not resolve plan §12 conflicts silently: each owning task names the interim position it pins (`P2`→T021, `P3`→T003, `P5`→T012/T022, `P8`→T009/T013, `P13`→T027, `P14`→T008/T013, `P15`→T017/T024).
- The 11 → 16 key change is planned, not a weakened test (plan R0.3); T006 and T032 must keep the length assertion.
- A red gate is never "done", regardless of how much of the task works.

---

## T032 Final Gate Notes (2026-12-11)

- `pnpm test:run` → exit `0` (17 test files, 337 tests).
- `pnpm test:run src/test/i18n-types.test.ts` → exit `0` (16-key union, length and uniqueness assertions intact).
- `pnpm test:run src/test/quickstart.test.ts` → exit `0` (16 tests, quickstart S1–S10).
- `pnpm tsc --noEmit` → exit `0` (run from the repository root; both project references checked).
- `pnpm oxlint` → exit `0`.
- Golden snapshot review: `src/test/__snapshots__/promptBuilder.test.ts.snap` holds six snapshots — the five-record written matrix (empty ledger, tie-break, six active errors, empty domain, RTL target) plus the RTL voice prompt. Ordered headers present, no unresolved `{{...}}` placeholders, no vendor names, no `json` in the voice prompt.
- R0 drift recorded: `package.json` still pins Vite `^8.4.0` while `AGENTS.md` states Vite 6; this feature does not change it. The `tsc` script is `tsc -b --noEmit` (pre-existing working-tree change) and must be run from the repository root. No dependency was added (`git diff --stat -- package.json` shows only the pre-existing script line).
- TDD verification notes: the T013, T017, T023, T029 and T030 assertion sets passed on first run because the guarantees had already been enforced by the preceding tasks; no additional production change was required for those checkpoints.
