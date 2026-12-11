# Phase 0 Research — Prompt Compiler & Agnostic LLM Client

**Feature:** `002-prompt-compiler-llm-client` | **Plan:** [plan.md](./plan.md) | **Spec:** [spec.md](./spec.md)

Each decision below resolves one unknown in the plan's Technical Context. No item remains `NEEDS CLARIFICATION`.

---

## R1. Schema validation: hand-written guard, no schema library

**Decision:** Implement `isWrittenStudioResponse` as a hand-written TypeScript type guard with small local primitives (`isRecord`, `isNonEmptyString`, `hasOnlyKnownTier`). No Zod, Ajv, Valibot, or `io-ts`.

**Rationale:**
- The constitution freezes the stack and forbids adding a competing validation/runtime library without an amendment.
- The contract is small and fully enumerated by the spec; a guard is ~60 lines and gives precise rejection semantics.
- A guard is a type predicate, which is exactly what `completeJSON<T>(request, validate)` needs; schema libraries return parsed values with a different type-flow.
- Zero bundle growth matters in a zero-backend SPA.

**Alternatives considered:**
- *Zod*: ergonomic, but adds a runtime dependency, a second validation dialect, and a `safeParse` shape that would leak into `LLMClient`.
- *`response_format: { type: 'json_object' }`*: vendor-specific request field, explicitly out of scope; also not supported uniformly by every OpenAI-compatible endpoint.
- *JSON Schema + Ajv*: heavier, code-generation or precompiled validators, unnecessary for one object.

**Revisit when:** a second structured contract appears and duplication becomes measurable.

---

## R2. Prompt composition: one shared core, two mode-specific tails

**Decision:** `promptBuilder.ts` exposes two public builders that both call one internal `renderContextSections(memory)` returning sections 1–5 (role, language pair, learner profile, pedagogy, active error priorities). Each builder appends only its own sections.

**Rationale:**
- The spec fixes section order independently for each prompt; five sections are identical in content and different only in position (they are first in both).
- Two independent renderers guarantee drift the moment one persona sentence is edited (review M6).
- A shared core keeps the "compa" voice, language-pair wording, and error framing in exactly one place.

**Alternatives considered:**
- *Two fully independent builders*: simplest to read, highest long-term drift cost, and no test could assert shared-block equality.
- *Template engine (Handlebars/Mustache)*: new dependency, runtime compilation, and non-deterministic whitespace handling; plain template literals are sufficient.
- *Markdown AST builder*: overkill for deterministic plain text.

**Constraint:** the shared core returns `readonly string[]`; neither builder mutates it.

---

## R3. Determinism mechanics

**Decision:**
- Emit `last_seen` verbatim (`recorded <value>`), never parse or format it.
- Compare strings with `<` / `>` (UTF-16 code units), never `localeCompare`.
- Join sections with exactly `'\n\n'`, list items with `'\n'`, no trailing newline.
- No `Date`, `Intl`, `toLocaleString`, `toISOString`, `Math.random`, `crypto`, `navigator`, or `localStorage` anywhere in the builders.

**Rationale:**
- `toLocaleDateString` depends on host locale and timezone; `toISOString` shifts the calendar day for users west of UTC when the input is a bare `YYYY-MM-DD`.
- `localeCompare` without an explicit locale is implementation/locale dependent, which breaks byte identity across machines.
- Feature 001 stores `last_seen` as ISO-8601, so verbatim emission is both deterministic and chronologically sortable.

**Alternatives considered:**
- *Normalize to `Date` and sort numerically*: introduces a clock/parse dependency, fails on invalid stored strings, and contradicts "verbatim".
- *`Intl.Collator('en')`*: still an environment-dependent ICU call for ids; unnecessary.
- *Locale-formatted dates*: non-deterministic and leaks the host locale into the prompt.

**Residual:** ordering correctness depends on Feature 001's ISO contract; the plan records this (conflict P14) and tests identical bytes under two `TZ` values.

---

## R4. Placement of `LLMError` and the Written Studio guard

**Decision:** Ship `LLMError` and `isWrittenStudioResponse` in `src/types/llm.ts`, as the normative Type Contracts require. Keep everything else in that file declaration-only. `ERROR_CATEGORIES` moves to `src/types/memory.ts` as a runtime tuple and the union derives from it.

**Rationale:**
- The spec marks the Type Contracts normative and shows both the class and the guard in that file.
- The repo already ships runtime constants in `types/` (`SCHEMA_VERSION`, `LOCALE_KEYS`), so the layer is "declarations plus contract constants", not strictly erased.
- Moving them to `services/` would contradict a reviewed, normative contract and force a spec amendment before any test.

