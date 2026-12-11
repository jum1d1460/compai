# Zoom-Out Review — `specs/002-prompt-compiler-llm-client/spec.md`

## 1. Verdict

The module decomposition is right and unusually disciplined for its size: two pure compilers over a single validated input, one stateless network boundary, typed errors with no provider text, and an explicit Out-of-Scope list that preempts retries, streaming, caching, and persistence. The spec does not over-build the product. What it does have is **one unmet cross-feature gate** (learner free text is now shipped to arbitrary third-party endpoints, and Feature 001's own risk register made a privacy/retention note a precondition for exactly this feature), plus **one internal contradiction in the purity rule (FR-002)** that will produce mutually exclusive tests, **two misplacements of runtime behavior into `src/types/`** where the codebase keeps that layer declaration-only, and **one architectural omission** — nothing obliges the two prompts to share their five common sections, so drift between them is unobservable. Add a fence-tolerance policy that is only half-effective, a success criterion that no in-scope artifact can measure, and a handful of reuse/layering nits, and the fix set is a targeted amendment round — not a redesign.

---

## 2. Findings

### Blocker

**B1 — Learner free text now crosses a network boundary with no data-disclosure or retention statement, despite a written precondition.**
- **Location:** Whole document; absence is visible at Out of Scope (lines 378–387) and Assumptions (404–421). Closest partial coverage is FR-041 (line 206).
- **Problem:** This feature is the first one that transmits `pattern`, `correction`, `domain_context`, collocation `expression`/`meaning`, and the learner's written message to a user-configured third-party endpoint. The spec says nothing about what leaves the device, what may be logged, or retention. `specs/001-second-brain/plan.md` line 368 states: "`pattern`, `correction`, `domain_context` are free text and later flow into third-party LLM prompts … **add a privacy classification and retention note before the prompt feature**." This *is* the prompt feature, and the note is absent (no match for `privacy|disclosure|PII|retention` anywhere in the document).
- **Why it matters:** A precedent artifact in this repo gated this feature on that note. Shipping the transport without it means the gap is not recorded where the next implementer will look, and the only data-handling rule that survives is "don't put the API key in an error object." Feature 001's risk was accepted *on the condition* that it be closed here; silently not closing it is how accepted risks become permanent.
- **Recommended change:** Add a short "Data Disclosure & Retention" subsection, not a full privacy program: (a) enumerate the exact fields that leave the device (language pair, pedagogy incl. free-text `domain_context`, learner levels/focus areas, selected errors, selected collocations, caller-supplied messages); (b) state that the destination is the endpoint the learner configures and that CompAI stores nothing server-side; (c) state that prompts, responses, and the API key are not logged and not persisted outside the existing memory file; (d) reaffirm FR-041's no-provider-body rule. Then reference it from Out of Scope or Assumptions so the closure is traceable to Feature 001's risk register. If the orchestrator treats Feature 001's register as binding rather than advisory, keep this as Blocker; if it is advisory, downgrade to Major — either way the section is cheap and belongs before `plan.md`.

### Major

**M2 — FR-002 forbids exactly the fixed template content that FR-009/013/023/024/026 mandate.**
- **Location:** FR-002 (line 155) against FR-009 (162), FR-013 (169), FR-023 (182), FR-024 (183), FR-026 (185).
- **Problem:** FR-002 says both builders "MUST NOT embed … a pedagogy default that is not present in the record." But the required outputs contain substantial fixed behavioral content that is by definition not in `CompAIMemory`: the "compa" persona description, the three-tier correction definition, short-turn / one-question-at-a-time pacing, the recast-once-per-turn oral correction policy, and the mandatory prosody fallback when focus areas are absent.
- **Why it matters:** The requirement as written cannot be satisfied by an implementation that satisfies the rest of Section A and Section C. That is precisely the failure mode Feature 001 had to repair late (`specs/001-second-brain/plan.md` "Open Specification Conflicts"). Tests written against FR-002 literally (e.g., "the voice prompt contains no pedagogy value absent from the record") will fail against FR-023's mandated text, and the implementer will resolve it by rewriting the test rather than the spec.
- **Recommended change:** Narrow FR-002 to: "No learner-specific value may be defaulted or substituted; every value that describes the learner, the language pair, or the pedagogy MUST come from the record. Static behavioral template text (persona, tier definitions, pacing and correction policy) MUST live in the prompt module as named constants and MUST NOT contain a learner value, a language name, or a vendor name." That is testable and matches the assumption on line 409.

**M3 — Runtime behavior placed in `src/types/`, contradicting the established layering.**
- **Location:** Type Contracts, `src/types/llm.ts` (lines 233–309, esp. `LLMError` class 291–303) and `isWrittenStudioResponse` (357–359); FR-045 (line 226).
- **Problem:** `src/types/memory.ts` and `src/types/i18n.ts` today contain only type declarations and data constants (`SCHEMA_VERSION`, `LOCALE_KEYS`). Every piece of runtime *logic* — parsing, validation, repair — lives in `src/services/` (`memoryValidator.ts`, `localeParity.ts`, `uiLocale.ts`). This spec puts an error class with a constructor and a JSON type guard into `src/types/llm.ts`. It also puts the Written Studio response contract (a domain schema) inside the transport feature's type module, even though FR-034 deliberately keeps `completeJSON` schema-agnostic.
- **Why it matters:** Placement is what makes the next feature find the right file. A validator in `types/` sets a precedent that the layer is "anything shared," and the Written Studio contract in `types/llm.ts` puts lesson semantics in the agnostic-transport module — the two things this feature is most careful to separate at the API level. It also splits the Written Studio schema away from the prompt builder that defines it.
- **Recommended change:** Keep `src/types/llm.ts` declaration-only (codes, i18n-key union, config, message/request/response, `LLMClient`). Move `LLMError` and the factory into `src/services/llmClient.ts`, and move `WrittenStudioResponse`, `Correction`, `MemoryUpdates`, and `isWrittenStudioResponse` into `src/services/writtenStudio.ts` (or `src/types/studio.ts` for the types plus `src/services/` for the guard), following the `memoryValidator.ts` precedent. State the rule once in the spec so downstream features inherit it.

**M4 — The Written Studio validator will re-declare enumerations that already exist at runtime, with no reuse requirement.**
- **Location:** FR-045 (line 226); Edge Cases "New-error `category` outside the six memory categories" (line 140) and "Correction `tier` outside…" (line 137); `NewErrorSuggestion` (line 337).
- **Problem:** Validating `category` at runtime needs the six-value list. That list exists twice already: as the `ErrorCategory` union (`src/types/memory.ts` 15–21) and as the private `const ERROR_CATEGORIES` (`src/services/memoryValidator.ts` 119–126). A third copy is the path of least resistance, and the spec neither forbids it nor names a source of truth. The same applies to primitives: `isPlainObject` is exported from `memoryValidator.ts`, but `nonEmptyString` and `oneOf` are private — exactly the three helpers the new guard needs.
- **Why it matters:** Three copies means adding a seventh error category later silently makes the LLM response validator reject valid model output, and no test would catch it. The spec is otherwise careful about "single source of truth" (line 419), so this is an internal inconsistency, not a style preference.
- **Recommended change:** Add one requirement: the runtime category list MUST be imported from a single exported location (promote `ERROR_CATEGORIES` next to `ErrorCategory`, deriving the union from the tuple), and the guard MUST reuse the existing validation primitives rather than introduce a second validation dialect. Note explicitly that `CorrectionTier` is a new, deliberately distinct vocabulary (tier ≠ error category), so the overlap of the word "grammar" is intentional.

**M5 — Fence tolerance contradicts the "no fence, no prose" response contract and only half-solves the problem it cites.**
- **Location:** FR-016 (line 172) against FR-035 (line 197), US2.7 (line 50), Edge Cases 128–131, Assumption 412 (line 412).
- **Problem:** FR-016 requires the model to return "exactly one JSON object with no surrounding prose and no markdown fence." FR-035 then builds a tolerant extractor: fenced blocks accepted, prose outside a fence ignored, first non-empty block wins, unclosed fence rejected. The stated motivation (line 412) is that "many OpenAI-compatible models wrap structured output." But the tolerance only rescues models that *both* wrap in a fence *and* are otherwise clean: a model that writes "Sure! Here is the JSON: {…}" with no fence still fails, as does a model that fences twice with prose in between. So the capability is bought at the cost of four edge cases and a bespoke extractor while still rejecting the more common chatty failure mode.
- **Why it matters:** Two authorities (a strict prompt contract and a lenient parser) with no statement of which is normative; the prompt's "no fence" rule becomes decorative, and the parser's tolerance is a partial mitigation presented as a complete one. Either way the failure surfaces to the learner as `INVALID_LLM_JSON`, which is the same outcome the strict path would give for fenced output.
- **Recommended change:** Pick one policy and say so. Preferred: keep the tolerant path (it costs ~5 lines) but state the residual limitation explicitly in Assumptions ("prose around an unfenced object is not recovered; that case is a user-visible `INVALID_LLM_JSON`"), and delete FR-016's "no markdown fence" clause to a prompt *preference* ("request one bare object; fenced output is tolerated"). If you want the smaller system instead, drop fence tolerance entirely and keep FR-016 strict — that removes FR-035's four edge cases and one client responsibility.

**M6 — Nothing requires the two prompts to share their five common sections; duplication and drift are the default outcome.**
- **Location:** FR-008 (line 161) and the §A heading "shared selection rules" (line 152); FR-004/FR-006 share selection only.
- **Problem:** The Written Studio prompt has 8 sections and the Voice Bridge prompt 9; five of them (role, language pair, learner profile, pedagogy, active error priorities) are identical content in a different position. The spec mandates sharing for *selection* (FR-004/FR-006) but says nothing about sharing *rendering*. Two independent renderers will be written, and SC-002/SC-004 test each prompt in isolation, so any drift between them is invisible to the suite.
- **Why it matters:** This is the single largest maintenance cost in the feature and the most likely source of a future bug ("I fixed the persona wording in one prompt"). It is also an architectural boundary the spec should fix now, because it is cheap now and expensive after both builders exist.
- **Recommended change:** Add a requirement that the shared sections are rendered by one internal composition core over `CompAIMemory` (header/persona, language pair, learner profile, pedagogy, error priorities) and that each public builder only appends its mode-specific sections in the order FR-008 fixes. Add one success criterion that asserts the shared blocks are identical across both outputs for the same memory — a test that is currently impossible to write from the spec.

**M7 — SC-010 cannot be verified by any artifact this feature ships.**
- **Location:** SC-010 (line 402) against line 421 ("Metrics are evaluated by automated unit tests and a repository audit").
- **Problem:** "A learner can copy the Voice Bridge prompt into an external voice tool without editing it" is a user-level outcome that requires a screen, a copy control, and an external tool. Out of Scope line 380 excludes that screen, and line 421 excludes human/telemetry verification. As written the criterion is either untestable or silently ignored.
- **Why it matters:** A success criterion that cannot fail is not a criterion; it inflates apparent readiness. The remaining verifiable content of SC-010 (zero placeholders, zero vendor names, self-contained) is already covered by FR-003/FR-022 and can be asserted on the string.
- **Recommended change:** Reword SC-010 to a property of the compiled string: "The Voice Bridge prompt compiles with zero unresolved placeholders, zero vendor names, zero references to CompAI screens/storage, and all nine sections present, so no edit is required before pasting." Move the "learner can copy it" claim to the future UI feature's criteria.

### Nit

**N1 — `MAX_ACTIVE_ERRORS` and `MAX_RELEVANT_COLLOCATIONS` are exported as public API though nothing consumes them.**
- **Location:** Type Contracts, `src/services/promptBuilder.ts` block (lines 315–316); FR-004 (157), FR-006 (159).
- **Problem:** FR-004/FR-006 only require "a single named constant." The contract additionally exports both, with the same value, and line 406 forbids making them configurable.
- **Why it matters:** Exported constants are API surface that must stay stable; two exports for one policy invite divergent values later. The public boundary of this module is the two builder functions.
- **Recommended change:** Keep both constants module-private (FRs still satisfied) unless a test or consumer genuinely needs them. If a test needs the limit, assert on output, not on the constant.

**N2 — Type-contract hygiene will break `tsc` and duplicates the error shape.**
- **Location:** Line 234 (`import type { ErrorCategory } from './memory'` in the first block, unused there) and lines 285–303 (`LLMErrorInfo` interface + `LLMError` class).
- **Problem:** `tsconfig.app.json` sets `strict`, `noUnusedLocals: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`. The first contract block imports `ErrorCategory` and never uses it; copied verbatim it fails Gate 4. `LLMErrorInfo` restates every member the class already declares, so the class implements an interface that exists only for its own constructor.
- **Why it matters:** A normative contract that does not compile is a trap for the RED step, and the duplicate interface makes two places to edit one shape.
- **Recommended change:** Drop the unused import (it belongs only in the third block) and collapse `LLMErrorInfo` into the constructor parameter type (`{ readonly code; readonly i18nKey; readonly httpStatus? }`) unless a non-class consumer is expected.

**N3 — The RTL branch is unreachable through any real user flow.**
- **Location:** FR-027 (line 186) and Edge Case line 113.
- **Problem:** Every preset in `src/config/languagePresets.ts` is `ltr`, and `resolvePreset` returns generic `ltr` for unknown codes (`C6` in `specs/001-second-brain/plan.md` line 382 pins this). `direction: "rtl"` can therefore only arrive from a hand-edited file.
- **Why it matters:** It is small (one conditional sentence per prompt) and harmless, but as an unlabeled forward-looking requirement it reads as a shipped capability. The standard asks for future extension *without* speculative features — the sentence is fine, the silence is not.
- **Recommended change:** Keep the branch (cost is trivial) and add one Assumptions line stating RTL is only reachable via stored records today, because Feature 001 derives no RTL presets — or delete the requirement until an RTL language ships.

**N4 — Endpoint normalization has a dead-end for a class of OpenAI-compatible URLs.**
- **Location:** FR-031 (line 193), Assumption 415 (line 415).
- **Problem:** The rule is "strip trailing slashes, append `/chat/completions`, unless the value already ends with `/chat/completions`." A deployment-style URL with a query string (`https://host/openai/deployments/x/chat/completions?api-version=…`) does not end with the literal path, so a suffix is appended after the query — a broken URL. The same applies to gateways with a non-standard chat path and to paths with required trailing segments.
- **Why it matters:** The spec claims vendor neutrality ("works the same way for every vendor"). Normalization as specified is stricter than that claim, and the failure will be a confusing 404 mapped to `NETWORK_ERROR` ("connectivity").
- **Recommended change:** Keep the simple rule but record the boundary in Assumptions: "endpoints whose chat path is not `/chat/completions` or that require query parameters are not supported; `baseUrl` must be the prefix only." Optionally allow "use unchanged" when the trimmed `baseUrl` already ends in `/chat/completions` *or* contains a query string.

**N5 — Three status classes collapse into `llm.errors.network`, producing misleading copy.**
- **Location:** FR-039 (line 204), FR-042 (line 207), Assumption 417 (line 417).
- **Problem:** `400`, `404`, `500`, and genuine offline failures all carry `i18nKey: llm.errors.network`. A 500 from the provider will render "network problem" copy and send the learner to check their Wi-Fi; a bad model name (404/400) will look like an outage.
- **Why it matters:** The whole point of typed, localized errors is that the learner knows what to fix. `httpStatus` is preserved, but the fixed `i18nKey` prevents the UI from varying the message without bypassing the key.
- **Recommended change:** Two cheap options: (a) author `llm.errors.network` as cause-neutral ("The endpoint could not complete the request"), or (b) add a sixth code `PROVIDER_ERROR` / key `llm.errors.provider` for other non-2xx. Option (a) costs nothing and keeps the five-code contract; option (b) is one line per locale.

**N6 — FR-043 will break an existing pinned test, and the spec does not say so.**
- **Location:** FR-043 (line 208); `src/test/i18n-types.test.ts` (lines 1–25).
- **Problem:** That test pins `LocaleKey` to an exact 11-key union and asserts `LOCALE_KEYS` has length 11 and no duplicates. Adding the five `llm.errors.*` keys is required by FR-043, so the test fails by construction.
- **Why it matters:** It is a small, real scope item the implementer will hit during RED, and it is the kind of thing the spec should own because the key list is a shared contract with a test that enforces it.
- **Recommended change:** Add to FR-043: "the closed-union/length assertions in `i18n-types.test.ts` MUST be updated in the same change." That keeps the "closed set" guarantee meaningful instead of weakening the test.

**N7 — The spec never states that `CompAIMemory` arrives frozen.**
- **Location:** FR-001 (line 154, "non-mutating of its input"); FR-004/FR-006 (157/159, sorting and filtering).
- **Problem:** Feature 001 deep-freezes every record at the factory boundary (`src/config/defaultMemory.ts` line 71). An implementation that does `memory.error_ledger.sort(...)` throws in strict-mode ES modules, and "non-mutating" is specified as intent rather than as the frozen-input reality.
- **Why it matters:** One hidden cross-module assumption that produces a runtime `TypeError` in the first test run, on the exact operation (sorting the ledger) that FR-004 mandates.
- **Recommended change:** One clause in FR-004/FR-006: "selection MUST operate on a copy; input records are frozen." That is a single sentence and removes the trap.

---

## 3. Strengths

- **Correct purity boundary.** Two side-effect-free compilers over an already-validated record, and exactly one impure module (transport). This matches `AGENTS.md` §C and makes the majority of the feature testable without mocks.
- **Trusting the upstream boundary instead of re-validating.** The builders accept `CompAIMemory` and do not re-validate it; validation stays where Feature 001 put it. That avoids a second, drifting validation dialect — the right call, and the opposite of the failure mode flagged in M4.
- **Scope discipline is explicit and load-bearing.** Out of Scope (lines 378–387) pre-empts retries/backoff, streaming, token accounting, tool calls, embeddings, persistence of `memory_updates`, Drive I/O, and prompt localization. Assumption 406 pre-empts configurability of the top-N limit. This is genuine YAGNI enforcement rather than a wish list.
- **Schema-agnostic transport.** `completeJSON(request, validate)` takes the guard as a parameter, so the client knows nothing about Written Studio. That inversion is what makes one client serve both prompts and any future caller.
- **Error objects structurally cannot leak.** `message === i18nKey`, no provider body, no headers, no key (FR-041). Making the leak impossible by construction is better than a rule not to log it, and it reuses the existing locale-parity machinery rather than inventing a new i18n path.
- **No new dependencies.** Hand-rolled guard plus injectable `fetchImpl` keeps the bundle at zero new runtime packages and keeps tests off the network — appropriate for a zero-backend SPA.
- **Ordering rules are fully determined.** `occurrences` desc → `last_seen` desc → `id` asc, plus stored-order collocations, plus a stated rationale for each choice. Nothing is left to `Array.prototype.sort` stability luck.
- **Language-agnostic by construction.** No phonetic inventories, no hardcoded language names, no per-language branches; `target_language.code` + `direction` + `focus_areas` are the only language-specific inputs. Adding a language stays a preset-only change, which is the whole point of Feature 001's design.
- **Context sufficiency passes.** Every user story carries a "Why this priority," the four entities that matter are defined, and the majority of success criteria are string-level, testable assertions.

---

## 4. Severity groups with no findings

- **Blocker:** one finding (B1). Not empty.
- **Major:** six findings (M2–M7). Not empty.
- **Nit:** seven findings (N1–N7). Not empty.
