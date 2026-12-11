# Feature Specification: Prompt Compiler & Agnostic LLM Client

**Feature Branch**: `002-prompt-compiler-llm-client`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Feature 002: Prompt Compiler & Agnostic LLM Client. Especifica dos módulos desacoplados que consumen CompAIMemory (Feature 001): (1) un compilador de prompts 100% puro que construye el system prompt del estudio escrito y un prompt portátil para Voice Bridge; (2) un cliente LLM tipado contra cualquier endpoint OpenAI-compatible, con parseo defensivo y errores tipados mapeados a claves i18n."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Compilar el prompt del Estudio Escrito desde la memoria (Priority: P1)

A learner opens the Written Studio for a target language. The application turns the active `CompAIMemory` record into a complete system prompt that tells any OpenAI-compatible model who the learner is, which language pair is active, how strict to be, which recurring errors to watch, and exactly which JSON object to return.

**Why this priority**: The Written Studio cannot produce a usable lesson, correction set, or memory update without this prompt. It is the contract between the learner's stored Second Brain and any model endpoint.

**Independent Test**: Build a memory record with a known language pair, pedagogy values, learner profile, two active errors, one resolved error, and two learning collocations; compile the Written Studio prompt twice and verify the two outputs are byte-identical, contain every dynamic value, include no resolved error, and request only the defined JSON schema.

**Acceptance Scenarios**:

1. **Given** a memory whose `native_language` is `{ code: "es", label: "Español", direction: "ltr" }` and whose `target_language` is `{ code: "de-DE", label: "Deutsch", direction: "ltr" }`, **When** `buildWrittenStudioPrompt(memory)` is called, **Then** the returned string names both language codes and labels and instructs the model to reply in the target language and explain corrections in the native language.
2. **Given** a memory with `register = "formal"`, `domain_context = "software engineering"`, and `strictness = "strict"`, **When** the prompt is compiled, **Then** all three values appear in the pedagogy section and the correction policy reflects the strict setting without naming any model vendor.
3. **Given** a memory with three active errors whose occurrence counts are `2`, `7`, and `7`, **When** the prompt is compiled, **Then** the active errors appear ordered by occurrence count descending and, for the tie, by `last_seen` descending, then `id` ascending.
4. **Given** a memory with six active errors and two resolved errors, **When** the prompt is compiled, **Then** exactly the top five active errors appear and no resolved error appears anywhere in the prompt.
5. **Given** a memory with `error_ledger: []` and `collocations: []`, **When** the prompt is compiled, **Then** compilation succeeds, the error section states that no active errors are recorded, and the collocation section states that no collocations are in learning.
6. **Given** a memory with two collocations whose statuses are `learning` and `mastered`, **When** the prompt is compiled, **Then** only the `learning` collocation appears.
7. **Given** a memory whose `domain_context` is the empty string, **When** the prompt is compiled, **Then** the prompt identifies that no specialized domain is configured and forbids `domain_precision` corrections.
8. **Given** the same memory record, **When** the prompt is compiled in two separate calls, **Then** the outputs are identical character-for-character, with no timestamp, random value, or environment-dependent text.

---

### User Story 2 - Llamar a cualquier endpoint OpenAI-compatible con un cliente tipado (Priority: P1)

A learner configures a base URL, API key, and model name. The application sends the compiled prompt to that endpoint and receives the assistant's content through one typed client that works the same way for every vendor.

**Why this priority**: Without a generic transport, the prompts cannot reach any model. The client is the only network boundary in a zero-backend product and must be deterministic, testable, and vendor-neutral.

**Independent Test**: Inject a stub transport and verify that a client built from `{ baseUrl, apiKey, model, timeoutMs }` sends exactly one request to the normalized `/chat/completions` endpoint with the configured model and messages; verify that base URLs with and without a trailing slash produce the same endpoint.

**Acceptance Scenarios**:

