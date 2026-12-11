# Phase 1 Data Model — Prompt Compiler & Agnostic LLM Client

**Feature:** `002-prompt-compiler-llm-client` | **Plan:** [plan.md](./plan.md) | **Spec:** [spec.md](./spec.md)

This file is the single source of truth for the shapes this feature adds. Feature 001 (`src/types/memory.ts`) remains the source of truth for language, pedagogy, learner, ledger, and collocation values; nothing here redefines them.

Encoding assumptions: UTF-8, LF line endings, no BOM in generated prompts.

---

## 1. Scalar unions and constants

```ts
export type LLMErrorCode =
  | 'AUTH_ERROR' | 'RATE_LIMIT' | 'NETWORK_ERROR' | 'TIMEOUT_ERROR' | 'INVALID_LLM_JSON'

export type LLMErrorI18nKey =
  | 'llm.errors.auth' | 'llm.errors.rateLimit' | 'llm.errors.network'
  | 'llm.errors.timeout' | 'llm.errors.invalidJson'

export type LLMRole = 'system' | 'user' | 'assistant'
export type CorrectionTier = 'grammar' | 'naturalness' | 'domain_precision'

export const MAX_ACTIVE_ERRORS = 5
export const MAX_RELEVANT_COLLOCATIONS = 5
export const CHAT_COMPLETIONS_PATH = '/chat/completions'
```

Every union is erased at compile time except the two runtime tuples this feature needs: `ERROR_CATEGORIES` (Feature 001) and `ERROR_I18N_KEYS` (service). No `enum` (forbidden by `erasableSyntaxOnly`).

---

## 2. Connection entities

### LLMClientConfig (alias `LLMConfig`)

| Field | Type | Rule |
| --- | --- | --- |
| `baseUrl` | `string` | Non-blank after `trim()`; otherwise `TypeError('invalid_llm_config: …')` |
| `apiKey` | `string` | Required string; `''` is valid and omits `Authorization` |
| `model` | `string` | Non-blank after `trim()` |
| `timeoutMs` | `number` | Finite and strictly positive; no default |

### LLMClientDeps

| Field | Type | Rule |
| --- | --- | --- |
| `fetchImpl` | `typeof fetch \| undefined` | When omitted, `globalThis.fetch` is resolved at call time |

### LLMMessage (alias `ChatMessage`)

| Field | Type | Rule |
| --- | --- | --- |
| `role` | `LLMRole` | Forwarded as-is; not validated by the client |
| `content` | `string` | Forwarded as-is; may be empty |

### LLMRequest

| Field | Type | Rule |
| --- | --- | --- |
| `messages` | `readonly LLMMessage[]` | Forwarded as-is; no copy beyond serialization, no reordering |

### LLMResponse

| Field | Type | Rule |
| --- | --- | --- |
| `content` | `string` | `choices[0].message.content`; may be `''` |

---

## 3. Error entities

### LLMErrorInfo

| Field | Type | Rule |
| --- | --- | --- |
| `code` | `LLMErrorCode` | One of five |
| `i18nKey` | `LLMErrorI18nKey` | Must match `code` per the map in §6 |
| `httpStatus` | `number \| undefined` | Present only when an HTTP response was received |

### LLMError

`extends Error`, `name === 'LLMError'`, `message === i18nKey`. Carries no provider body, headers, URL, or API key. Constructor takes `LLMErrorInfo`.

### LLMClientResult\<T\>

| Variant | Fields | Semantics |
| --- | --- | --- |
| success | `ok: true`, `data: T` | Operation resolved |
| failure | `ok: false`, `error: LLMErrorInfo` | Operation rejected with `LLMError` |

Produced only by `settle()`. Non-`LLMError` throws are re-thrown, not converted.

---

## 4. Studio response entities

### Correction

