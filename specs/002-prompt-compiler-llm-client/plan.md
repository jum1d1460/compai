# Implementation Plan: Prompt Compiler & Agnostic LLM Client

**Branch**: `002-prompt-compiler-llm-client` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-prompt-compiler-llm-client/spec.md`, plus the requester brief that names `LLMConfig`, `ChatMessage`, `StudioTurnResponse`, and `LLMClientResult<T>`. Section 7.0 reconciles those names with the normative Type Contracts.

## Summary

Ship two decoupled modules over the Feature 001 `CompAIMemory` record:

1. `src/services/promptBuilder.ts` — two pure, deterministic builders (`buildWrittenStudioPrompt`, `buildVoiceBridgePrompt`) that share one internal rendering core for the five common sections, then append only their mode-specific sections.
2. `src/services/llmClient.ts` — one stateless transport over an injectable `fetch` for any OpenAI-compatible `/chat/completions` endpoint, with `AbortController` timeouts, defensive markdown-fence stripping, strict response/JSON validation, and five typed `LLMError` codes mapped to stable i18n keys.

Supporting changes: strict contracts in `src/types/llm.ts`, five new `llm.errors.*` keys in both dictionaries, a `LOCALE_KEYS` update, and deterministic unit tests that never touch the network. No React, no new dependency, no Drive I/O, no persistence of `memory_updates`.

Every task follows the constitution's RED → GREEN → REFACTOR loop and ends at the gate `pnpm test:run` + `pnpm tsc` + `pnpm oxlint`.

## Technical Context

**Language/Version**: TypeScript `~7.0.2` with `strict: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, `noUnusedLocals: true`. React 19.3.1 is present in the repo but is **not imported** by this feature.

**Primary Dependencies**: none added. Native `fetch`, `AbortController`, `setTimeout`/`clearTimeout`, `JSON.parse`. Existing `i18next` 27.2.11 only for key typing; no validation library (no Zod, no Ajv).

**Storage**: none. The client is stateless between calls; prompts are strings; `memory_updates` are returned to the caller and never persisted here. `LLMClientConfig` will be owned by the future settings store (`localStorage`); this feature only accepts it.

**Testing**: Vitest 5.1.2 + jsdom 31.0.1 (`vitest.config.ts`), no new test tooling. `fetch` is injected through `LLMClientDeps.fetchImpl`; `globalThis.fetch` is only exercised in one stub test. Timeouts use `vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync()`.

**Target Platform**: Browser SPA built by Vite. Repository drift persists: `vite ^8.4.0` is installed while the constitution pins Vite 6; the `tsc` script is `tsc -b --noEmit`.

**Project Type**: Single-project web SPA (`src/`), tests colocated under `src/test/`.

**Performance Goals**:
- Prompt compilation is O(n log n) over the ledger (one filtered copy + one sort) and O(n) over collocations; < 2 ms for a 1,000-entry ledger.
- Endpoint normalization and JSON extraction are O(len(content)); no regex backtracking risk (fence scan is a linear index walk).
- Zero import-time work: no module-level I/O, clock read, or randomness.

**Constraints**:
- Pure builders: no I/O, no clock, no randomness, no `Intl`, no `toLocaleString`, no `localeCompare`, LF-only `\n`, input never mutated (Feature 001 records are deep-frozen).
- No `any` in `src/`; temporary assertions in tests use `as unknown as Response` at exactly one helper.
- No vendor name and no human language literal in generated prompts; every learner-specific value comes from `CompAIMemory`.
- `LLMError.message === i18nKey`; errors carry no provider body, headers, or API key.
- Tests must not perform real network access.

**Scale/Scope**: 2 prompt builders, 8 + 9 prompt sections, 2 exported selectors, 5 typed error codes, 5 i18n keys, 1 client factory, 2 public client methods, ~30 edge cases from the spec.

**NEEDS CLARIFICATION**: none. The four naming deviations from the brief are resolved in §7.0; the spec defects found by review are recorded in §12 with an interim position for each.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Evidence |
| --- | --- | --- |
| I. Zero-backend client-side | PASS | The client calls a user-configured endpoint directly from the browser. No server, no proxy, no key embedded in source. Key lives only in the caller-supplied config object. |
| II. Language and model agnosticism | PASS | No vendor name or language literal in prompts or code. Language values are read from `language_config`; the endpoint is fully parameterized. User-facing error copy ships only in `src/locales/*.json`; Voice Bridge prompt text is an English artifact, not UI copy (see §12 P6). |
| III. Spec-driven development | PASS | Spec exists and was reviewed; this plan and the Phase 0/1 artifacts precede code. Open spec conflicts are listed in §12 rather than silently reinterpreted. |
| IV. Test-first engineering | PASS | Every task in §8 names a test file and a spec clause. All tests are deterministic and network-free; `fetch` is injectable. |
| V. Verification gate | PASS (with prerequisite R0) | `pnpm test:run`, `pnpm tsc`, `pnpm oxlint`. `tsconfig.app.json` now has `strict: true`; Vite major drift remains and is tracked in Risks. |
| Technology stack | PASS | `pnpm` only; no dependency added; pinned majors untouched. |
| Second Brain persistence | PASS | No Drive access, no file naming, no cross-language read. `CompAIMemory` is an input, never written. |
| Prompt compiler purity | PASS | Both builders are pure and share one rendering core; determinism rules in §7.1. |
| Product voice and register | PASS | Prompt boilerplate keeps the supportive-peer voice while formality follows `register`; strictness drives correction severity. |
| Directory boundaries | PASS | `src/types/`, `src/services/`, `src/locales/`, `src/test/` only. No React import in services. |