1. **Given** `baseUrl = "https://api.example.com/v1"`, **When** a chat request is completed, **Then** the request URL is `https://api.example.com/v1/chat/completions`.
2. **Given** `baseUrl = "https://api.example.com/v1/"` or `"https://api.example.com/v1///"`, **When** a chat request is completed, **Then** the request URL is the same normalized `https://api.example.com/v1/chat/completions`.
3. **Given** `baseUrl = "https://api.example.com/v1/chat/completions"`, **When** a chat request is completed, **Then** the client does not duplicate the path and uses the URL unchanged.
4. **Given** a non-empty `apiKey`, **When** the request is sent, **Then** it includes the header `Authorization: Bearer <apiKey>` and `Content-Type: application/json`.
5. **Given** an empty `apiKey`, **When** the request is sent, **Then** no `Authorization` header is sent and the request still completes.
6. **Given** a successful OpenAI-compatible response, **When** `complete()` resolves, **Then** it returns the assistant content from `choices[0].message.content` as a string.
7. **Given** a successful response whose content is wrapped in a ```` ```json ... ``` ```` markdown block, **When** `completeJSON()` is used with the Written Studio validator, **Then** the fenced content is parsed and the validated object is returned.
8. **Given** a successful response whose content is a bare JSON object, **When** `completeJSON()` is used, **Then** the object is parsed without requiring markdown fences.
9. **Given** a successful response whose content is valid JSON but does not satisfy the Written Studio schema, **When** `completeJSON()` validates it, **Then** it rejects with `INVALID_LLM_JSON`.
10. **Given** a successful response whose content is not JSON at all, **When** `completeJSON()` is used, **Then** it rejects with `INVALID_LLM_JSON`.

---

### User Story 3 - Recibir errores tipados y traducibles (Priority: P2)

A learner's endpoint rejects the key, rate-limits the request, loses connectivity, times out, or returns unusable JSON. The application receives one typed error code and one stable i18n key per failure, so the interface can show a localized message without ever displaying raw provider text.

**Why this priority**: A network boundary that leaks provider messages or throws untyped errors makes the product impossible to localize and unsafe to display. Typed errors are required before any UI can react correctly.

**Independent Test**: Drive the client through 401, 403, 429, network rejection, timeout, and malformed JSON responses; verify each produces the exact typed code and i18n key, that `message` is the key rather than human copy, and that the API key never appears in the error.

**Acceptance Scenarios**:

1. **Given** a response with status `401`, **When** the request completes, **Then** it rejects with an `LLMError` whose `code` is `AUTH_ERROR`, whose `httpStatus` is `401`, and whose `i18nKey` is `llm.errors.auth`.
2. **Given** a response with status `403`, **When** the request completes, **Then** it rejects with `AUTH_ERROR` and `llm.errors.auth`.
3. **Given** a response with status `429`, **When** the request completes, **Then** it rejects with `RATE_LIMIT`, `httpStatus: 429`, and `i18nKey: llm.errors.rateLimit`.
4. **Given** the transport rejects before any response, **When** the request completes, **Then** it rejects with `NETWORK_ERROR` and `llm.errors.network`.
5. **Given** no response arrives before `timeoutMs`, **When** the timeout fires, **Then** the request is aborted and rejects with `TIMEOUT_ERROR` and `llm.errors.timeout`.
6. **Given** a `2xx` response whose body is not valid JSON, **When** the client parses it, **Then** it rejects with `INVALID_LLM_JSON` and `llm.errors.invalidJson`.
7. **Given** a `2xx` response whose body has no `choices[0].message.content` string, **When** the client parses it, **Then** it rejects with `INVALID_LLM_JSON` and `llm.errors.invalidJson`.
8. **Given** any typed error, **When** the error is inspected, **Then** its `message` is the i18n key, it contains no provider response body, and it contains no API key.
9. **Given** `timeoutMs` is zero, negative, non-finite, or not a number, **When** the client is created or used, **Then** it throws a `TypeError` whose message contains `invalid_llm_config` and makes no network request.

---

### User Story 4 - Copiar el prompt portátil de Voice Bridge a una herramienta de voz (Priority: P2)

A learner wants to practise speaking in an external real-time voice tool. The application compiles a standalone system prompt that carries the language pair, learner profile, pedagogy, active error priorities, conversational pacing rules, non-intrusive oral correction rules, and pronunciation/prosody focus adapted to the target language code.