**Alternatives considered:**
- *Services-owned error class, re-exported from types*: creates a types→services dependency or a circular import.
- *Separate `src/services/writtenStudio.ts`*: cleaner layering, but a spec deviation and an extra module for one guard.
- *Ambient `declare` blocks*: fail `tsc` (`noUnusedLocals`, `verbatimModuleSyntax`, `erasableSyntaxOnly`).

**Cost:** `types/llm.ts` now contains ~60 lines of logic. Recorded in plan §12 P1 so it does not become a precedent by accident.

---

## R5. Markdown-fence grammar for JSON extraction

**Decision:** Linear scan, first **non-empty complete** backtick fence wins.

- Opening fence: a line whose first non-whitespace characters are ≥3 backticks, followed only by an optional single-token tag (no spaces) and end-of-line.
- Body: everything until the first following line that starts with a run of backticks at least as long as the opener.
- No nested fences; no tildes (`~~~`); no indented code blocks.
- An opener with no closer is not a complete block.
- If no complete fence exists, parse the trimmed content as-is.
- Empty extraction or a `JSON.parse` failure → `INVALID_LLM_JSON`.

**Rationale:**
- FR-035 explicitly says "first non-empty fenced block", overriding the Edge Cases line that says "first fenced block" (conflict P5 in the plan is about fences vs strict prompt, not this; the Edge Case wording is superseded by FR-035, which is the more detailed requirement).
- A linear scan avoids catastrophic regex backtracking on hostile content and keeps determinism.
- Ignoring prose outside a fence matches the stated motivation: many OpenAI-compatible models wrap structured output.

**Alternatives considered:**
- *Regex `/```(?:json)?\n([\s\S]*?)```/`*: fails on nested/trailing backticks, tag variants, and unclosed fences; behaviour is hard to pin in tests.
- *Extract the first `{` to the last `}`*: recovers unfenced chatty output but mis-parses braces inside strings; broader than the spec.
- *Reject fences entirely*: contradicts FR-035 and US2.7.

**Residual:** prose around an unfenced object is not recovered. That case yields `INVALID_LLM_JSON`, documented in Assumptions.

---

## R6. Error taxonomy and construction

**Decision:** Five codes, one `ERROR_I18N_KEYS` record, one `LLMError` class with `message === i18nKey`. No `cause`, no provider body, no headers, no request URL.

**Rationale:**
- FR-038/041 fix the set and the leak rules; a single map makes the mapping exhaustively testable (`Record<LLMErrorCode, LLMErrorI18nKey>` cannot omit a code).
- `message === i18nKey` means even `console.error` and generic error serializers cannot leak copy or provider text.
- `httpStatus` is preserved for callers that want to disambiguate without changing the code.

**Alternatives considered:**
- *Subclasses per code*: five classes for one shape; harder to exhaustively map and to assert in tests.
- *Error with `cause`*: useful for debugging but risks leaking provider bodies/headers into logs; explicitly rejected by FR-041.
- *Adding `CONFIG_ERROR`/`SERVER_ERROR`*: requires a spec change; the current contract is fixed at five codes. Copy is authored cause-neutrally instead.

---

## R7. Timeout mechanics

**Decision:** `AbortController` + `setTimeout` per call. The timer is armed before `fetch` and cleared in `finally` after the body read. A `timedOut` boolean distinguishes our abort from a foreign `AbortError`.

**Rationale:**
- FR-037 requires abort and timer cleanup on every path.
- Keeping the timer armed through `res.json()` closes the "headers arrived, body hangs" hole (review C-13).
- `timedOut` avoids misclassifying a caller/transport abort as a timeout.

**Alternatives considered:**
- *`AbortSignal.timeout()`*: concise, but harder to clear and to distinguish our abort from a transport abort in tests; also less explicit for fake timers.
- *`Promise.race` with a rejecting timer*: leaves the request running (no cancellation) and leaks the timer unless carefully cleaned.
- *No timeout*: violates FR-037.

**Note:** no external `AbortSignal` is accepted because the spec's `LLMRequest` does not define one (review C-13 flagged it; out of scope here).

---

## R8. Test seam and default transport

**Decision:** Inject `fetchImpl` through `LLMClientDeps`. When omitted, use `globalThis.fetch` resolved at call time. One test stubs `globalThis.fetch` and calls `vi.unstubAllGlobals()` in cleanup.

**Rationale:**
- FR-036 requires injectability; unit tests must never hit the network.
- Resolving the global at call time (not at factory time) lets tests stub after client creation and keeps the factory pure.

**Alternatives considered:**
- *`msw`/`nock`*: new dependency, network-layer interception, overkill for a hand-shaped client.
- *Module mocking (`vi.mock`)*: brittle with ESM and hides the contract; injection is explicit.
- *Capturing `globalThis.fetch` at module load*: breaks `vi.stubGlobal` and ordering between tests.

---

