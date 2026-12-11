# Comprehension Report — `specs/002-prompt-compiler-llm-client/spec.md`

## Paraphrase in Plain English

**What this proposes**

The app has a per-learner, per-language memory record (`CompAIMemory`, built in Feature 001) that describes the learner, the language pair, the teaching settings, past mistakes, and phrases being learned. This feature adds two things that read that record but never change it.

First, two pure text builders. One turns the memory into a full "system prompt" for written practice: it tells whichever chat model is being used who the learner is, which two languages are involved, how strict to be, which recurring mistakes to watch for, which phrases to reuse, and exactly what JSON to send back. The second turns the same memory into a different, standalone prompt intended to be pasted into somebody else's real-time voice tool, which asks for spoken behaviour (short turns, gentle recasts, pronunciation focus) and no JSON at all. Both must produce identical text every time they run on the same input, and both must only ever say what is in the record — no vendor names, no baked-in language names, no defaults.

Second, a thin HTTP client that talks to any OpenAI-compatible `/chat/completions` endpoint using four user-supplied settings (base URL, API key, model, timeout). It normalises the URL, sends one POST, returns the assistant's text, and can optionally dig JSON out of that text (bare or in a markdown fence) and validate it against the expected written-practice response shape. Every failure becomes exactly one of five typed error codes paired with one translation key, and no failure may leak the API key or raw provider text into what the UI can see.

**How the existing system works, per this document**

There is already a memory model in `src/types/memory.ts` (language pair with code/label/direction, pedagogy config with register/domain/strictness, learner profile with CEFR levels and focus areas, an error ledger of active/resolved entries with occurrence counts and a `last_seen` string, and a collocation list with learning/mastered status). That record is what both prompt builders consume, and this feature explicitly does not redefine those types.

There is also already an i18n layer: flat dotted keys declared in a compile-time list in `src/types/i18n.ts`, nested dictionaries in `src/locales/es.json` and `src/locales/en.json`, and an existing parity check that compares the two files. This feature adds five `llm.errors.*` keys to all three places and requires all user-visible LLM failure text to resolve through them rather than appear as literal sentences.

Nothing network-facing or prompt-building exists yet; the client is described as the product's only network boundary, which is possible because the product has no backend.

## Paraphrase of Technical Approach

Two modules are specified, both framework-free and unit-testable without mocks.

`src/services/promptBuilder.ts` exports two synchronous, side-effect-free functions plus two named limit constants (`MAX_ACTIVE_ERRORS`, `MAX_RELEVANT_COLLOCATIONS`). The builders share a selection routine: filter the error ledger to `status = "active"`, sort by `occurrences` descending → `last_seen` descending → `id` ascending, keep at most five; filter collocations to `status = "learning"`, keep stored order, keep at most five. Sections are emitted in a fixed order (eight for the written prompt, nine for the voice prompt), and empty collections must still produce an explicit "nothing here" sentence rather than a dropped section. The written prompt additionally maps `strictness` to correction aggressiveness, defines a three-tier correction taxonomy, forbids the domain tier when `domain_context` is empty, and ends with a JSON response contract. The voice prompt ends with pacing, oral-correction, pronunciation/prosody, and portability rules and must never mention JSON.

`src/types/llm.ts` declares the client surface: a config of four readonly fields, an injectable `fetchImpl` dependency, a `complete()` that returns assistant text, a generic `completeJSON()` that returns whatever a caller-supplied type guard validated, an `LLMError` class whose `message` is literally the i18n key, and an `isWrittenStudioResponse` guard for the nested `reply` / `corrections[]` / `memory_updates{new_errors[], suggested_collocations[]}` shape. `createLLMClient` validates config up front (throwing `TypeError` containing `invalid_llm_config` before any request), normalises the URL (trim, strip trailing slashes, append `/chat/completions`, or leave alone if the path is already there), sends one non-streaming POST with optional bearer auth, aborts on timeout while clearing the timer on all paths, and maps every outcome onto five codes with fixed translation keys.

## Comprehension Findings

**1. Blocker — `complete()` is defined as returning two different things.**
Affected scope: User Story 2 acceptance scenario 6 (line 49), FR-033 (line 195), and Type Contracts (`LLMResponse`, `LLMClient`, lines 272–278).
Discrepancy: Scenario 6 says `complete()` "returns the assistant content from `choices[0].message.content` as a string"; FR-033 says it "MUST resolve to the assistant content … as a string". The normative type says `complete(request): Promise<LLMResponse>` where `LLMResponse` is an object with a `content` field. A reader cannot tell whether the resolved value is `"text"` or `{ content: "text" }`, whether the string phrasing is describing the extracted field or the return value, or which of the two statements a test should assert on. Everything downstream (how `completeJSON` is composed, how a caller reads a reply) depends on this.