### Prerequisite R0 — repository drift

1. `package.json` still pins `vite ^8.4.0` against the constitution's Vite 6. This feature does not change it; the gate must not be reported as clean while the drift stands. Fix in a separate change.
2. `pnpm tsc` is `tsc -b --noEmit`; it must be run from the repository root so both project references are checked.
3. `src/test/i18n-types.test.ts` pins the locale key union to exactly 11 keys. Adding five `llm.errors.*` keys makes it fail **by construction** until task T11 updates the union and the length. That is a planned edit, not a weakened test.

CONSTITUTION GATE: **CONDITIONAL PASS** — no design violation; the gate is runnable and R0 items are tracked. No Complexity Tracking entry is required.

## Project Structure

### Documentation (this feature)

```text
specs/002-prompt-compiler-llm-client/
├── plan.md                      # This file
├── spec.md                      # Input (reviewed)
├── research.md                  # Phase 0 output
├── data-model.md                # Phase 1 output
├── quickstart.md                # Phase 1 output
├── contracts/
│   ├── prompt-builder-contract.md
│   ├── llm-client-contract.md
│   └── llm-i18n-contract.md
├── checklists/
│   └── requirements.md          # Existing
├── review/                      # Existing review reports
└── tasks.md                     # Phase 2 output (/speckit.tasks, not created here)
```

### Source Code (repository root)

```text
src/
├── types/
│   ├── memory.ts                    # EDIT: export ERROR_CATEGORIES tuple; derive ErrorCategory from it
│   ├── i18n.ts                      # EDIT: append five llm.errors.* keys to LOCALE_KEYS
│   └── llm.ts                       # NEW: config, messages, results, errors, studio response, guard
├── services/
│   ├── memoryValidator.ts           # EDIT: import ERROR_CATEGORIES instead of the private copy
│   ├── promptBuilder.ts             # NEW: constants, selectors, shared core, two builders
│   └── llmClient.ts                 # NEW: normalization, config validation, transport, JSON extraction, settle
├── locales/
│   ├── es.json                      # EDIT: llm.errors.* copy
│   └── en.json                      # EDIT: llm.errors.* copy
└── test/
    ├── fixtures/
    │   └── memoryFixture.ts         # NEW: deep-frozen CompAIMemory factory for prompt/client tests
    ├── promptBuilder.test.ts        # NEW
    ├── llmClient.test.ts            # NEW
    ├── writtenStudioResponse.test.ts# NEW: isWrittenStudioResponse matrix
    ├── llmTypes.test.ts             # NEW: type-level contracts and error map
    ├── i18n-types.test.ts           # EDIT: 11 → 16 keys
    ├── localeParity.test.ts         # unchanged; covers new keys automatically
    └── __snapshots__/
        └── promptBuilder.test.ts.snap # NEW: golden prompts, added during REFACTOR
```

**Structure Decision**: Single project, no backend. `promptBuilder.ts` and `llmClient.ts` are the two modules the spec names. The Written Studio guard and its types stay in `src/types/llm.ts` because the spec's Type Contracts are normative there (deviation from the 001 "types are declaration-only" habit is recorded in §12 P1). No extra compositor module ships; system-message placement is documented in §7.4 and left to the caller, matching FR-029 and the spec assumption that the client forwards messages as-is.

## Phase 0: Research

Output: [research.md](./research.md). Decisions resolved there:

| ID | Unknown | Decision |
| --- | --- | --- |
| R1 | Schema validation approach | Hand-written type guard + small local primitives; no schema library (constitution: no new dependency) |
| R2 | Prompt duplication risk | One shared rendering core for the five common sections; public builders only append mode-specific sections |
| R3 | Determinism mechanics | Verbatim `last_seen`, code-unit string comparison (no `localeCompare`), LF-only output, no `Date`/`Intl` |
| R4 | Type guard and `LLMError` placement | `src/types/llm.ts` per normative Type Contracts; rationale and layering cost recorded |
| R5 | Markdown-fence grammar | First **non-empty** complete backtick fence; optional single-token tag; unclosed fence invalid; otherwise parse trimmed content |
| R6 | Error taxonomy | Five codes; fixed status map; `LLMError.message === i18nKey`; no cause, no body, no headers |
| R7 | Timeout mechanics | `AbortController` + `setTimeout`; timer covers connect, headers **and** body read; `clearTimeout` in `finally` |
| R8 | Test seam | Injectable `fetchImpl`; one test stubs `globalThis.fetch` to prove the default |
| R9 | Brief-vs-spec naming | Spec names canonical; short aliases from the brief + `LLMClientResult<T>` + `settle()` adapter |
| R10 | i18n scope | Five error keys only; Voice Bridge section labels are prompt constants, not dictionary keys |
| R11 | Async test doubles | Typed fetch stub + minimal `Response`-shaped object; fake timers with `advanceTimersByTimeAsync` |
| R12 | Prompt regression protection | Structural section-order assertions + exported selectors + checked-in snapshots added in REFACTOR |

## Phase 1: Design