**Why this priority**: Voice Bridge is the spoken counterpart of the Written Studio and must work in tools the product does not control. It depends on the same memory record but uses a different, portable artifact.

**Independent Test**: Compile the Voice Bridge prompt from a memory with an empty ledger and from one with active errors; verify the output is a standalone plain-text system prompt that contains every required section in the declared order, references the target language code and direction, and contains no vendor name, no unresolved placeholder, and no JSON output requirement.

**Acceptance Scenarios**:

1. **Given** a memory with `target_language.code = "fr-FR"`, **When** `buildVoiceBridgePrompt(memory)` is called, **Then** the output names `fr-FR`, its label, and its direction in the language-pair section.
2. **Given** a memory with `learner_profile.focus_areas` containing `pronunciation` and `fluency`, **When** the prompt is compiled, **Then** the pronunciation and prosody section prioritizes segmental accuracy and rhythm/flow respectively.
3. **Given** a memory with `focus_areas` that do not include `pronunciation` or `fluency`, **When** the prompt is compiled, **Then** the section still requires natural stress, rhythm, and intonation for the target language identified by code.
4. **Given** a memory with an empty `error_ledger`, **When** the Voice Bridge prompt is compiled, **Then** the error-priority section still exists and states that no active errors are recorded.
5. **Given** a memory with active errors, **When** the prompt is compiled, **Then** the top five active errors appear in the same deterministic order as the Written Studio prompt.
6. **Given** any memory, **When** the Voice Bridge prompt is inspected, **Then** it contains conversational pacing rules, non-intrusive correction rules, and no instruction to emit JSON.
7. **Given** the same memory, **When** the prompt is compiled twice, **Then** both outputs are byte-identical.

---

### Edge Cases

Negative and boundary cases that MUST be handled deterministically:

- **Empty `error_ledger`**: prompt compilation succeeds and includes an explicit "no active errors" statement.
- **All errors `resolved`**: no error appears; the section states that no active errors are recorded.
- **More than five active errors**: exactly five appear, selected by the deterministic order.
- **Tied occurrence counts**: `last_seen` descending breaks the tie; `id` ascending breaks a remaining tie.
- **Empty `collocations`**: prompt compilation succeeds and includes an explicit "no collocations in learning" statement.
- **All collocations `mastered`**: none appear; the same explicit statement is used.
- **More than five `learning` collocations**: exactly five appear in stored order.
- **`domain_context` empty**: the prompt says no specialized domain is configured and forbids `domain_precision`.
- **`domain_context` non-empty**: `domain_precision` is permitted and the domain string appears verbatim.
- **`focus_areas` empty**: the learner profile still renders with an explicit empty list; compilation does not throw.
- **Target language `direction` is `rtl`**: the prompt instructs the voice tool to respect right-to-left reading and script direction.
- **`baseUrl` with no trailing slash**: endpoint is `baseUrl + "/chat/completions"`.
- **`baseUrl` with one or more trailing slashes**: all trailing slashes are removed before appending exactly one `/chat/completions`.
- **`baseUrl` already ending in `/chat/completions`**: the path is not duplicated.
- **`baseUrl` containing only whitespace**: configuration is invalid; `TypeError` with `invalid_llm_config`; no request.
- **Empty `apiKey`**: no `Authorization` header; request proceeds.
- **HTTP `401` or `403`**: `AUTH_ERROR`.
- **HTTP `429`**: `RATE_LIMIT`.
- **HTTP `408` or `504`**: `TIMEOUT_ERROR`.
- **Any other non-`2xx` status**: `NETWORK_ERROR` with the status recorded.
- **Transport rejection**: `NETWORK_ERROR`.
- **Timeout before response**: `TIMEOUT_ERROR`; the request is aborted.
- **`2xx` body that is not JSON**: `INVALID_LLM_JSON`.
- **`2xx` body with no assistant content**: `INVALID_LLM_JSON`.
- **Assistant content is empty or whitespace-only**: `INVALID_LLM_JSON` for `completeJSON()`.
- **Assistant content wrapped in a fenced block**: the first fenced block is parsed.
- **Fenced block without a closing fence**: `INVALID_LLM_JSON`.
- **Assistant content with prose before and after a fenced block**: the fenced block wins.
- **Assistant content with multiple fenced blocks**: the first non-empty fenced block wins.
- **JSON `null`, array, string, or number instead of an object**: `INVALID_LLM_JSON`.
- **Missing `reply`**: `INVALID_LLM_JSON`.
- **`reply` is not a non-empty string**: `INVALID_LLM_JSON`.
- **`corrections` missing or not an array**: `INVALID_LLM_JSON`.
- **Correction missing `original`, `corrected`, or `explanation`**: `INVALID_LLM_JSON`.
- **Correction `tier` outside `grammar`, `naturalness`, `domain_precision`**: `INVALID_LLM_JSON`.
- **`memory_updates` missing**: `INVALID_LLM_JSON`.
- **`memory_updates.new_errors` or `suggested_collocations` missing or not an array**: `INVALID_LLM_JSON`.
- **New-error `category` outside the six memory categories**: `INVALID_LLM_JSON`.
- **Suggested collocation missing `expression` or `meaning`**: `INVALID_LLM_JSON`.
- **Unknown extra JSON keys**: ignored; the known contract is still validated.
- **The supplied type guard throws**: `INVALID_LLM_JSON`.
- **Empty `corrections` array**: accepted.
- **Empty `memory_updates` arrays**: accepted.
- **`memory_updates` contains an error that duplicates an active ledger pattern**: structurally valid; de-duplication is the persistence layer's responsibility, not this feature's.

