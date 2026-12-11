# Contract — Agnostic LLM Client

**Feature:** `002-prompt-compiler-llm-client` | **Type:** internal TypeScript API over HTTP (the only network boundary)

Module: `src/services/llmClient.ts`. Types live in `src/types/llm.ts`.

---

## 1. Exported surface

```ts
import type {
  LLMClient, LLMClientConfig, LLMClientDeps, LLMClientResult, LLMErrorCode,
  LLMErrorI18nKey, LLMRequest, LLMResponse,
} from '../types/llm'

export const CHAT_COMPLETIONS_PATH = '/chat/completions'
export const ERROR_I18N_KEYS: Readonly<Record<LLMErrorCode, LLMErrorI18nKey>>

export function normalizeChatEndpoint(baseUrl: string): string
export function createLLMClient(config: LLMClientConfig, deps?: LLMClientDeps): LLMClient
export function settle<T>(operation: () => Promise<T>): Promise<LLMClientResult<T>>
```

`LLMClient`:

```ts
export interface LLMClient {
  readonly config: LLMClientConfig
  complete(request: LLMRequest): Promise<LLMResponse>
  completeJSON<T>(request: LLMRequest, validate: (value: unknown) => value is T): Promise<T>
}
```

---

## 2. `createLLMClient`

### Validation (synchronous)

| Field | Accepted | Rejected |
| --- | --- | --- |
| `baseUrl` | string, `trim() !== ''` | non-string, missing, whitespace-only |
| `apiKey` | any string, including `''` | non-string |
| `model` | string, `trim() !== ''` | non-string, whitespace-only |
| `timeoutMs` | finite number `> 0` | `0`, negative, `NaN`, `Infinity`, non-number |

Rejection throws `TypeError` with a message starting `invalid_llm_config:` and the offending field name. No request is made.

### Postconditions

- Returns a stateless client; every per-call value (headers, controller, timer, body) is created inside the method.
- Retains `config` for inspection (spec contract) and `deps.fetchImpl` or `globalThis.fetch` for transport.
- Does not mutate `config` or `deps`.

### Default transport

When `deps.fetchImpl` is absent, the client resolves `globalThis.fetch` at call time. If it is missing, the resulting `TypeError` is wrapped into `NETWORK_ERROR` (no untyped rejection escapes).

---

## 3. `normalizeChatEndpoint`

```text
t = baseUrl.trim()
if t.endsWith('/chat/completions') return t
return t.replace(/\/+$/, '') + '/chat/completions'
```

| Input | Output |
| --- | --- |
| `https://api.example.com/v1` | `https://api.example.com/v1/chat/completions` |
| `https://api.example.com/v1/` | `https://api.example.com/v1/chat/completions` |
| `https://api.example.com/v1///` | `https://api.example.com/v1/chat/completions` |
| `  https://api.example.com/v1  ` | `https://api.example.com/v1/chat/completions` |
| `https://api.example.com/v1/chat/completions` | unchanged |
| `https://api.example.com/v1/chat/completions///` | unchanged (suffix check first) |
| `https://api.example.com/v1?key=abc` | `https://api.example.com/v1?key=abc/chat/completions` — unsupported shape, documented residual |
| `https://api.example.com/v1#frag` | `https://api.example.com/v1#frag/chat/completions` — unsupported shape, documented residual |

No URL parsing, no path rewriting, no scheme validation. `baseUrl` must be the API prefix (including any `/v1`).

---

## 4. `complete(request)`

### Request

| Element | Value |
| --- | --- |
| Method | `POST` |
| URL | `normalizeChatEndpoint(config.baseUrl)` |
| `Content-Type` | `application/json` always |
| `Authorization` | `Bearer <apiKey>` only when `apiKey !== ''` |
| Body | `JSON.stringify({ model, messages: request.messages, stream: false })` |
| Signal | Internal `AbortController.signal` |

### Timeout

- `setTimeout(..., timeoutMs)` sets `timedOut = true` and calls `controller.abort()`.
- The timer covers DNS/connect, headers, **and** the full body read.
- `clearTimeout` runs in `finally` on success, HTTP failure, transport failure, parse failure, and abort.

### Response

| Step | Rule |
| --- | --- |
| 1 | `response.ok === false` → map status (§5); body not read |
| 2 | `response.json()` throws → `INVALID_LLM_JSON`, unless `timedOut` → `TIMEOUT_ERROR` |
| 3 | Payload must be a plain object | otherwise `INVALID_LLM_JSON` |
| 4 | `payload.choices` must be a non-empty array | otherwise `INVALID_LLM_JSON` |
| 5 | `choices[0].message.content` must be a string | otherwise `INVALID_LLM_JSON` |
| 6 | Resolve `{ content }` | content may be `''` |