Outputs: [data-model.md](./data-model.md), [contracts/prompt-builder-contract.md](./contracts/prompt-builder-contract.md), [contracts/llm-client-contract.md](./contracts/llm-client-contract.md), [contracts/llm-i18n-contract.md](./contracts/llm-i18n-contract.md), [quickstart.md](./quickstart.md).

### 7.0 Type contracts — `src/types/llm.ts`

One file, one `ErrorCategory` import, real implementations (no `export declare`), all fields `readonly`. `erasableSyntaxOnly` forbids enums and parameter properties, so `LLMError` declares fields and assigns them in the constructor body.

```ts
import type { ErrorCategory } from './memory'

export type LLMErrorCode =
  | 'AUTH_ERROR' | 'RATE_LIMIT' | 'NETWORK_ERROR' | 'TIMEOUT_ERROR' | 'INVALID_LLM_JSON'

export type LLMErrorI18nKey =
  | 'llm.errors.auth' | 'llm.errors.rateLimit' | 'llm.errors.network'
  | 'llm.errors.timeout' | 'llm.errors.invalidJson'

export interface LLMClientConfig {
  readonly baseUrl: string
  readonly apiKey: string
  readonly model: string
  readonly timeoutMs: number
}
export type LLMConfig = LLMClientConfig          // brief alias

export interface LLMClientDeps {
  readonly fetchImpl?: typeof fetch
}

export type LLMRole = 'system' | 'user' | 'assistant'
export interface LLMMessage { readonly role: LLMRole; readonly content: string }
export type ChatMessage = LLMMessage              // brief alias

export interface LLMRequest { readonly messages: readonly LLMMessage[] }
export interface LLMResponse { readonly content: string }

export interface LLMClient {
  readonly config: LLMClientConfig
  complete(request: LLMRequest): Promise<LLMResponse>
  completeJSON<T>(request: LLMRequest, validate: (value: unknown) => value is T): Promise<T>
}

export interface LLMErrorInfo {
  readonly code: LLMErrorCode
  readonly i18nKey: LLMErrorI18nKey
  readonly httpStatus?: number
}

export type LLMClientResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: LLMErrorInfo }

export class LLMError extends Error implements LLMErrorInfo {
  readonly code: LLMErrorCode
  readonly i18nKey: LLMErrorI18nKey
  readonly httpStatus?: number
  constructor(info: LLMErrorInfo) {
    super(info.i18nKey)
    this.name = 'LLMError'
    this.code = info.code
    this.i18nKey = info.i18nKey
    this.httpStatus = info.httpStatus
  }
}

export type CorrectionTier = 'grammar' | 'naturalness' | 'domain_precision'
export interface Correction {
  readonly original: string
  readonly corrected: string
  readonly tier: CorrectionTier
  readonly explanation: string
}
export interface NewErrorSuggestion {
  readonly category: ErrorCategory
  readonly pattern: string
  readonly correction: string
}
export interface CollocationSuggestion {
  readonly expression: string
  readonly meaning: string
}
export interface MemoryUpdates {
  readonly new_errors: readonly NewErrorSuggestion[]
  readonly suggested_collocations: readonly CollocationSuggestion[]
}
export interface WrittenStudioResponse {
  readonly reply: string
  readonly corrections: readonly Correction[]
  readonly memory_updates: MemoryUpdates
}
export type StudioTurnResponse = WrittenStudioResponse   // brief alias

export function isWrittenStudioResponse(value: unknown): value is WrittenStudioResponse
```

`isWrittenStudioResponse` rules (FR-045):

- Rejects non-plain-object values: `null`, arrays, strings, numbers, booleans.
- `reply`: non-empty string after `trim()`; whitespace-only rejected.
- `corrections`: array; each element a plain object with non-empty `original`, `corrected`, `explanation` and `tier ∈ {grammar, naturalness, domain_precision}`.
- `memory_updates`: plain object with both arrays present; each new error has `category ∈ ERROR_CATEGORIES`, non-empty `pattern`, non-empty `correction`; each collocation has non-empty `expression`, non-empty `meaning`.
- Unknown extra keys at any level are ignored.
- Empty `corrections` and empty update arrays are accepted.
- Never throws for any `unknown` input; every access goes through `isPlainObject` first.

`ERROR_CATEGORIES` becomes the single runtime source in `src/types/memory.ts`:

```ts
export const ERROR_CATEGORIES = ['grammar','lexis','pronunciation','register','orthography','pragmatics'] as const
export type ErrorCategory = (typeof ERROR_CATEGORIES)[number]
```

`memoryValidator.ts` imports it and deletes its private copy; existing validator tests must stay green (task T1).

### 7.1 Prompt compiler — `src/services/promptBuilder.ts`

Public surface:

```ts
export const MAX_ACTIVE_ERRORS = 5
export const MAX_RELEVANT_COLLOCATIONS = 5

export function selectActiveErrors(memory: CompAIMemory): readonly ErrorLedgerEntry[]
export function selectLearningCollocations(memory: CompAIMemory): readonly CollocationEntry[]

export function buildWrittenStudioPrompt(memory: CompAIMemory): string
export function buildVoiceBridgePrompt(memory: CompAIMemory): string
```

The two selectors are exported so FR-004/FR-006 ordering is asserted directly instead of through text search (review C-18). The public prompt boundary remains the two builder strings.

**Selection algorithm**

```text
active = memory.error_ledger.filter(e => e.status === 'active')
sorted = [...active].sort(byOccurrencesDesc, byLastSeenDesc, byIdAsc)
return sorted.slice(0, MAX_ACTIVE_ERRORS)
```