## Requirements *(mandatory)*

### Functional Requirements

#### A. Prompt compiler purity and shared selection rules

- **FR-001**: The system MUST expose exactly two pure prompt builders, `buildWrittenStudioPrompt(memory: CompAIMemory): string` and `buildVoiceBridgePrompt(memory: CompAIMemory): string`. Both MUST be deterministic, side-effect free, non-mutating of their input, and free of I/O, network access, clocks, randomness, and environment-dependent formatting.
- **FR-002**: Both builders MUST source every language, pedagogy, learner, error, and collocation value from the supplied `CompAIMemory`. They MUST NOT embed a vendor name, a specific human language name, a register value, a strictness value, or a pedagogy default that is not present in the record.
- **FR-003**: Both builders MUST emit the prompt sections in a fixed order and MUST resolve every value before returning. The returned string MUST NOT contain an unresolved placeholder such as `{{...}}`, `[TODO]`, or an empty required value.
- **FR-004**: The system MUST select active error priorities by filtering `error_ledger` to `status = "active"`, sorting by `occurrences` descending, then `last_seen` descending, then `id` ascending, and taking at most five entries. The limit MUST be a single named constant.
- **FR-005**: When no active errors exist, both prompts MUST still contain the error-priority section with an explicit statement that no active errors are recorded.
- **FR-006**: The system MUST select relevant collocations by filtering `collocations` to `status = "learning"`, preserving stored array order, and taking at most five entries. The limit MUST be a single named constant.
- **FR-007**: When no learning collocations exist, both prompts MUST still contain the collocation section with an explicit statement that no collocations are in learning.
- **FR-008**: The Written Studio prompt MUST include these sections in this order: role, language pair, learner profile, pedagogy, active error priorities, relevant collocations, correction policy, and response contract. The Voice Bridge prompt MUST include these sections in this order: role, language pair, learner profile, pedagogy, active error priorities, conversational pacing, oral correction policy, pronunciation and prosody focus, and portability.
- **FR-009**: Both prompts MUST describe the assistant as an informal, supportive peer ("compa") that is friendly, direct, and non-condescending, while preserving technical accuracy when a domain context and strictness are configured.
- **FR-010**: Both prompts MUST include the native language code, label, and direction and the target language code, label, and direction. Neither prompt may assume a specific language pair.

#### B. Written Studio prompt