**2. Major — Core product nouns are used as if already known.**
Affected scope: "Second Brain" (line 17), "Written Studio" (lines 13–17 and throughout), "Voice Bridge" (lines 79–85 and throughout).
Discrepancy: "Second Brain" appears once, unlinked, as "the learner's stored Second Brain"; a fresh reader cannot tell whether that means the `CompAIMemory` object, the Drive JSON file, or the whole memory subsystem. "Written Studio" is never defined at all — only inferred from "a learner opens the Written Studio for a target language". "Voice Bridge" is defined only relationally ("the spoken counterpart of the Written Studio", line 83), which inherits the same gap. The doc links file paths diligently (lines 230, 313, 362, 419) but never links `specs/001-second-brain/spec.md` or names where these surfaces are described, so the reader cannot resolve them from inside the spec.

**3. Major — "strict" plus an empty domain context is contradictory.**
Affected scope: FR-014 and FR-015 (lines 170–171), plus Edge Cases line 110.
Discrepancy: FR-014 says `strict` "also covers minor naturalness and domain precision". FR-015 says an empty `domain_context` "MUST forbid `domain_precision` corrections". The spec never states which rule wins when `strictness = "strict"` and `domain_context = ""` — a legal combination under the memory types. Two implementers will write opposite prompts (one forbids the tier, one enables it because strict was selected). The edge-case list states the empty-domain outcome without mentioning the interaction.

**4. Major — "adapted to the target language code" is asserted, but per-language knowledge is forbidden.**
Affected scope: User Story 4 intro (line 81), FR-025 (line 184), Assumptions (line 410).
Discrepancy: FR-025 says the pronunciation/prosody section is "derived from the target language code, label, and direction" and must require attention to segmental accuracy, stress, rhythm, intonation, and connected speech "for the language identified by the target code". The assumption then says the compiler "does not ship per-language sound inventories". A reader cannot restate what "derived" produces: is it a single generic block that merely names the code, or is there per-language branching/output for a known set? Both readings satisfy the sentences, and they imply materially different artifacts.

**5. Major — Section presence and order are required but not made observable.**
Affected scope: FR-008 (line 161), User Story 4 Independent Test (line 85), SC-004 (line 396), SC-010.
Discrepancy: Tests must verify "every required section in the declared order", but the spec never says how a section is represented in the output — no heading convention, delimiter, numbering, or label text. Since the output is a single plain string with no structure, "contains section X in position N" is unverifiable unless the reader invents an identification scheme. This also collides with the byte-identical requirement (FR-001): any convention a reader invents becomes part of the contract, but the spec treats it as free.

**6. Major — `invalid_llm_config` is an unregistered identifier that looks like a translation key.**
Affected scope: User Story 3 scenario 9 (line 75), FR-032 (line 194), Edge Cases line 117.
Discrepancy: Both places require a `TypeError` whose message "contains `invalid_llm_config`", but that token is not among the five declared keys, not in `LOCALE_KEYS`, and not in the locale-file structure mandated by FR-043. The reader cannot tell whether it is (a) an internal machine-readable marker that never reaches the UI, or (b) a user-visible string that must be localized — which would put it in direct tension with FR-044's ban on literal sentences and with Assumption line 386's scoping of localization to "user-facing error copy". The snake_case form differs from every other key in the document, which makes the ambiguity worse.

**7. Major — The spec describes an "existing" parity check and key list without saying that an existing test pins their exact contents.**
Affected scope: FR-043 (line 208), SC-008 (line 400).
Discrepancy: FR-043 says the key list "MUST include the five keys" and that the parity check "MUST cover them". In the repository, `src/test/i18n-types.test.ts` asserts the union type is exactly the current 11 keys and asserts `LOCALE_KEYS` has length 11, so adding five keys fails that test until it is also edited. The spec neither mentions this file nor states that existing assertions must be updated — a reader following the spec literally will hit a red test suite and have to guess whether editing the test is permitted. Same class of gap: FR-043 also never states whether "identical key structure" in SC-008 is checked by the existing parity test or by a new one.

**8. Nit — "last-seen date" rendering is unspecified while determinism forbids environment-dependent formatting.**
Affected scope: FR-020 (line 176) vs FR-001 (line 154) and Assumption line 409.
Discrepancy: The written prompt must "list … last-seen date", the stored value is a free-form string, and the builder must be free of "environment-dependent formatting". Whether to emit the stored string verbatim, an ISO-8601 date, or a locale-formatted date is left to the reader — the last option would break byte-identity across machines. A one-line rule ("render `last_seen` verbatim") would remove the guess.

**9. Nit — URL normalisation has an undefined precedence case.**
Affected scope: FR-031 (line 193), Edge Cases lines 115–116.
Discrepancy: FR-031 says to remove all trailing slashes and append `/chat/completions`, but also that if the trimmed value "already ends in `/chat/completions`" it "MUST be used unchanged". For a value like `https://host/v1/chat/completions///`, "unchanged" and "strip trailing slashes" disagree. The edge-case list covers each rule separately but never their combination.