- Copy before sort: Feature 001 freezes records, so sorting in place throws.
- `occurrences` descending is numeric.
- `last_seen` descending uses `<` / `>` code-unit comparison, **not** `localeCompare`; values are emitted verbatim and are ISO-8601 by Feature 001's contract.
- `id` ascending uses the same code-unit comparison.
- Learning collocations: filter `status === 'learning'`, preserve stored order, `slice(0, MAX_RELEVANT_COLLOCATIONS)`.

**Section order (machine-checked, unique `## ` headers)**

| # | Written Studio | Voice Bridge |
| --- | --- | --- |
| 1 | `## Role` | `## Role` |
| 2 | `## Language pair` | `## Language pair` |
| 3 | `## Learner profile` | `## Learner profile` |
| 4 | `## Pedagogy` | `## Pedagogy` |
| 5 | `## Active error priorities` | `## Active error priorities` |
| 6 | `## Relevant collocations` | `## Conversational pacing` |
| 7 | `## Correction policy` | `## Oral correction policy` |
| 8 | `## Response contract` | `## Pronunciation and prosody focus` |
| 9 | — | `## Portability` |

Tests extract `^## (.+)$` lines and compare the exact array, so a header mentioned in body text cannot satisfy the assertion.

**Shared core**: `renderContextSections(memory): readonly string[]` renders sections 1–5 for both builders. Public builders are `[...context, ...modeSpecific].join('\n\n')`. A test asserts the five shared sections are character-identical across both prompts for the same memory (review M6).

**Determinism rules**

- No `Date`, `Intl`, `toLocaleString`, `toISOString`, `Math.random`, `crypto`, or environment reads.
- `last_seen` rendered verbatim as `recorded <date>`.
- Output separators are exactly `'\n\n'` between sections and `'\n'` inside lists; no trailing newline.
- All values are resolved by template interpolation into plain strings; no unresolved `{{...}}`, `[TODO]`, `TBD`, or `FIXME` may survive (FR-003), and no **template** placeholder may remain. Values legitimately empty in memory are handled by explicit empty-state sentences, not by leaving a hole (§12 P8).
- Static behavioral text lives in module-level `const` blocks. No learner value, language name, or vendor name appears in them (FR-002 as clarified in §12 P7).

**Content contract** (exact sentences and per-section layout live in the contract doc):

- **Role**: supportive, direct, non-condescending peer; formality follows the stored `register`; technical accuracy enforced when `domain_context` is non-empty.
- **Language pair**: native and target code, label, direction; reply in target, explanations in native.
- **Learner profile**: `current_level`, `target_level`, focus areas joined with `, `; empty → "No focus areas are configured; use the language pair and levels only."
- **Pedagogy**: `register`, `strictness`, `domain_context` verbatim; empty domain → "No specialised domain is configured: forbid `domain_precision` corrections."
- **Active error priorities**: top-five list with `category`, `pattern`, `correction`, `occurrences`, `recorded <last_seen>`; framed as priorities to watch, never as text to quote. Empty → "No active errors are recorded."
- **Relevant collocations** (written only): `expression` — `meaning`; framed as expressions to reuse. Empty → "No collocations are in learning."
- **Correction policy** (written only): three-tier definitions plus the strictness mapping table; `domain_precision` forbidden when the domain is empty.
- **Response contract** (written only): one bare JSON object, no prose, no fence; schema skeleton uses non-linguistic placeholders; `memory_updates` limited to genuinely new items.
- **Conversational pacing** (voice only): short turns, natural pauses, no monologues, at most one question at a time, learner may interrupt.
- **Oral correction policy** (voice only): never interrupt, recast naturally, at most one item per learner turn, prioritise ledger patterns, continue the conversation.
- **Pronunciation and prosody focus** (voice only): derived from target code/label/direction and focus areas; `pronunciation` → segmental accuracy and corrective recasts; `fluency` → rhythm and flow; otherwise natural stress, rhythm, intonation; `direction === 'rtl'` → respect right-to-left reading and script direction.
- **Portability** (voice only): standalone plain text, no JSON/structured output, no reference to CompAI screens, storage, Drive, or vendor syntax.

Strictness mapping (rendered text, single source in the module):

| `strictness` | Rendered policy |
| --- | --- |
| `lenient` | Only grammar problems that block meaning; one item at most; add brief encouragement. |
| `balanced` | Grammar and naturalness when meaning is clear; skip cosmetic issues. |
| `strict` | Grammar, naturalness, and domain precision, including minor naturalness issues. |

### 7.2 LLM client — `src/services/llmClient.ts`

Public surface:

```ts
export const CHAT_COMPLETIONS_PATH = '/chat/completions'
export const ERROR_I18N_KEYS: Readonly<Record<LLMErrorCode, LLMErrorI18nKey>>
export function normalizeChatEndpoint(baseUrl: string): string
export function createLLMClient(config: LLMClientConfig, deps?: LLMClientDeps): LLMClient
export function settle<T>(operation: () => Promise<T>): Promise<LLMClientResult<T>>
```

Internal (not exported): `assertValidConfig`, `buildHeaders`, `requestCompletion`, `extractAssistantContent`, `extractJsonPayload`, `mapHttpStatus`, `toLLMError`, `createInvalidJsonError`.