- **FR-011**: The Written Studio prompt MUST instruct the model to reply in the target language and to write every correction `explanation` in the native language.
- **FR-012**: The Written Studio prompt MUST inject `register`, `domain_context`, and `strictness` from `pedagogy_config`, plus `current_level`, `target_level`, and `focus_areas` from `learner_profile`.
- **FR-013**: The Written Studio prompt MUST define exactly three correction tiers: `grammar` (structural correctness), `naturalness` (idiomatic or native-like phrasing), and `domain_precision` (accuracy within the configured domain context).
- **FR-014**: The Written Studio prompt MUST map `strictness` to correction behavior: `lenient` prioritizes only meaning-blocking grammar issues and offers encouragement; `balanced` covers grammar and naturalness when meaning is intact; `strict` also covers minor naturalness and domain precision. The mapping MUST be derived from the stored value, not hardcoded per learner.
- **FR-015**: When `domain_context` is empty, the Written Studio prompt MUST forbid `domain_precision` corrections. When it is non-empty, `domain_precision` MUST be permitted and the domain string MUST appear verbatim.
- **FR-016**: The Written Studio prompt MUST require the model to return exactly one JSON object with no surrounding prose and no markdown fence. The object MUST contain `reply`, `corrections`, and `memory_updates` with the exact structure defined in the Type Contracts section.
- **FR-017**: Each correction object MUST require non-empty `original`, `corrected`, and `explanation` strings plus a `tier` drawn from the three-tier union.
- **FR-018**: `memory_updates` MUST contain `new_errors` and `suggested_collocations` arrays. Both arrays MAY be empty. Each new error MUST contain `category`, `pattern`, and `correction`; each suggested collocation MUST contain `expression` and `meaning`.
- **FR-019**: The Written Studio prompt MUST instruct the model to put only genuinely new errors or newly useful collocations in `memory_updates`, and MUST NOT instruct it to rewrite the full ledger.
- **FR-020**: The Written Studio prompt MUST list the selected active errors with their category, pattern, correction, occurrence count, and last-seen date, and MUST frame them as priorities to watch rather than as text to quote mechanically.
- **FR-021**: The Written Studio prompt MUST list the selected learning collocations with their expression and meaning, and MUST frame them as expressions to reuse naturally.

#### C. Voice Bridge prompt

- **FR-022**: The Voice Bridge prompt MUST be a standalone plain-text system prompt that can be copied into an external real-time voice tool without modification, with no reference to CompAI screens, local storage, Drive, or any vendor-specific syntax.
- **FR-023**: The Voice Bridge prompt MUST instruct the voice model to keep turns short, pause naturally, avoid monologues, ask at most one question at a time, and allow the learner to interrupt.
- **FR-024**: The Voice Bridge prompt MUST require non-intrusive oral correction: do not interrupt, recast the correct form naturally, limit correction to at most one item per learner turn, prioritize active ledger patterns, and continue the conversation after the recast.
- **FR-025**: The Voice Bridge prompt MUST include a pronunciation and prosody focus section derived from the target language code, label, and direction plus the learner's `focus_areas`. It MUST require attention to segmental accuracy, stress, rhythm, intonation, and connected speech for the language identified by the target code.
- **FR-026**: When `pronunciation` is in `focus_areas`, the voice prompt MUST prioritize segmental accuracy and corrective recasts. When `fluency` is in `focus_areas`, it MUST prioritize rhythm and flow over isolated accuracy. When neither is present, the section MUST still require natural stress, rhythm, and intonation.
- **FR-027**: When the target language direction is `rtl`, the Voice Bridge prompt MUST instruct the model to respect right-to-left reading and script direction.
- **FR-028**: The Voice Bridge prompt MUST NOT request JSON, structured output, or written corrections. It MUST describe spoken behavior.

#### D. Agnostic LLM client transport