No `usage`, `finish_reason`, headers, or provider text is returned or stored.

### Rejection shape

Every rejection is `LLMError` with `message === i18nKey`. Synchronous `TypeError` from `fetch`, `Headers`, or URL handling is caught and mapped to `NETWORK_ERROR`. A foreign `AbortError` (not from our timer) maps to `NETWORK_ERROR`.

---

## 5. Status mapping

| HTTP status | `code` | `i18nKey` |
| --- | --- | --- |
| `401`, `403` | `AUTH_ERROR` | `llm.errors.auth` |
| `429` | `RATE_LIMIT` | `llm.errors.rateLimit` |
| `408`, `504` | `TIMEOUT_ERROR` | `llm.errors.timeout` |
| other non-2xx | `NETWORK_ERROR` | `llm.errors.network` |
| no response (transport, sync throw, foreign abort) | `NETWORK_ERROR` | `llm.errors.network` |
| our timer fired | `TIMEOUT_ERROR` | `llm.errors.timeout` |
| unusable body / content / JSON / guard | `INVALID_LLM_JSON` | `llm.errors.invalidJson` |

`httpStatus` is set whenever a response was received, including 401/403/429/408/504 and other non-2xx. It is absent for transport failures, timer aborts, and JSON failures.

---

## 6. `completeJSON(request, validate)`

Pipeline:

1. `const { content } = await this.complete(request)`.
2. Extract JSON (below); failure → `INVALID_LLM_JSON`.
3. `JSON.parse`; failure → `INVALID_LLM_JSON`.
4. Call `validate(parsed)`:
   - returns `true` → resolve the parsed value narrowed to `T`;
   - returns `false` → reject `INVALID_LLM_JSON`;
   - throws → catch and reject `INVALID_LLM_JSON`.
5. Never re-read the response body; never call `complete` twice.

### Extraction grammar

| Input shape | Behaviour |
| --- | --- |
| `''` / whitespace only | `INVALID_LLM_JSON` |
| bare JSON value | parse trimmed content |
| one complete fenced block with `json` tag | parse the block body |
| one complete fenced block without tag | parse the block body |
| prose before/after a complete fence | fence body wins |
| first fence empty, second non-empty | second body wins (first **non-empty**) |
| multiple complete non-empty fences | first wins |
| opener with no closer | not a complete block; parse trimmed content |
| `~~~` fences | not recognised; parsed as text → likely `INVALID_LLM_JSON` |
| nested fences | unsupported; behavior follows the linear scan |
| non-object JSON (`null`, `[]`, `"x"`, `1`) | extraction returns it; the **guard** decides. Written Studio's guard rejects |

Fence grammar: opening line starts with ≥3 backticks, optional single-token tag, end of line; closing line starts with an equal-or-longer backtick run; no nesting.

---

## 7. `settle`

```ts
try { return { ok: true, data: await operation() } }
catch (error) {
  if (error instanceof LLMError) return { ok: false, error }
  throw error
}
```

- Consumes a thunk so no rejection is created before the call.
- Converts only `LLMError`; any other throw is a programming error and propagates.
- Does not add, remove, or reshape `LLMErrorInfo`.

---

## 8. Guarantees

1. No untyped rejection escapes `complete` or `completeJSON`.
2. `complete` makes exactly one transport call per invocation.
3. No retries, no streaming, no caching, no logging.
4. Errors never contain the API key, request headers, provider body, or URL.
5. The client imports no React and touches no storage or DOM.
6. Timer is cleared on every path; no `setTimeout` survives a settled call.
7. `config` is read-only; the client never mutates the caller's objects.

## 9. Non-goals

Retry/backoff, streaming, external `AbortSignal`, `max_tokens`, `response_format`, usage accounting, conversation buffering, token counting, per-vendor adapters, and proxy support.

---

## 10. Test obligations

1. Config rejection matrix, asserting no transport call and a synchronous `TypeError`.
2. Normalization matrix from §3.
3. Request URL, method, headers, and body for with/without `apiKey`.
4. `choices[0].message.content` extraction; missing/typed-wrong cases.
5. Status matrix §5.
6. Transport rejection, sync throw, and foreign abort → `NETWORK_ERROR`.
7. Timer abort → `TIMEOUT_ERROR`, signal aborted, timer cleared on success and failure.
8. Stalled `json()` → `TIMEOUT_ERROR` after advancing the clock.
9. Extraction grammar table §6, including unclosed and multiple fences.
10. Guard `false` and guard `throw` → `INVALID_LLM_JSON`.
11. `settle` success/failure/rethrow.
12. No secret or provider marker in any error.
13. Default `globalThis.fetch` used when `fetchImpl` is omitted.