**Configuration validation (FR-032, synchronous, before any request)**

Throws `TypeError('invalid_llm_config: <field> ...')` when:

- `baseUrl` is not a string, or `baseUrl.trim()` is empty.
- `model` is not a string, or `model.trim()` is empty.
- `apiKey` is not a string.
- `timeoutMs` is not a **finite positive** number (`<= 0`, `NaN`, `Infinity`, `'5000'` all rejected).

The factory throws; `complete()` never sees an invalid config. No network call occurs on this path.

**Endpoint normalization (FR-031, literal spec algorithm)**

```text
t = baseUrl.trim()
if t.endsWith('/chat/completions') return t
return t.replace(/\/+$/, '') + '/chat/completions'
```

| Input | Output |
| --- | --- |
| `https://api.example.com/v1` | `https://api.example.com/v1/chat/completions` |
| `https://api.example.com/v1/` | same |
| `https://api.example.com/v1///` | same |
| `  https://api.example.com/v1  ` | same |
| `https://api.example.com/v1/chat/completions` | unchanged |
| `https://api.example.com/v1/chat/completions///` | unchanged path (suffix check runs before slash stripping) |

Query strings, fragments, and non-`/chat/completions` chat paths are **not** rewritten; they are documented residual limitations (§11, review C-14/N4) because FR-031 forbids any other rewriting and the spec's SC-005 matrix does not cover them. URL parsing is deliberately **not** used: it would silently diverge from the specified algorithm.

**Request (FR-030)**

- `POST` to the normalized endpoint.
- Headers: `Content-Type: application/json`; `Authorization: Bearer <apiKey>` only when `apiKey !== ''`.
- Body: `JSON.stringify({ model, messages: request.messages, stream: false })`.
- Signal: internal `AbortController.signal`.

**Timeout (FR-037)**

- `const controller = new AbortController()`; `timedOut = false`; `const timer = setTimeout(() => { timedOut = true; controller.abort() }, timeoutMs)`.
- The timer stays armed through `fetch` **and** `res.json()`, so a stalled body read is also bounded.
- `clearTimeout(timer)` runs in `finally` on every path.
- When the timer fired, the rejection is `TIMEOUT_ERROR`; `AbortError` without `timedOut` is a transport failure → `NETWORK_ERROR`.

**Response handling (FR-033, FR-040)**

1. `if (!response.ok) throw mapHttpStatus(response.status)` — body is never read on non-2xx.
2. `let payload; try { payload = await response.json() } catch { throw invalidJson() }` — but if `timedOut` is true, throw timeout instead.
3. `extractAssistantContent(payload)`: requires a plain object, `choices` array with at least one element, `choices[0].message.content` a **string**. Anything else → `INVALID_LLM_JSON`. The content may be `''`; `complete()` resolves with it (review C-31), and `completeJSON()` rejects because parsing an empty body fails.
4. Every thrown value inside the operation is funnelled through `toLLMError`: `LLMError` passes through; timeout flag → `TIMEOUT_ERROR`; everything else (sync `TypeError` from `fetch`, `Headers`, DNS/CORS rejection, `SyntaxError` from body decode) → `NETWORK_ERROR`. `LLMError` is the only rejection shape that escapes (FR-038).

**HTTP → code map (FR-039)**

| Status | Code | i18n key |
| --- | --- | --- |
| `401`, `403` | `AUTH_ERROR` | `llm.errors.auth` |
| `429` | `RATE_LIMIT` | `llm.errors.rateLimit` |
| `408`, `504` | `TIMEOUT_ERROR` | `llm.errors.timeout` |
| any other non-2xx | `NETWORK_ERROR` (with `httpStatus`) | `llm.errors.network` |
| transport rejection | `NETWORK_ERROR` (no status) | `llm.errors.network` |
| abort by internal timer | `TIMEOUT_ERROR` | `llm.errors.timeout` |
| unusable `2xx` body / bad content | `INVALID_LLM_JSON` | `llm.errors.invalidJson` |

**JSON extraction (FR-034/FR-035)**

`extractJsonPayload(content: string): unknown`:

1. If `content.trim() === ''` → throw `INVALID_LLM_JSON`.
2. Linear scan for fenced blocks. Grammar: an opening fence is ≥3 consecutive backticks at the start of a line, followed by an optional single-token tag (no spaces) and an end of line. The body runs to the first subsequent line starting with an equal-or-longer backtick run. Nested fences are not supported.
3. If at least one **complete** fence exists, take the **first non-empty** body (after `trim()`), ignore all prose outside it. An opening fence with no closing fence does not count as a complete block.
4. If no complete fence exists, parse `content.trim()` as-is. Prose around an unfenced object is **not** recovered → `INVALID_LLM_JSON`.
5. `JSON.parse` inside `try/catch`; a `SyntaxError` → `INVALID_LLM_JSON`.
6. Return the parsed value without forcing object-ness. Object-ness is the **guard's** job, which keeps `completeJSON` schema-agnostic (the Written Studio guard rejects `null`, arrays, strings, numbers). This preserves both FR-034 and the edge case list.

`completeJSON` runs extraction, then the guard; a guard that throws is caught and converted to `INVALID_LLM_JSON` (FR-034). No provider text, stack, or parsed value is attached to the error.