- **FR-029**: The system MUST expose a typed client factory `createLLMClient(config: LLMClientConfig, deps?: LLMClientDeps): LLMClient`, where `config` contains exactly `baseUrl`, `apiKey`, `model`, and `timeoutMs`. The client MUST be stateless between calls and MUST NOT import React.
- **FR-030**: The client MUST send a `POST` request to the normalized chat endpoint, with a JSON body containing `model`, `messages`, and `stream: false`, and with `Content-Type: application/json`. When `apiKey` is non-empty it MUST send `Authorization: Bearer <apiKey>`; when empty it MUST omit that header.
- **FR-031**: Endpoint normalization MUST trim surrounding whitespace, remove all trailing slashes from `baseUrl`, and append exactly one `/chat/completions`. If the trimmed value already ends in `/chat/completions`, it MUST be used unchanged. No other path rewriting is permitted.
- **FR-032**: The client MUST validate its configuration before any network call. A non-string, missing, or blank `baseUrl`, a non-string or blank `model`, a non-string `apiKey`, or a `timeoutMs` that is not a finite positive number MUST throw a `TypeError` whose message contains `invalid_llm_config`. No request may be made.
- **FR-033**: `complete(request)` MUST resolve to the assistant content from `choices[0].message.content` as a string. It MUST NOT interpret that content as JSON.
- **FR-034**: `completeJSON(request, validate)` MUST call `complete(request)`, extract JSON from the content, parse it, run the supplied type guard, and return the validated value. It MUST reject with `INVALID_LLM_JSON` when extraction, parsing, or validation fails, including when the type guard itself throws.
- **FR-035**: JSON extraction MUST accept a bare JSON value and a value wrapped in a markdown fenced block. When a fenced block is present, the client MUST use the first non-empty fenced block, strip an optional language tag, and ignore prose outside the fence. When no fenced block is present, the client MUST parse the trimmed content as-is.
- **FR-036**: The client MUST support an injectable `fetchImpl` through `LLMClientDeps` so tests can run without live network access. When omitted, the global `fetch` MUST be used.
- **FR-037**: The client MUST abort the request when `timeoutMs` elapses and MUST clear its timeout timer on every success and failure path.

#### E. Typed errors and localization

- **FR-038**: The system MUST define five error codes: `AUTH_ERROR`, `RATE_LIMIT`, `NETWORK_ERROR`, `TIMEOUT_ERROR`, and `INVALID_LLM_JSON`. Every failure MUST use one of these codes; no untyped rejection may escape the client.
- **FR-039**: HTTP `401` and `403` MUST map to `AUTH_ERROR`; `429` MUST map to `RATE_LIMIT`; `408` and `504` MUST map to `TIMEOUT_ERROR`; any other non-`2xx` status MUST map to `NETWORK_ERROR` with the status recorded.
- **FR-040**: A transport rejection MUST map to `NETWORK_ERROR`. A timeout abort MUST map to `TIMEOUT_ERROR`. A `2xx` response with an unusable body MUST map to `INVALID_LLM_JSON`.
- **FR-041**: Each `LLMError` MUST expose `code`, `i18nKey`, optional `httpStatus`, and a `message` that equals the `i18nKey`. The error MUST NOT contain the provider response body, request headers, or API key.
- **FR-042**: The error-to-key mapping MUST be exactly: `AUTH_ERROR` → `llm.errors.auth`, `RATE_LIMIT` → `llm.errors.rateLimit`, `NETWORK_ERROR` → `llm.errors.network`, `TIMEOUT_ERROR` → `llm.errors.timeout`, `INVALID_LLM_JSON` → `llm.errors.invalidJson`.
- **FR-043**: `src/locales/es.json` and `src/locales/en.json` MUST both contain those five keys with non-empty, user-facing translations of comparable meaning. The existing dictionary parity check MUST cover them and MUST fail if either file is missing a key. The compile-time locale key list in `src/types/i18n.ts` MUST include the five keys. Both files MUST contain this exact structure:

  ```json
  {
    "llm": {
      "errors": {
        "auth": "…",
        "rateLimit": "…",
        "network": "…",
        "timeout": "…",
        "invalidJson": "…"
      }
    }
  }
  ```

  The `…` leaves are placeholders for the localized copy authored during implementation; they MUST be replaced by non-empty strings in both locales.
- **FR-044**: No component, service, or store may display a literal English or Spanish error sentence for these failures. User-facing error text MUST resolve through the `i18nKey` with i18next.
- **FR-045**: The Written Studio response validator MUST be a pure type guard `isWrittenStudioResponse(value: unknown): value is WrittenStudioResponse` that accepts only the contract in the Type Contracts section. It MUST ignore unknown extra keys and MUST reject missing, empty, or wrongly typed required values.

