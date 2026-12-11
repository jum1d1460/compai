# Quickstart Validation — Prompt Compiler & Agnostic LLM Client

**Feature:** `002-prompt-compiler-llm-client` | **Plan:** [plan.md](./plan.md)

This guide validates the feature end-to-end without a live model endpoint, a Drive account, or a browser UI. Every scenario is an automated assertion; no manual network step exists.

---

## 1. Prerequisites

- Node.js installed (the repo targets ES2023).
- Dependencies installed with `pnpm install` from the repository root.
- Branch `002-prompt-compiler-llm-client` checked out.
- `git status` clean enough that snapshot updates are intentional.

No environment variable, API key, or model endpoint is required.

---

## 2. Gate commands

Run from the repository root, in this order:

```bash
pnpm test:run
pnpm tsc
pnpm oxlint
```

Expected: all three exit `0`. `pnpm tsc` is `tsc -b --noEmit` and must be run from the root.

---

## 3. Validation scenarios

### S1 — Written Studio prompt is complete and deterministic

```bash
pnpm vitest run src/test/promptBuilder.test.ts
```

Proves:

- both language codes and labels appear;
- `register`, `domain_context`, `strictness`, `current_level`, `target_level`, `focus_areas` appear;
- the eight Written Studio headers appear in the declared order;
- two calls produce identical strings;
- the input record is unchanged after compilation.

Contract: [contracts/prompt-builder-contract.md](./contracts/prompt-builder-contract.md) §5.1.

### S2 — Active-error selection is deterministic

Same test file, selector cases:

- tied `occurrences` break by `last_seen` desc, then `id` asc;
- six active entries yield exactly five, and zero resolved entries appear anywhere;
- an empty or all-resolved ledger prints `No active errors are recorded.`;
- mastered collocations are absent; more than five learning entries yield five in stored order.

Contract: [contracts/prompt-builder-contract.md](./contracts/prompt-builder-contract.md) §4.

### S3 — Voice Bridge prompt is portable

Same test file, Voice Bridge cases:

- nine headers in the declared order;
- the five shared sections are character-identical to the Written Studio prompt for the same record;
- pacing and non-intrusive oral correction rules are present;
- `pronunciation`/`fluency` priority changes the prosody section;
- an RTL target adds the right-to-left instruction;
- the string contains no `json`, no vendor name, and no CompAI/Drive/storage reference.

Contract: [contracts/prompt-builder-contract.md](./contracts/prompt-builder-contract.md) §5.2, §8.

### S4 — Endpoint normalization and configuration validation

```bash
pnpm vitest run src/test/llmClient.test.ts
```

Proves:

- zero, one, and many trailing slashes produce one `/chat/completions`;
- a URL already ending in the path is unchanged;
- whitespace is trimmed;
- blank `baseUrl`/`model`, non-string `apiKey`, and non-positive/non-finite `timeoutMs` throw `TypeError` containing `invalid_llm_config` with **zero** transport calls.

Contract: [contracts/llm-client-contract.md](./contracts/llm-client-contract.md) §2–§3.

### S5 — Request shape and headers

Same test file:

- exactly one `POST` per call, to the normalized URL;
- body is `{ model, messages, stream: false }`;
- `Content-Type: application/json` always;
- `Authorization: Bearer <key>` present for a non-empty key, absent for `''`.

Contract: [contracts/llm-client-contract.md](./contracts/llm-client-contract.md) §4.

### S6 — Typed errors and no leaks

Same test file, status matrix:

| Stub | Expected `code` | Expected `i18nKey` |
| --- | --- | --- |
| 401 / 403 | `AUTH_ERROR` | `llm.errors.auth` |
| 429 | `RATE_LIMIT` | `llm.errors.rateLimit` |
| 408 / 504 | `TIMEOUT_ERROR` | `llm.errors.timeout` |
| 400 / 404 / 500 | `NETWORK_ERROR` | `llm.errors.network` |
| transport reject | `NETWORK_ERROR` | `llm.errors.network` |