**`settle` adapter**: `try { return { ok: true, data: await operation() } } catch (error) { if (error instanceof LLMError) return { ok: false, error }; throw error }`. It exists so the brief's `LLMClientResult<T>` has a real producer and the future store can branch without `try/catch`. Non-`LLMError` throws are re-thrown (they are bugs, not transport failures).

**Statelessness**: `createLLMClient` closes over a frozen copy of the config and the resolved `fetchImpl`, creates all per-call state locally, and imports no React.

### 7.3 i18n additions — `src/locales/es.json`, `src/locales/en.json`, `src/types/i18n.ts`

Exactly five new leaves under a new `llm.errors` object (FR-043a). Both files identical in structure. `LOCALE_KEYS` grows to 16 entries (FR-043c). The existing parity test covers them with no change (FR-043b).

| Key | `es` | `en` |
| --- | --- | --- |
| `llm.errors.auth` | `No pudimos autenticar con el proveedor. Revisa tu clave de API.` | `We couldn't authenticate with the provider. Check your API key.` |
| `llm.errors.rateLimit` | `El proveedor está limitando las solicitudes. Espera un momento y vuelve a intentarlo.` | `The provider is rate-limiting requests. Wait a moment and try again.` |
| `llm.errors.network` | `El endpoint no pudo completar la solicitud. Revisa la conexión o la configuración.` | `The endpoint could not complete the request. Check your connection or configuration.` |
| `llm.errors.timeout` | `La solicitud tardó demasiado y se canceló. Inténtalo de nuevo.` | `The request took too long and was cancelled. Try again.` |
| `llm.errors.invalidJson` | `La respuesta del modelo no tiene el formato esperado.` | `The model's response does not have the expected format.` |

`llm.errors.network` copy is deliberately cause-neutral so a `400`/`404`/`500` does not claim a connectivity fault (review C-15/N5).

**No Voice Bridge dictionary keys.** The nine prompt section headers are prompt constants, not UI strings: the feature ships no screen, and the spec explicitly excludes prompt localization. Adding `voiceBridge.*` keys now would create unused dictionary surface that no test or component consumes. The mapping is recorded in the i18n contract so Feature 003 (UI) knows the labels are English artifacts and must localize only the surrounding chrome.

### 7.4 Data flow and composition

```text
CompAIMemory (Feature 001, deep-frozen)
   │
   ├─ buildWrittenStudioPrompt(memory) ──► string ─┐
   └─ buildVoiceBridgePrompt(memory)    ──► string ─┤
                                                    ▼
caller builds messages: [{ role: 'system', content: prompt },
                         { role: 'user', content: learnerText }]
   │
   ▼
createLLMClient(config, deps).complete / .completeJSON(request, isWrittenStudioResponse)
   │                                        │
   │ ok                                     └─► WrittenStudioResponse
   └─ LLMError(code, i18nKey) ──► UI resolves t(i18nKey); no literal copy
```

- The client does **not** build or reorder messages; system-message placement is the caller's contract (spec assumption, review C-11). No compositor ships in this feature.
- `LLMClientConfig` is produced by the future settings store; this feature only validates it synchronously.
- `memory_updates` are returned, never persisted. De-duplication against the ledger is the persistence feature's job (spec edge case).

## 8. TDD Task Map

`tasks.md` (Phase 2) expands each row into RED → GREEN → REFACTOR. Order respects dependencies.

| # | Task | Test file (RED first) | Spec source |
| --- | --- | --- | --- |
| T1 | Single-source `ERROR_CATEGORIES`; validator reuses it | `src/test/memoryValidator.test.ts` (regression) | FR-045, review M4 |
| T2 | Type contracts, aliases, `LLMClientResult`, `LLMError` shape | `src/test/llmTypes.test.ts` | Type Contracts, FR-041, brief §1 |
| T3 | `isWrittenStudioResponse` accepts/rejects matrix | `src/test/writtenStudioResponse.test.ts` | FR-045, Edge Cases 133–145 |
| T4 | Test fixture factory + selection rules (filter/sort/slice, frozen input) | `src/test/promptBuilder.test.ts` | FR-004, FR-006 |
| T5 | Shared context sections + section order for both prompts | `src/test/promptBuilder.test.ts` | FR-008, FR-010, FR-012 |
| T6 | Written Studio empty states, strictness mapping, domain rule, three tiers, response contract | `src/test/promptBuilder.test.ts` | FR-011, FR-013–FR-021 |
| T7 | Voice Bridge pacing, oral correction, prosody/focus areas, RTL, no-JSON/no-vendor | `src/test/promptBuilder.test.ts` | FR-022–FR-028 |
| T8 | Determinism: two calls byte-identical, no clock/Intl/localeCompare, no placeholders, no mutation | `src/test/promptBuilder.test.ts` | FR-001, FR-003, SC-001 |
| T9 | Config validation (sync `TypeError`, no request) + endpoint normalization | `src/test/llmClient.test.ts` | FR-029, FR-031, FR-032 |
| T10 | Request shape, headers (with/without key), body, default `globalThis.fetch` | `src/test/llmClient.test.ts` | FR-030, FR-036 |
| T11 | Assistant content extraction + HTTP status mapping + transport/abort mapping | `src/test/llmClient.test.ts` | FR-033, FR-039, FR-040 |
| T12 | Timeout with fake timers: abort, `TIMEOUT_ERROR`, timer cleared on success and failure | `src/test/llmClient.test.ts` | FR-037, US3.5 |
| T13 | JSON extraction grammar + `completeJSON` + throwing guard + `settle` | `src/test/llmClient.test.ts` | FR-034, FR-035, brief §1 |
| T14 | Locale keys: dictionaries, `LOCALE_KEYS`, parity, key↔code map | `src/test/i18n-types.test.ts`, `src/test/localeParity.test.ts`, `src/test/llmTypes.test.ts` | FR-042, FR-043 |
| T15 | Snapshots for a five-record prompt matrix (added in REFACTOR) | `src/test/__snapshots__/promptBuilder.test.ts.snap` | SC-001–SC-004 |