### Type Contracts

The following contracts are normative. They extend the Feature 001 memory types without redefining them.

```ts
// src/types/llm.ts
import type { ErrorCategory } from './memory'

export type LLMErrorCode =
  | 'AUTH_ERROR'
  | 'RATE_LIMIT'
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'INVALID_LLM_JSON'

export type LLMErrorI18nKey =
  | 'llm.errors.auth'
  | 'llm.errors.rateLimit'
  | 'llm.errors.network'
  | 'llm.errors.timeout'
  | 'llm.errors.invalidJson'

export interface LLMClientConfig {
  readonly baseUrl: string
  readonly apiKey: string
  readonly model: string
  readonly timeoutMs: number
}

export interface LLMClientDeps {
  readonly fetchImpl?: typeof fetch
}

export type LLMRole = 'system' | 'user' | 'assistant'

export interface LLMMessage {
  readonly role: LLMRole
  readonly content: string
}

export interface LLMRequest {
  readonly messages: readonly LLMMessage[]
}

export interface LLMResponse {
  readonly content: string
}

export interface LLMClient {
  readonly config: LLMClientConfig
  complete(request: LLMRequest): Promise<LLMResponse>
  completeJSON<T>(
    request: LLMRequest,
    validate: (value: unknown) => value is T,
  ): Promise<T>
}

export interface LLMErrorInfo {
  readonly code: LLMErrorCode
  readonly i18nKey: LLMErrorI18nKey
  readonly httpStatus?: number
}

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

export declare function createLLMClient(
  config: LLMClientConfig,
  deps?: LLMClientDeps,
): LLMClient
```

```ts
// src/services/promptBuilder.ts
import type { CompAIMemory } from '../types/memory'

export const MAX_ACTIVE_ERRORS = 5
export const MAX_RELEVANT_COLLOCATIONS = 5

export declare function buildWrittenStudioPrompt(memory: CompAIMemory): string
export declare function buildVoiceBridgePrompt(memory: CompAIMemory): string
```

```ts
// Written Studio response contract (src/types/llm.ts, continued)
import type { ErrorCategory } from './memory'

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

export declare function isWrittenStudioResponse(
  value: unknown,
): value is WrittenStudioResponse
```

`Direction` and `CollocationStatus` remain defined in `src/types/memory.ts` and MUST be imported from there only where a consumer needs them; they MUST NOT be redefined in `src/types/llm.ts`.

### Key Entities

- **WrittenStudioPrompt**: The compiled, deterministic system prompt string for written study. It carries the language pair, learner profile, pedagogy, top active errors, learning collocations, correction policy, and the exact JSON response contract.
- **VoiceBridgePrompt**: The compiled, deterministic, standalone system prompt string for external real-time voice tools. It carries the same memory-derived context plus pacing, oral correction, and pronunciation/prosody rules, and requests no JSON.
- **LLMClientConfig**: The four user-owned connection parameters: `baseUrl`, `apiKey`, `model`, and `timeoutMs`.
- **LLMRequest / LLMResponse**: The stateless message list sent to the endpoint and the assistant content returned from it.
- **LLMError**: A typed failure carrying one of five codes, a stable i18n key, and an optional HTTP status, with no provider text or secret material.
- **WrittenStudioResponse**: The exact JSON object the model must return: `reply`, `corrections`, and `memory_updates`.
- **Correction**: One three-tier correction with `original`, `corrected`, `tier`, and a native-language `explanation`.
- **MemoryUpdates**: The model's proposed additions: `new_errors` and `suggested_collocations`, both possibly empty.
- **NewErrorSuggestion**: One proposed ledger error with `category`, `pattern`, and `correction`.
- **CollocationSuggestion**: One proposed collocation with `expression` and `meaning`.
- **ActiveErrorPriority**: The deterministic top-five selection of active ledger entries used by both prompts.

### Out of Scope