**10. Nit — Fence-parsing terms are undefined.**
Affected scope: Edge Cases lines 128–131, FR-035 (line 197).
Discrepancy: "the first non-empty fenced block wins" never says whether whitespace-only counts as empty, whether `~~~` fences count as markdown fences, or what "strip an optional language tag" recognises (any token before the newline? only `json`?). These are the exact cases the tests are supposed to pin down.

**11. Nit — "the six memory categories" is a count the document never establishes.**
Affected scope: Edge Cases line 140.
Discrepancy: The reader is told a `category` outside "the six memory categories" is invalid, but the six values live only in `src/types/memory.ts` (`ErrorCategory`) and are never listed or linked at the point of use. Assumption line 419 makes the file authoritative, so this is recoverable, but the bound reference forces a file lookup to understand a validation rule.

**12. Nit — `ActiveErrorPriority` appears in Key Entities but in no contract.**
Affected scope: Key Entities line 376.
Discrepancy: It is presented alongside real types as "the deterministic top-five selection", but no type, function, or return value in the Type Contracts carries that name. A reader will look for an exported `ActiveErrorPriority` type and find none; whether it is a concept or an API surface is guesswork.

**13. Nit — "the persistence layer" is an unnamed future owner.**
Affected scope: Edge Cases line 146, Out of Scope line 381.
Discrepancy: De-duplication of `memory_updates` against the ledger is "the persistence layer's responsibility", and Out of Scope calls this "a later persistence feature" without naming or linking it. The reader cannot tell which feature that is or confirm the boundary holds from either side.

**14. Nit — Scenarios write memory fields as top-level names that are actually nested.**
Affected scope: User Story 1 scenario 1 (line 23), scenario 2 (line 24), scenario 6 (line 28).
Discrepancy: The scenarios say "a memory whose `native_language` is …", "a memory with `register = "formal"`", "`collocations` whose statuses are …". At the type level these live under `language_config`, `pedagogy_config`, and (for the last) the top level. FR-012 does name the parents correctly, so the document is internally recoverable, but the mixed addressing invites a reader to look for flat fields.

**15. Nit — Specialised phonetics vocabulary is used without a gloss.**
Affected scope: User Story 4 scenario 2 (line 90), FR-025/FR-026 (lines 184–185).
Discrepancy: "segmental accuracy", "connected speech", and the segmental-vs-suprasegmental contrast implied by pairing "segmental accuracy" with "rhythm/flow" are technical phonetics terms. The document is otherwise written in plain operational language, so a reader without that background cannot restate what "prioritize segmental accuracy" requires of the prompt. (This is domain jargon, not project jargon, but it is the load-bearing requirement of the section.)

**16. Nit — Levels are injected but no behaviour is required of them.**
Affected scope: FR-012 (line 168), SC-002 (line 394).
Discrepancy: `current_level` and `target_level` must be injected and must appear in the prompt, but nothing says the prompt must instruct the model to pitch difficulty between them. A reader cannot tell whether presence-in-text is the whole requirement or whether calibration instructions are expected, and SC-002 only checks presence.

**17. Nit — RTL handling is required for one prompt only, without saying whether that is intentional.**
Affected scope: FR-027 (line 186), Edge Cases line 113, FR-010 (line 163).
Discrepancy: The RTL instruction is mandated only for the Voice Bridge prompt. Both prompts must include the direction value, so a reader will reasonably assume symmetric handling and then find no written-studio equivalent — without any statement that this asymmetry is deliberate.

**18. Nit — Who wraps the compiled prompt into a `system` message is unstated.**
Affected scope: User Story 2 intro (line 36) vs `LLMRequest` (lines 268–270).
Discrepancy: The story says the app "sends the compiled prompt to that endpoint", while the client's request type only accepts a caller-supplied `messages` array and Assumption line 413 says it forwards messages untouched. A reader must guess that the caller is responsible for constructing `{ role: 'system', content: prompt }`.

**19. Nit — Config validation timing is stated twice, differently.**
Affected scope: User Story 3 scenario 9 (line 75: "created or used"), FR-032 (line 194: "before any network call").
Discrepancy: One reading validates eagerly in the factory (so `createLLMClient` throws), the other validates lazily per call. "Created or used" hedges both, leaving a reader unable to write the acceptance assertion.

## Note on Self-Containment

The document is unusually well self-contained on the mechanical side: the full type contracts, the exact locale JSON structure, the error-code-to-key table, the selection algorithm with its three-level tie-break, and a comprehensive edge-case list are all inline, and the referenced files (`src/types/memory.ts`, `src/types/i18n.ts`, both locale files, `AGENTS.md`, `.specify/memory/constitution.md`) all exist and do contain what the spec claims. The gaps above are concentrated in three places: product nouns that predate the document, requirements that intersect (strict × empty domain; determinism × date rendering; derivation × no per-language data), and outcomes the document asserts as testable without defining how they become observable (sections, config-error text, `complete()`'s return).