## 9. Testing Strategy

### 9.1 Prompt tests (pure, no mocks)

- Fixture factory `makeMemory(overrides)` returns a deep-frozen `CompAIMemory` built from `createDefaultMemory('de-DE')` with deterministic ids, counts, and ISO dates.
- Selection: exact id sequence for ties (`occurrences` 7/7/2 → `last_seen` desc → `id` asc), > 5 active → top five, resolved excluded.
- Sections: extract `^## (.+)$` headers and compare arrays; assert each required dynamic value appears; assert resolved errors and mastered collocations never appear.
- Purity: call twice, compare `===`; snapshot input with `structuredClone` before/after; confirm no throw on frozen input.
- Anti-literal: assert prompts contain none of `openai`, `anthropic`, `gemini`, `mistral`, `cohere`, `groq`, `ollama`, `deepseek` (case-insensitive), no `{{`, and the voice prompt contains no `json`.
- Shared core: for the same memory, the five shared section blocks are identical strings in both outputs.

### 9.2 Client tests — mocking `fetch`

Primary seam (FR-036):

```ts
const fetchMock = vi.fn<typeof fetch>()
const client = createLLMClient(config, { fetchImpl: fetchMock })
```

Response doubles: one helper builds a minimal `Response`-shaped object, so no test depends on a server or on jsdom's `Response` quirks:

```ts
function stubResponse(init: {
  status: number
  body?: unknown
  json?: () => Promise<unknown>
}): Response {
  const ok = init.status >= 200 && init.status < 300
  return {
    ok,
    status: init.status,
    json: init.json ?? (() => Promise.resolve(init.body)),
  } as unknown as Response
}
```

The single `as unknown as Response` lives in this helper; `any` is not used.

Default-transport test: `vi.stubGlobal('fetch', fetchMock)`; `afterEach` runs `vi.unstubAllGlobals()`.

### 9.3 Timeouts with fake timers

```ts
beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

const pending = client.complete({ messages })
await vi.advanceTimersByTimeAsync(config.timeoutMs)
await expect(pending).rejects.toMatchObject({ code: 'TIMEOUT_ERROR', i18nKey: 'llm.errors.timeout' })
expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
```

Timer-clearing assertions: on success, `expect(vi.getTimerCount()).toBe(0)`; on HTTP failure, the same. A stalled-body test resolves `fetch` immediately but returns a `json()` promise that never settles; advancing the clock must reject with `TIMEOUT_ERROR`, proving the timer covers the body read.

Never mix fake timers with `await` on a real delayed promise; use `advanceTimersByTimeAsync` so microtasks flush.

### 9.4 Error-leak tests

For every failure path: `message === i18nKey`, `error instanceof LLMError`, `error.code` exact, `error.httpStatus` exact when applicable, and `JSON.stringify(error)` plus `String(error)` contain neither the API key (`sk-test-secret`) nor the provider body marker (`PROVIDER_BODY_MARKER`).

### 9.5 Regression protection

Structural header arrays + value assertions land in RED/GREEN. Checked-in snapshots for five records (empty ledger, tie-break, six active errors, RTL voice, empty domain) are added in REFACTOR, after the structural assertions pass, so a snapshot cannot substitute for acceptance evidence.

## 10. Verification Plan

Per task:

1. Write the failing test; run `pnpm test:run -- <file>` and confirm it fails for the right reason (missing export, wrong code, missing key).
2. Implement the minimum; re-run the file.
3. Run the full gate from the repository root: `pnpm test:run`, `pnpm tsc`, `pnpm oxlint`.

Feature is done only when all three exit `0`, the parity test is green with 16 keys, and the prompt fixtures contain zero placeholders and zero vendor names.