- Rendering the Written Studio or Voice Bridge screens.
- Persisting `memory_updates` into the error ledger or collocations; that belongs to a later persistence feature.
- Google Drive reads or writes.
- Streaming responses, retries, exponential backoff, token accounting, tool calls, images, embeddings, or multi-turn server-side conversation state.
- Vendor-specific request parameters or response fields beyond `choices[0].message.content`.
- Language-specific phonetic inventories or hardcoded per-language sound descriptions.
- Prompt localization into `es` or `en`; only user-facing error copy is localized.
- Automatic validation that the model actually wrote `explanation` in the native language or `reply` in the target language; this is enforced by prompt instruction and reviewed by tests on the compiled prompt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Compiling either prompt twice from the same memory record produces byte-identical output in 100% of tested records, including records with empty ledgers and tied error counts.
- **SC-002**: The Written Studio prompt contains 100% of the required dynamic values for every tested memory: both language codes and labels, register, domain context, strictness, current and target level, focus areas, selected active errors, and selected collocations.
- **SC-003**: The active-error selection includes exactly the top five active entries in 100% of tested ledgers and includes zero resolved entries.
- **SC-004**: The Voice Bridge prompt contains all nine required sections in the declared order for 100% of tested memories, including those with empty ledgers.
- **SC-005**: Endpoint normalization produces exactly one `/chat/completions` suffix for 100% of tested base URLs with zero, one, or many trailing slashes and for a URL that already includes the path.
- **SC-006**: Every tested failure mode yields exactly one of the five typed codes and its matching i18n key, with zero untyped rejections and zero leaked API keys or provider bodies.
- **SC-007**: Every out-of-schema response case in Edge Cases is rejected as `INVALID_LLM_JSON`, and every in-schema response, including a fenced one, is accepted.
- **SC-008**: `es.json` and `en.json` contain all five LLM error keys with identical key structure, and the parity check reports zero differences on the shipped dictionaries.
- **SC-009**: A repository audit finds zero literal user-facing LLM error sentences outside the locale dictionaries.
- **SC-010**: A learner can copy the Voice Bridge prompt into an external voice tool without editing it, and the prompt contains zero unresolved placeholders and zero vendor names.

## Assumptions

- The top-N limit is `5` for both active errors and learning collocations in this feature; making it user-configurable is out of scope.
- Active-error ordering is `occurrences` descending, then `last_seen` descending, then `id` ascending. This is deterministic even when dates are equal.
- Learning collocations preserve their stored array order rather than being sorted alphabetically.
- Prompt instruction boilerplate is written in English, while `reply` is generated in the target language and `explanation` in the native language. No human language name is hardcoded; only values from the memory record are named.
- The target language code is the only language-specific input to phonetic guidance. The compiler does not ship per-language sound inventories, keeping it compliant with the language-agnostic constraint.
- Unknown extra keys in the model's JSON object are ignored for forward compatibility; missing or wrongly typed required keys are rejected.
- Markdown-fenced JSON is accepted because many OpenAI-compatible models wrap structured output. The first non-empty fenced block wins; prose outside a fence is ignored.
- The client is stateless and sends no conversation history beyond the caller-supplied `messages`. It does not validate message content, role ordering, or an empty message list; it forwards the caller's messages as-is.
- An empty `apiKey` is valid and omits the `Authorization` header, which supports local or keyless OpenAI-compatible endpoints.
- `baseUrl` is expected to include any required API prefix such as `/v1`; the client only appends `/chat/completions`.
- `timeoutMs` is a required positive finite number; the client does not define a default.
- `400`, `404`, `500`, and other non-listed statuses map to `NETWORK_ERROR` because the five-code contract is fixed by this feature; adding a distinct code would require a specification change.
- The model response body is read once. Streaming, partial reads, and retry logic are out of scope.
- The Feature 001 memory types in `src/types/memory.ts` are the single source of truth for language, pedagogy, learner, error, and collocation values.
- The governing constitution is `AGENTS.md` and `.specify/memory/constitution.md`; this specification conforms to the prompt-purity, language-agnosticism, model-agnosticism, and zero-hardcoded-copy constraints.
- Metrics are evaluated by automated unit tests and a repository audit, not by production telemetry, because the product ships with no backend.