Plus: `message === i18nKey`, `httpStatus` correct when present, and neither the API key nor the provider body marker appears in `String(error)` or `JSON.stringify(error)`.

Contract: [contracts/llm-client-contract.md](./contracts/llm-client-contract.md) §5.

### S7 — Timeout aborts and cleans up

Same test file, fake timers:

- advancing the clock to `timeoutMs` rejects with `TIMEOUT_ERROR`;
- the captured request signal is aborted;
- a stalled `response.json()` also times out;
- `vi.getTimerCount()` is `0` after success and after failure.

Contract: [contracts/llm-client-contract.md](./contracts/llm-client-contract.md) §4.

### S8 — JSON extraction and Written Studio validation

```bash
pnpm vitest run src/test/llmClient.test.ts src/test/writtenStudioResponse.test.ts
```

Proves:

- bare JSON and fenced JSON are both accepted;
- the first non-empty fence wins; prose outside is ignored;
- an unclosed fence and non-JSON text yield `INVALID_LLM_JSON`;
- a valid JSON object that fails the schema yields `INVALID_LLM_JSON`;
- a guard that throws yields `INVALID_LLM_JSON`;
- `null`, arrays, strings, numbers, missing `reply`, bad `tier`, bad `category`, and missing update arrays are rejected;
- unknown extra keys are ignored; empty `corrections`/updates are accepted.

Contract: [contracts/llm-client-contract.md](./contracts/llm-client-contract.md) §6; [contracts/prompt-builder-contract.md](./contracts/prompt-builder-contract.md) §7.

### S9 — Locale parity and key completeness

```bash
pnpm vitest run src/test/localeParity.test.ts src/test/i18n-types.test.ts src/test/llmTypes.test.ts
```

Proves:

- both dictionaries have the same key set and non-empty leaves;
- the five `llm.errors.*` keys exist in both;
- `LOCALE_KEYS` has 16 entries with no duplicates;
- every error code maps to an existing key in both dictionaries.

Contract: [contracts/llm-i18n-contract.md](./contracts/llm-i18n-contract.md).

### S10 — Prompt golden review

After the full gate passes, inspect the checked-in snapshot file:

```bash
sed -n '1,200p' src/test/__snapshots__/promptBuilder.test.ts.snap
```

Expected: five records (empty ledger, tie-break, six active errors, RTL voice, empty domain), each with ordered headers, no placeholders, no vendor names. Snapshot updates are deliberate and reviewed with the structural assertions, never blind-accepted.

---

## 4. Failure triage

| Symptom | Likely cause | Check |
| --- | --- | --- |
| `invalid_llm_config` not thrown | config validation after request | Factory must validate synchronously, before `fetch` |
| Timeout test hangs | real timers or missing `advanceTimersByTimeAsync` | `vi.useFakeTimers()` in `beforeEach`, `async` advance |
| Timer leaks after success | `clearTimeout` not in `finally` | `vi.getTimerCount()` assertion |
| `INVALID_LLM_JSON` for valid fenced JSON | fence scan requires a newline after the tag | Grammar in the client contract §6 |
| Prompt bytes differ between runs | `localeCompare`, `Date`, or in-place sort | Determinism rules in the prompt contract §9 |
| Parity test fails after adding keys | only one dictionary edited | Copy both leaves, then `LOCALE_KEYS` |
| `tsc` fails on `import` | missing `import type` under `verbatimModuleSyntax` | Add `type` |
| `tsc` fails on an unused import | `noUnusedLocals` | Remove the import or use it |

---

## 5. Definition of done

- [ ] S1–S9 pass under `pnpm test:run`.
- [ ] `pnpm tsc` exits `0`.
- [ ] `pnpm oxlint` exits `0`.
- [ ] `src/test/__snapshots__/promptBuilder.test.ts.snap` is committed and reviewed.
- [ ] No new dependency in `package.json`.
- [ ] No literal user-facing LLM error sentence outside `src/locales/`.