## 11. Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| `complete()` contract is contradictory in the spec (string vs `Promise<LLMResponse>`) | Tests and implementation disagree on assertion shape | Plan fixes `Promise<LLMResponse>`; §12 P2 requires a spec amendment before T11's RED step |
| Prompt free text (`domain_context`, `pattern`, `correction`, `expression`, `meaning`) is interpolated unescaped | Prompt-injection text gains instruction authority | Out of spec scope; recorded in §12 P11 with a recommended amendment (delimited data block + newline policy + caps). No logging or persistence ships here, limiting blast radius |
| `last_seen` is a bare `string` with no format invariant | Tie-break order is only chronological for ISO dates; `toLocaleDateString` would break determinism | Emit verbatim, compare code units, never format; Feature 001 stores ISO. Test asserts identical bytes under two `TZ` values |
| Endpoint normalization mangles URLs with query/fragment or non-standard chat paths | Silent `NETWORK_ERROR` on valid gateway URLs | Follow FR-031 literally; document unsupported shapes in the contract and Assumptions; recommend a Feature 003 amendment that parses `URL` |
| Fenced-block extractor grammar drifts between tests and implementation | `INVALID_LLM_JSON` inconsistency | Grammar and fixture table are fixed in the contract; unclosed fence, empty first fence, prose outside, multiple fences are explicit tests |
| `LLMError` and guard live in `src/types/` despite the 001 layering habit | Future code may put more runtime logic in `types/` | One-line boundary note in the file and §12 P1; the rest of `types/llm.ts` stays declaration-only |
| `config.apiKey` is exposed on the client (spec contract) | DevTools/serialization disclosure | Follow spec; recommend a redacted accessor in a later amendment (§12 P12). Errors still never contain the key |
| Adding `LOCALE_KEYS` breaks the pinned 11-key test | Red gate until updated | T14 updates the union and length deliberately; parity test adds no weakening |
| `locales` copy claims a network fault for `400/404/500` | Misleading localized message | `llm.errors.network` authored cause-neutrally; `httpStatus` preserved on the error for the caller |
| Frozen memory causes a runtime throw on in-place sort | First test run fails confusingly | Copy-before-sort is explicit in the selection algorithm and covered by a frozen-fixture test |
| Vite 8 vs constitution's Vite 6 | Gate "PASS" is conditional | Tracked under R0; not silently fixed in this feature |

## 12. Open Specification Conflicts

These are specification defects, not plan choices. Each has an interim position so implementation can proceed; the spec must be amended before the corresponding RED step or the tests will encode a contradiction. IDs use `P` to distinguish them from the review report's `C-xx` findings.

| ID | Conflict | Interim position | Affected task |
| --- | --- | --- | --- |
| P1 | Normative Type Contracts put `LLMError` and `isWrittenStudioResponse` in `src/types/llm.ts`, while 001 keeps `types/` declaration-only | Follow the spec. The class and guard are shipped there; `types/memory.ts` gains only a runtime tuple constant. Record the layering cost | T2, T3 |
| P2 | FR-033/US2.6 say `complete()` resolves "as a string"; the Type Contract says `Promise<LLMResponse>` | Use `Promise<LLMResponse>` with `.content`. Spec must reword FR-033 and US2.6 | T11 |
| P3 | Brief names `LLMConfig`, `ChatMessage`, `StudioTurnResponse`; spec names `LLMClientConfig`, `LLMMessage`, `WrittenStudioResponse` | Spec names are canonical; brief names ship as `export type` aliases. Both directions refer to one shape | T2 |
| P4 | Brief requires `LLMClientResult<T>`; the spec's client throws `LLMError` and has no result envelope | Additive: the union ships in `types/llm.ts` and is produced by `settle()`. Throwing methods remain the spec contract | T2, T13 |
| P5 | Prompt demands "no markdown fence" (FR-016) while the client accepts fenced JSON (FR-035) | Both stay: prompt is strict, client is tolerant. Documented as defense in depth, not a contradiction in behaviour | T6, T13 |
| P6 | Brief asks for "Voice Bridge label" i18n keys; spec excludes prompt localization and ships no Voice Bridge UI | Ship the five error keys only. Voice Bridge section headers are module constants; UI chrome keys are deferred to Feature 003 | T14 |
| P7 | FR-002 forbids embedding "a pedagogy default that is not present in the record", but FR-009/013/023/024/026 mandate static policy text | Read FR-002 as "no learner value is defaulted or substituted". Static persona/tier/pacing boilerplate lives in named constants with no learner value, language name, or vendor name | T4–T8 |
| P8 | FR-003 forbids "an empty required value", yet FR-015 requires behaviour for an empty `domain_context` | FR-003 is scoped to template artifacts (`{{...}}`, `[TODO]`). Legitimately empty memory values render through the explicit empty-state sentences | T6, T8 |
| P9 | Type Contract blocks use `export declare` and a duplicate/unused `ErrorCategory` import in the first block; copied verbatim they fail `tsc` under `noUnusedLocals`/`verbatimModuleSyntax` | Plan's §7.0 is the single corrected module: one import, real implementations, no ambient declarations | T2 |
| P10 | `LLMErrorInfo` duplicates every field of `LLMError` | Kept: `LLMErrorInfo` is the constructor payload and the `LLMClientResult` error shape; the class implements it once. No second edit site for field names | T2 |
| P11 | Memory-derived free text is injected with no escaping or delimiters | Out of scope per spec. Recorded as a risk with a recommended amendment (delimited data block, newline policy, per-field caps). Tests must not assert sanitization that does not ship | T6–T8 |
| P12 | `LLMClient.config` exposes `apiKey` while FR-041 protects it in errors | Follow the spec contract; note the residual exposure and recommend a redacted accessor in a later amendment. Errors remain key-free | T2, T9 |
| P13 | `408`/`504` map to `TIMEOUT_ERROR` though the client did not time out | Follow FR-039. `httpStatus` is preserved so the UI can disambiguate later; copy stays neutral | T11 |
| P14 | `last_seen` has no format invariant in 001, yet ordering and rendering assume ISO-8601 | Emit verbatim and compare code units; document that correctness depends on the 001 writer's ISO contract | T4, T6 |
| P15 | Voice Bridge exports personal error history to third-party tools with no disclosure requirement | Out of scope for compilation; recorded under Risks and recommended as a UI disclosure requirement in Feature 003. This feature adds no logging or persistence | — |

## Complexity Tracking

No constitution violations. R0 items are repository drift, tracked as prerequisites, not design exceptions.