## R9. Brief-vs-spec naming reconciliation

**Decision:** Spec names are canonical. The brief's names ship as type aliases; `LLMClientResult<T>` ships as an additive union produced by `settle()`.

```ts
export type LLMConfig = LLMClientConfig
export type ChatMessage = LLMMessage
export type StudioTurnResponse = WrittenStudioResponse
export type LLMClientResult<T> = { ok: true; data: T } | { ok: false; error: LLMErrorInfo }
```

**Rationale:**
- Deviating from a normative contract requires a spec amendment; aliases satisfy the brief without one.
- A type alias is erased at runtime, adds no bundle weight, and creates no second shape to maintain.
- `settle()` gives the union a real, tested producer for the future store, instead of exporting a decorative type.

**Alternatives considered:**
- *Rename canonical types to the brief's names*: breaks the spec's normative contract and the factory signature in FR-029.
- *Ship only the spec names and ignore the brief*: leaves an explicit requester requirement unmet.
- *Return the union from `complete()`*: contradicts FR-041's throwing `LLMError` contract and would force every caller to branch.

---

## R10. i18n scope

**Decision:** Add exactly five `llm.errors.*` leaves to both dictionaries and five `LOCALE_KEYS` entries. No Voice Bridge UI keys.

**Rationale:**
- FR-043 fixes the five-key structure and the compile-time list; the existing parity test then covers them.
- The Voice Bridge prompt is an English artifact copied into an external tool; the spec excludes prompt localization and the feature ships no Voice Bridge screen.
- Unused dictionary keys are untested surface and violate YAGNI; the UI feature must add chrome keys with the chrome.

**Alternatives considered:**
- *Add `voiceBridge.*` labels now*: no consumer, no test, speculative scope.
- *Translate the prompt per `ui_locale`*: explicitly out of scope and would break the "portable plain text" property.
- *Put error copy in TS constants*: violates Principle II and SC-009.

---

## R11. Async test doubles

**Decision:**
- `vi.fn<typeof fetch>()` as the injected transport.
- One `stubResponse()` helper returns a minimal object `{ ok, status, json }` cast with `as unknown as Response`; the cast exists once.
- Fake timers with `vi.useFakeTimers()` + `await vi.advanceTimersByTimeAsync(ms)`; real timers restored in `afterEach`.
- Timeout test asserts `signal.aborted === true` on the captured request init.

**Rationale:**
- Constructing real `Response` objects couples tests to jsdom/undici behaviour and makes "stalled body" hard to express.
- `advanceTimersByTimeAsync` flushes microtasks, so the promise settles without real waiting.
- A single documented cast keeps the `any` ban intact.

**Alternatives considered:**
- *`new Response()` everywhere*: realistic but cannot express a hanging `json()` or a decode error cleanly.
- *`vi.runAllTimers()`*: does not await promise continuations; flaky.
- *Real 10 ms timeouts and `await`*: slower and still nondeterministic under CI load.

---

## R12. Prompt regression protection

**Decision:** Three layers:
1. **Structural**: extract `^## (.+)$` headers and compare the exact ordered array.
2. **Semantic**: assert each dynamic value and each empty-state sentence; assert forbidden values are absent.
3. **Golden**: checked-in Vitest snapshots for five records, added in REFACTOR.

**Rationale:**
- `indexOf`-based "section appears before section" passes when a header is a substring of body text; header extraction does not.
- Snapshots alone are easy to bless blindly, so they supplement rather than replace semantic assertions.
- Five records cover the spec's risk matrix: empty ledger, tie-break ordering, six active errors, RTL target, empty domain.

**Alternatives considered:**
- *Snapshots only*: no evidence the prompt says the right thing, only that it did not change.
- *Substring-only*: misses deleted policy sentences as long as one keyword survives.
- *Prompt version header*: useful, but no consumer exists yet and the spec does not request it; deferred with the golden fixtures instead.

---

## Consolidated dependency notes

| Concern | Resolution | Evidence |
| --- | --- | --- |
| `erasableSyntaxOnly` | No enums, no namespaces, no parameter properties; `LLMError` assigns fields in the constructor body | `tsconfig.app.json` |
| `verbatimModuleSyntax` | `import type` for every type-only import; `export type` for aliases | `tsconfig.app.json` |
| `noUnusedLocals` | No unused `ErrorCategory` import in the types module; aliases are exported | `tsconfig.app.json` |
| `noUnusedParameters` | Test helpers prefix unused args with `_` or omit them | `tsconfig.app.json` |
| Frozen inputs | Copy-before-sort in selectors; no mutation of `memory` or `request` | `src/config/defaultMemory.ts` |
| Test environment | jsdom, globals enabled, setup imports `@testing-library/jest-dom/vitest` | `vitest.config.ts`, `src/test/setup.ts` |