| Field | Type | Rule |
| --- | --- | --- |
| `original` | `string` | Non-empty after trim |
| `corrected` | `string` | Non-empty after trim |
| `tier` | `CorrectionTier` | One of three; distinct vocabulary from `ErrorCategory` |
| `explanation` | `string` | Non-empty after trim; prompt requires native language |

### NewErrorSuggestion

| Field | Type | Rule |
| --- | --- | --- |
| `category` | `ErrorCategory` | One of `ERROR_CATEGORIES` (six values) |
| `pattern` | `string` | Non-empty after trim |
| `correction` | `string` | Non-empty after trim |

### CollocationSuggestion

| Field | Type | Rule |
| --- | --- | --- |
| `expression` | `string` | Non-empty after trim |
| `meaning` | `string` | Non-empty after trim |

### MemoryUpdates

| Field | Type | Rule |
| --- | --- | --- |
| `new_errors` | `readonly NewErrorSuggestion[]` | May be empty; no de-duplication here |
| `suggested_collocations` | `readonly CollocationSuggestion[]` | May be empty |

### WrittenStudioResponse (alias `StudioTurnResponse`)

| Field | Type | Rule |
| --- | --- | --- |
| `reply` | `string` | Non-empty after trim |
| `corrections` | `readonly Correction[]` | Array; may be empty |
| `memory_updates` | `MemoryUpdates` | Both arrays required |

Unknown extra keys at any level are ignored. No field may be `null` or absent.

---

## 5. Derived prompt entities

### ActiveErrorPriority

Not a stored entity: the deterministic top-five projection of `CompAIMemory.error_ledger`.

| Rule | Definition |
| --- | --- |
| Filter | `status === 'active'` |
| Sort 1 | `occurrences` descending (numeric) |
| Sort 2 | `last_seen` descending (code-unit string compare, verbatim values) |
| Sort 3 | `id` ascending (code-unit compare) |
| Limit | `MAX_ACTIVE_ERRORS` (5) |
| Copy | Selection always operates on a copy; inputs are frozen |

### RelevantCollocation

| Rule | Definition |
| --- | --- |
| Filter | `status === 'learning'` |
| Order | Stored array order preserved |
| Limit | `MAX_RELEVANT_COLLOCATIONS` (5) |

### PromptSection

| Field | Type | Rule |
| --- | --- | --- |
| `title` | `string` | One of the 12 fixed header titles |
| `body` | `string` | Fully resolved; no `{{...}}`, `[TODO]`, `TBD`, `FIXME` |

Section order is contractual:

| # | Written Studio | Voice Bridge |
| --- | --- | --- |
| 1 | Role | Role |
| 2 | Language pair | Language pair |
| 3 | Learner profile | Learner profile |
| 4 | Pedagogy | Pedagogy |
| 5 | Active error priorities | Active error priorities |
| 6 | Relevant collocations | Conversational pacing |
| 7 | Correction policy | Oral correction policy |
| 8 | Response contract | Pronunciation and prosody focus |
| 9 | — | Portability |

---

## 6. Error mapping

| Condition | `code` | `i18nKey` | `httpStatus` |
| --- | --- | --- | --- |
| HTTP 401 or 403 | `AUTH_ERROR` | `llm.errors.auth` | the status |
| HTTP 429 | `RATE_LIMIT` | `llm.errors.rateLimit` | 429 |
| HTTP 408 or 504 | `TIMEOUT_ERROR` | `llm.errors.timeout` | the status |
| Other non-2xx | `NETWORK_ERROR` | `llm.errors.network` | the status |
| Transport rejection | `NETWORK_ERROR` | `llm.errors.network` | absent |
| Internal timer abort | `TIMEOUT_ERROR` | `llm.errors.timeout` | absent |
| Unusable 2xx body / bad content / bad JSON / guard rejected or threw | `INVALID_LLM_JSON` | `llm.errors.invalidJson` | absent |
| Invalid config (factory time) | not an `LLMError` | — | — |

`ERROR_I18N_KEYS` is typed `Readonly<Record<LLMErrorCode, LLMErrorI18nKey>>`, so adding a code without a key is a compile error.

---

## 7. Validation rules — configuration

Synchronous, in `createLLMClient`, before any request. Every failure throws `TypeError` whose message starts with `invalid_llm_config`.

| # | Condition | Outcome |
| --- | --- | --- |
| 1 | `baseUrl` not a string | `TypeError` |
| 2 | `baseUrl.trim() === ''` | `TypeError` |
| 3 | `model` not a string or blank | `TypeError` |
| 4 | `apiKey` not a string | `TypeError` |
| 5 | `timeoutMs` not finite, `<= 0`, `NaN`, or `Infinity` | `TypeError` |
| 6 | valid config | client created; no request yet |

Not validated here: URL syntax, scheme, header legality of `apiKey`/`model`. Those failures surface later as typed `NETWORK_ERROR` via `toLLMError` (spec FR-032 enumerates only 1–5; review C-06 tracks the residual).

---

## 8. Validation rules — HTTP and JSON

| # | Input | Outcome |
| --- | --- | --- |
| 1 | non-2xx | mapped error; body not read |
| 2 | 2xx, `json()` rejects | `INVALID_LLM_JSON` (or `TIMEOUT_ERROR` if the timer fired) |
| 3 | `payload` not an object | `INVALID_LLM_JSON` |
| 4 | `choices` missing/not an array/empty | `INVALID_LLM_JSON` |
| 5 | `choices[0].message.content` not a string | `INVALID_LLM_JSON` |
| 6 | `content === ''` in `complete()` | resolves `{ content: '' }` |
| 7 | `content === ''` in `completeJSON()` | `INVALID_LLM_JSON` |
| 8 | content has a complete non-empty fence | parse the first such body |
| 9 | content has only empty fences | parse trimmed content (fails unless content is JSON) |
| 10 | fence opened, never closed | not a complete block; parse trimmed content |
| 11 | prose before/after a complete fence | fence body wins |
| 12 | multiple complete fences | first non-empty body wins |
| 13 | no fence | parse trimmed content |
| 14 | parsed value fails guard | `INVALID_LLM_JSON` |
| 15 | guard throws | `INVALID_LLM_JSON` |
| 16 | parsed value is `null`/array/string/number and guard is Written Studio's | `INVALID_LLM_JSON` |
| 17 | guard accepts | return typed value |

Fence grammar: opener is ≥3 backticks at line start plus an optional single-token tag; closer is a line starting with an equal-or-longer backtick run; no nesting; no tildes.

---

## 9. State transitions

There is no state machine. Two derived transitions are contractual:

1. **Config → client.** `createLLMClient` either throws synchronously (`TypeError`) or returns a stateless client. No half-valid client exists.
2. **`complete` → `completeJSON`.** `completeJSON` calls `complete`, extracts JSON, parses, runs the guard. It never bypasses `complete` and never re-reads the response body.

No transition persists, caches, retries, or logs.

---

## 10. Invariants

1. `buildWrittenStudioPrompt` and `buildVoiceBridgePrompt` return strings with all sections in the declared order and no unresolved template placeholders.
2. The five shared section blocks are byte-identical across both prompts for the same memory.
3. Inputs are never mutated; selection sorts copies.
4. The same memory produces identical bytes on every call, in any timezone, on any host.
5. `complete()` either resolves `LLMResponse` or rejects `LLMError`; no other rejection shape escapes.
6. `completeJSON()` either resolves a guard-narrowed value or rejects `LLMError`.
7. `LLMError.message === i18nKey`; no error contains the API key, provider body, headers, or request URL.
8. `httpStatus` is present if and only if an HTTP response was received (except the fixed 429/408/504 cases, which also carry it).
9. No module reads a clock, randomness, storage, network, or DOM at import time.
10. `es.json` and `en.json` have identical key structure and non-empty leaves; `LOCALE_KEYS` equals the flattened leaf set used by this feature.
11. No module in `src/services/` or `src/types/` imports React.
