# Stage 8 — Intermediate Zoom-Out Review (Post-Comprehension, Post-Critic)

**Target:** `/home/jumidi/Code/compai/specs/002-prompt-compiler-llm-client/spec.md` (L1–421)
**Mode:** REVIEW
**Standard:** `/home/jumidi/Code/compai/specs/001-second-brain/review/standards/zoom-out-standard.md`
**Inputs considered:** target spec, Stage 5 `zoom_out_report.md`, `comprehension_report.md`, consolidated `critic_report.md`, plus codebase spot-checks (`src/types/memory.ts`, `src/services/memoryValidator.ts`, `src/types/i18n.ts`, `specs/001-second-brain/plan.md` L368).

---

## 1. What changed in the risk picture after Comprehension + Critic

Stage 5 said: right decomposition, targeted amendment round. The two later stages do not overturn that verdict, but they **change its shape in three ways**.

**(a) The consolidated set is not a list of wording defects — it is evidence that the feature carries three unequal responsibilities under a two-responsibility framing.** The spec presents itself as "two pure builders + one thin transport." The 60 consolidated findings do not distribute evenly across that framing. A large, coherent cluster (C-02 transport security, C-03 prompt injection, C-04 unbounded cost/context, C-16 Voice Bridge personal-data export) is not about prompt compilation or HTTP transport at all. It is about a **trust-and-resource boundary**: what untrusted/recoverable data may enter a prompt, what may leave the device, what the browser will not bound. That boundary has no owner in the current document. This is the single highest-leverage issue and it reframes the privacy gate Stage 5 raised (B1) from "a missing note" into "a missing layer."

**(b) Three independent lines of findings converge on one root: the spec fixes properties of a string artifact without fixing how those properties are observable.** Comprehension #5 (sections required but no representation), critic C-18 (substring tests cannot detect regression), C-05 (determinism vs `last_seen` rendering), C-29 (section names drift), C-30 (byte vs character identity) are one design decision, not five. Because Gate 3 (AGENTS.md §3) is strict RED-first TDD, an unobservable artifact contract means every test author invents a different dialect. That is a planning blocker, not a cleanup.

**(c) The transport premise is being asked to absorb vendor reality it explicitly disclaims.** US2 sells "works the same way for every vendor," while FR-031 concatenates paths and FR-039 collapses statuses into a fixed five-code union. C-14, C-15, C-06 are the same finding from three angles: the *public error/URL contract is being frozen at the moment it is least correct*. This is an architectural dead-end risk in the strict sense — the taxonomy is the thing every future caller depends on.

The remaining critic load (C-24, C-25, C-27, C-33, C-42–C-59 and most of comprehension's nits) is genuinely editorial and does not need to precede planning.

---

## 2. Findings

### Blocker

**Z-01 — The feature has no trust-and-resource boundary; the critic's top blockers are its symptoms.**
- **Location:** Whole document. Absence is visible at Out of Scope (L378–387) and Assumptions (L404–421). Existing partial coverage: FR-041 (L206) only, and `specs/001-second-brain/plan.md` L368 explicitly gates "the prompt feature" on a privacy classification/retention note that this document does not contain (confirmed: no `privacy|retention|disclosure|PII` in spec).
- **Problem:** Four separately-numbered blockers (C-02 transport security and body bounds, C-03 raw interpolation of memory free text, C-04 unbounded prompt size / context growth, C-16 Voice Bridge export) are not four defects of two modules. They are one missing architectural element: a boundary that (i) classifies memory fields as data-not-instructions, (ii) bounds what enters and leaves the browser, (iii) states where the credential lives and how it is protected, and (iv) states what personal data the Voice Bridge artifact discloses. The spec has exactly one rule in this territory — "no provider body or key in error objects" — and that rule is about errors, not about the data flow that this feature *creates*.
- **Why it matters:** This is the only finding that is about the system's contract with the outside world rather than about internal correctness, and it is the one the repo already wrote down as a condition. Feature 001 accepted the free-text risk *on the condition* that it be closed here; C-03 additionally shows the same free text becomes prompt instructions with no delimiter, escaping, or length cap, and C-16 shows the compiled artifact is designed to be pasted into tools the product does not control. Bounding this now is a small number of decisions; retrofitting it after the builders ship is a rewrite of FR-002/FR-012/FR-020/FR-021/FR-025 and the error path simultaneously.
- **Recommended change:** Add one `## Risks & Mitigations` section (this also discharges standard L20–24 and C-02) containing a short "Data & Trust Boundary" subsection with four numbered rules: (1) memory-derived values render inside one delimited data region and the boilerplate states that region is data, never instructions, with newline/control-character handling and per-field caps; (2) `baseUrl` is user-supplied and must be `https:` except loopback, with a stated CORS/provider-drift posture; (3) the API key's storage location and non-persistence in prompts/responses/logs; (4) the Voice Bridge disclosure enumeration (fields carried) plus one reserved i18n key for the warning. Then reference it from Out of Scope so closure is traceable to Feature 001's register. **Do not** fold C-04's token-accounting and C-16's configurable redaction into this — see Z-06.

**Z-02 — The compiled-prompt contract is stated as properties but never made observable, so Gate 3 cannot write a stable test.**
- **Location:** FR-008 (L161), FR-020 (L176) vs FR-001 (L154); SC-001–SC-004, SC-010 (L393–402); comprehension #5; critic C-05, C-18, C-29, C-30.
- **Problem:** Four requirements depend on a representation the spec never defines: sections must appear "in this order," the prompt must contain "last-seen date," output must be "byte-identical," and the shared first five sections must not drift. There is no heading convention, delimiter, or section marker; `last_seen` rendering is unspecified while environment formatting is forbidden; "byte-identical" and "character-for-character" are used as synonyms; and FR-004/FR-006 selection is only observable through text search because no selector is exported.
- **Why it matters:** The prompt *is* the product's behaviour in this feature. With presence-and-determinism assertions only, a deleted strictness mapping or a reversed tier definition passes the suite (C-18). And because the `last_seen` value is a bare `string` in `src/types/memory.ts:57` with no format invariant, the ordering tie-break is chronologically correct only for zero-padded ISO-8601 — a wrong "top five" silently degrades the pedagogy with no visible error. This is one decision generating a dozen test-shape questions; deferring it means the tests are written against invented conventions.
- **Recommended change:** State one canonical rendering contract: named section markers with a fixed, line-anchored prefix; `last_seen` emitted **verbatim** as stored and called a "recorded date" (with the ISO-8601 writer obligation recorded against Feature 001); one term ("byte-identical") plus a stated encoding (UTF-8, LF); export pure selectors (`selectActiveErrors`, `selectLearningCollocations`) so FR-004/FR-006 are unit-tested directly rather than via `indexOf`; add one success criterion asserting the five shared blocks are identical across both outputs. This is an interface decision, not implementation detail.

**Z-03 — Legal inputs are given mutually exclusive instructions, so two implementers will produce opposite prompts.**
- **Location:** FR-009 (L162) vs FR-012 (L168)/FR-014 (L170); FR-014 vs FR-015 (L171); FR-002 (L155) vs FR-009/013/023/024/026; FR-011 (L167) + `same_language_pair` (`src/types/memory.ts:87`); FR-003 (L156) vs FR-015/Edge L110.
- **Problem:** Five contradictions share one root — each is a pair of normative statements that both fire for a legal `CompAIMemory`:
  - `register = "formal"` must simultaneously yield an "informal peer" (FR-009) and formality that follows `register` (FR-012). C-07.
  - `strictness = "strict"` with `domain_context = ""` must "also cover domain precision" (FR-014) and "forbid `domain_precision`" (FR-015). Comprehension #3.
  - FR-002 forbids embedding text "not present in the record," while FR-009/013/023/024/026 mandate fixed persona/tier/pacing text that is by definition absent from the record. Stage 5 M2.
  - Equal native/target codes make FR-011's "reply in target, explain in native" circular; Feature 001 already emits `same_language_pair`, so the case is provably reachable. C-21.
  - FR-003 forbids "an empty required value" while FR-015 defines a legitimate empty `domain_context`. C-08.
- **Why it matters:** These are not ambiguities a reader can resolve by looking harder; they are contracts under which a conforming implementation is impossible. The historically observed failure mode in this repo (Feature 001's "Open Specification Conflicts") is that the implementer resolves the contradiction by editing the test, which converts a spec bug into a permanently weakened gate.
- **Recommended change:** Make each a one-line precedence decision in the requirements: persona "whose formality follows the configured `register`"; domain-forbid wins over strict; narrow FR-002 to "no learner-specific value may be defaulted; static behavioral template text lives in named module constants containing no learner value, language name, or vendor name"; same-language pair is an explicit degraded mode or a caller-side refusal; scope FR-003 to template artifacts only. Five edits, one decision each.

---

### Major

**Z-04 — The transport's public contract (return shape, URL construction, status taxonomy) is being frozen while still internally inconsistent.**
- **Location:** FR-033 (L195) vs US2-AC6 (L49) vs `LLMClient`/`LLMResponse` (L272–283); FR-030/031/038/039 (L192–204); FR-032 (L194) vs SC-006 (L398). Comprehension #1, critic C-06, C-09, C-14, C-15.
- **Problem:** `complete()` is simultaneously `Promise<string>` and `Promise<LLMResponse>` in a section labelled normative; `baseUrl` is validated only as non-blank, so malformed URLs, header-injection keys, and loopback edge cases escape as raw `TypeError`/`SyntaxError` (contradicting "no untyped rejection," SC-006); path concatenation mangles query/fragment/`https://`-only inputs; and all non-listed statuses — including the *most common* real failure, a `400` context-overflow or `404` wrong-model — render as `llm.errors.network`.
- **Why it matters:** These are public API decisions. Once callers and tests depend on the error taxonomy and the resolve shape, changing them is a spec change (the document says so at Assumption 417). Freezing a contract that mislabels its dominant failure is the textbook architectural dead-end: the fix gets more expensive every sprint after planning starts.
- **Recommended change:** One decision pass: choose `Promise<LLMResponse>` and align all three sites; require URL parsing via `new URL` with rejection of query/hash and non-`https` (non-loopback); and resolve the taxonomy with the *cheapest* correct option — keep five codes but author `llm.errors.network` cause-neutral and guarantee `httpStatus` is always surfaced, **or** add exactly one `PROVIDER_ERROR`. Record the choice in Alternatives (see Z-05 note). Do not expand the taxonomy beyond one added code (see Z-06).

**Z-05 — Document-level standard sections are absent, and one of them is the natural home for Z-01.**
- **Location:** Between Out of Scope (L387) and Success Criteria (L389): no Alternatives, no Risks & Mitigations, no Problem Statement/Goals. Critic C-01, C-02, C-22, C-47.
- **Problem:** The standard fails a spec with a single unargued path (Alternatives Rule) and no failure-mode/mitigation analysis. Critically, C-01 names the exact decisions this review says must be frozen: structured-output vs hand-rolled extraction, generic transport vs adapters, `complete()` shape, error-code granularity, prompt-artifact strategy.
- **Why it matters:** This is pass/fail for the standard, and it is where Z-01's boundary and Z-04's taxonomy decision must be recorded so the debate does not reopen in `plan.md`. It is *structured context*, not new design — which is why it is Major, not Blocker, and why it belongs in the same amendment round as Z-01/Z-04 rather than as an extra rewrite.
- **Recommended change:** Add `## Alternatives Considered` (one table row per Z-04/Z-05 decision with rejected option + revisit condition) and `## Risks & Mitigations` (Z-01). Collapse Problem Statement/Goals to short paragraphs and promote Out of Scope to a top-level Non-Goals. Note: much of C-24's edge-case grouping and C-23's traceability can be satisfied inside these sections rather than by restructuring the whole document.

**Z-06 — The critic's remediation set, taken literally, would convert a small feature into a platform; bound it.**
- **Location:** C-04 (`max_tokens`, `usage` on `LLMResponse`, token accounting), C-16 (redaction mode), C-18 (`PROMPT_VERSION` header), C-19/C-37 (`cause`/debug fields), C-13 (external `AbortSignal`).
- **Problem:** Several mitigations are not corrections to this spec; they are the first slices of adjacent features (cost governance, provider diagnostics, multi-version prompt management). Token accounting is explicitly out of scope (L383) and belongs to a future telemetry feature; `usage` on `LLMResponse` opens a public type that presumes a feature that does not exist; `PROMPT_VERSION` is versioning machinery for an artifact with exactly one version; a redaction *mode* presumes a UI that is out of scope.
- **Why it matters:** The zoom-out standard's YAGNI clause applies to remediation as much as to the original design. Absorbing these grows the amendment round and adds public surface at the moment the contract should be shrinking. The genuinely load-bearing half of C-04 is "bound the input" (max body bytes, max total prompt characters, pre-flight refusal) — that is cheap, testable, and belongs in Z-01. The rest does not belong in this feature.
- **Recommended change:** Adopt only: input bounds (bytes + characters) and one pre-flight refusal code in Z-01; `signal?: AbortSignal` on `LLMRequest` if the timeout/abort redesign is already touching FR-037 (it is); a dev-only, non-serializable reason discriminator for C-19 if it can be done without a public error field. Explicitly defer in the Alternatives table: token accounting/`usage`, redaction mode, `PROMPT_VERSION`, configurable top-N. This is a *decision to not build*, and it should be written down as such.

**Z-07 — The two prompts share five sections but only their selection is shared, so drift is the default.**
- **Location:** FR-008 (L161), §A heading (L152); FR-004/FR-006 share selection only; SC-002/SC-004 test each prompt in isolation. Stage 5 M6, reinforced by comprehension #5 and critic C-29.
- **Problem:** Five of eight/nine sections are identical content in a different position. The spec mandates sharing for selection and says nothing about sharing rendering. Two independent renderers will exist and no test can see them diverge.
- **Why it matters:** This is the feature's largest recurring maintenance cost and the most likely future bug ("I fixed the persona in one prompt"). It is cheap now and expensive after both builders exist. It is also the one architectural decision the critic stage did *not* elevate, and it should not be lost in the 60-item list.
- **Recommended change:** Require that the five shared sections are rendered by one composition core over `CompAIMemory` and each builder appends only its mode-specific sections. **Guard against over-abstraction** (see §4): specify "shared section renderers," not a single parameterized mega-function, and pair it with the Z-02 success criterion asserting the shared blocks are byte-identical across both outputs.

**Z-08 — Verifiability is asserted but the mechanism is unowned, and Gate 3 depends on it.**
- **Location:** SC-001–SC-010 (L391–402) vs L421 ("automated unit tests and a repository audit"); C-18, C-20, C-23, C-26, C-28. Comprehension #5.
- **Problem:** SC-010 is a human usability claim no in-scope artifact can measure; SC-009 cites an audit that does not exist (the real `noLiteralAudit.test.ts` is a language-preset-label check); no SC cites an FR, so FR-032 (config validation) is unmeasured; US1-AC3/AC4 assert tie-breaks and "top five" from Given clauses that supply neither `id` nor `last_seen` values.
- **Why it matters:** `specs/002` has no `plan.md`/`tasks.md` (C-60), so the spec is carrying the test-strategy role by default. An unmeasurable criterion is silently ignored; a criterion not backed by fixtures writes an empty test that passes.
- **Recommended change:** Fold into the Z-02 amendment: reduce SC-010 to string properties; add one checked-in golden-fixture matrix over the small memory set (empty ledger, tie, six errors, empty domain, same-language); enumerate concrete `id`/`occurrences`/`last_seen` in US1-AC3/AC4; tag each SC with the FRs it covers and add an explicit line for FR-032 and for deliberately-unmeasured FR-011.

**Z-09 — Layering and single-source-of-truth are violated at the exact boundary the spec claims to protect.**
- **Location:** Type Contracts `src/types/llm.ts` (L233–309) and `isWrittenStudioResponse` (L357–359); FR-045 (L226); Edge L140. Confirmed in code: `ERROR_CATEGORIES` is a private tuple in `src/services/memoryValidator.ts:119`, `oneOf`/`nonEmptyString` are private (L231/L235), `isPlainObject` is exported (L25); `src/types/*` today hold only declarations and const data.
- **Problem:** A class with a constructor and a JSON type guard are placed in `src/types/`, which is declaration-only today; the Written Studio domain schema lives in the agnostic-transport module although FR-034 keeps `completeJSON` schema-agnostic; and validating `category` at runtime needs the six-value list that already exists twice, making a third copy the path of least resistance.
- **Why it matters:** Placement is how the next feature finds the right file, and a third category list means adding a seventh `ErrorCategory` later silently makes the response validator reject valid model output — with no test to catch it. The spec is otherwise explicit about single-source-of-truth (L419), so this is an internal inconsistency.
- **Recommended change:** Keep `src/types/llm.ts` declaration-only; move `LLMError`+factory to `src/services/llmClient.ts` and `WrittenStudioResponse`+guard to `src/services/writtenStudio.ts`, mirroring `memoryValidator.ts`. Promote one exported category tuple next to `ErrorCategory` and require the guard to reuse existing primitives. State the "types are declaration-only" rule once. (C-10's unassemblable contract — duplicate `ErrorCategory` import, `export declare` in `.ts` — is a one-line RED-step fix that should ride this same pass.)

---

### Nit

**Z-N1 — Mechanical build items that will bite during RED but carry no design weight.**
- **Location:** `src/test/i18n-types.test.ts` pins an 11-key union and length 11 → FR-043 breaks it (Stage 5 N6). Type-contract hygiene: unused `ErrorCategory` import in block 1 and `LLMErrorInfo` duplicating the class members → fails `noUnusedLocals`/`noDirective` under `strict` (Stage 5 N2). `invalid_llm_config` is an unlocalized token (C-34/C-20). `TIME`/`Set` upper bound on `timeoutMs` (C-40).
- **Problem/Why:** Each is a small, real tripwire, but none changes architecture; they belong in the tasks list, not the design.
- **Recommended change:** Fold the i18n-test and unused-import fixes into the FR-043/type-contract edit; resolve `invalid_llm_config` by deciding it is a developer marker (scope SC-009 to `LLMError` copy only) rather than inventing a sixth user-facing key.

**Z-N2 — Section and field vocabulary drift becomes free to fix once Z-02 lands.**
- **Location:** C-29 (three names for the error section), C-52 (`occurrences`/`last_seen` renamed in prose), C-57/C-58/C-25 (hyphenation, spelling, bilingual headings).
- **Problem/Why:** Purely editorial, but they matter for Z-02 because canonical section names *are* the observability contract. Do them in the same edit as Z-02, nowhere else.
- **Recommended change:** Fix names once in FR-008 and reuse verbatim; use field identifiers as-is; translate the four story headings.

**Z-N3 — RTL is an unreachable branch presented as a capability.**
- **Location:** FR-027 (L186), Edge L113. Stage 5 N3.
- **Problem/Why:** Every preset is `ltr` and unknown codes resolve to generic `ltr`, so `direction: "rtl"` arrives only via a hand-edited file. The branch is cheap and harmless; the silence is the issue.
- **Recommended change:** Keep the branch; add one Assumptions line stating RTL is only reachable from stored/manual records today. No design change.

**Z-N4 — `ActiveErrorPriority` is a Key Entity with no declaration; exported limit constants are unnecessary surface.**
- **Location:** L376, L315–316. C-46, Stage 5 N1.
- **Problem/Why:** Inventory names a type implementers cannot import while omitting the two constants; FR-004/FR-006 only need module-private constants when selectors (Z-02) already expose selection.
- **Recommended change:** Restate `ActiveErrorPriority` as a selection rule (not a type), and keep the constants module-private since tests assert on selector output.

---

## 3. Which prior findings are load-bearing vs editorial

| Material — changes design, contract, or test strategy (must precede planning) | Editorial — defer to cleanup, no planning impact |
|---|---|
| C-02, C-03, C-04 (input bounds + taxonomy only), C-16 (disclosure only) → **Z-01** | C-24 edge-case grouping, C-25 language, C-27 FR-043 split, C-42 placeholder glyph |
| C-05, C-18, C-29 (as naming contract), C-30 → **Z-02 / Z-08** | C-31, C-32 empty-state wording, C-33 absolutes, C-52/C-55/C-56 copy |
| C-07, C-08, C-21, comprehension #3, Stage 5 M2 → **Z-03** | C-34, C-35, C-36, C-38–C-41, C-43–C-51, C-53, C-54, C-57–C-59 |
| C-06, C-09, C-14, C-15 → **Z-04** | comprehension nits #8–#19 (except #2, #5), Stage 5 N4/N5/N7 |
| C-01, C-02 (as document sections), C-22 → **Z-05** | C-60 process note (author plan/tasks anyway) |
| C-13, C-16-redaction, C-18-versioning, C-04-accounting → **Z-06 (reject as scope)** | — |
| Stage 5 M6, C-29 → **Z-07** | — |
| C-10, Stage 5 M3, M4 → **Z-09** | — |

Net: of the 8 critic blockers, **six collapse into Z-01/Z-02/Z-03/Z-04**; C-01/C-02 belong to the document-contract pass (Z-05). Of the 25 critic majors, roughly **eight are material**, the rest editorial. Of Stage 5's 7 majors, **M2→Z-03, M3/M4→Z-09, M5→Z-04 (fold), M6→Z-07, M7→Z-08** — Stage 5's majors survived almost entirely and are under-weighted in the critic list.

---

## 4. New risk introduced by the proposed mitigations themselves

These are the failure modes the *fixes* add; they must be bounded in the amendment text, not discovered at implementation time.

1. **Delimiter collision in the injection mitigation (Z-01).** Wrapping memory values in a data fence introduces a string that learner free text can itself contain. The escape rule must be specified, and it must remain deterministic (FR-001) — otherwise the mitigation re-opens the byte-identity property it was meant to protect. Specify "delimiter occurrences are neutralized by a fixed, deterministic transform," and forbid the transform from being locale- or timestamp-dependent.
2. **Truncation is a silent pedagogy change (Z-01 caps).** Per-field character caps change `pattern`/`correction` content with no error. Truncation must be deterministic, must not split grapheme clusters (Unicode — else byte-identity breaks across engines), and must emit an explicit marker. Cheap, but must be stated.
3. **HTTPS enforcement contradicts Assumption 414 (keyless local endpoints).** A naive "require https" rule breaks the exact `http://localhost` case the spec advertises. The rule must be `https:` **except loopback**, and that exception must be written, or the mitigation regresses a shipped assumption.
4. **Adding a sixth error code expands blast radius at the worst moment.** Any new code touches `LOCALE_KEYS`, both dictionaries, the parity test, SC-006, the error→key table, and the new Alternatives table. If Z-04 adds one code, it must be exactly one and the recommended reading is to prefer the *zero-code* option (cause-neutral copy + surfaced `httpStatus`) unless the taxonomy is judged unshippable.
5. **Golden fixtures become a second contract (Z-02/Z-08).** A checked-in fixture is only as good as the discipline of regenerating it. Blind `--update` turns the "prompt regression test" into a rubber stamp; hand-edited fixtures drift from the builders. Mitigate with a small fixed matrix (not the full combinatorial set) and a review rule, not a bigger fixture count.
6. **`cause`/debug reason reintroduces a leak channel (Z-06, C-19/C-37).** The fix to "diagnosability" is one serialization away from re-violating FR-041. If adopted, it must be structurally non-serializable (dev-flag off the error object, never in `message`), not a `cause` property on the error.
7. **Shared composition core risks premature abstraction (Z-07).** "One core with mode flags" is the classic over-generalization; five sections do not justify a parameterized engine. Specify shared *renderers*, and let each builder keep its own top-level assembly.
8. **Dual authority on fences is still unresolved (Stage 5 M5, C-17, C-59).** Whichever way Z-04 resolves it, pick one normative policy; the tolerant parser + strict prompt is the current, defensible compromise only if the residual ("prose around an unfenced object is not recovered") is written down. Otherwise the mitigation (tolerance) creates the impression of a robustness guarantee it does not provide.

---

## 5. Strengths that survive the critique

These held through all three prior stages and the codebase spot-checks; the amendment round should preserve them rather than redesign around them.

- **The decomposition is correct and minimal.** Two pure compilers over one validated input, one stateless network boundary. This matches `AGENTS.md` §C and keeps most of the feature testable without mocks. The critique found *missing boundary layers*, not a wrong core.
- **Upstream trust is respected.** The builders accept `CompAIMemory` and do not re-validate it; validation stays in Feature 001. That deliberate non-duplication is the correct instinct and is exactly what Z-09 must extend to `ErrorCategory`, not reverse.
- **Error secrecy is enforced by construction.** `message === i18nKey`, no provider body, no headers, no key (FR-041, SC-006). Only the public `config` field (C-12) and the untyped-throw gap (C-06) contradict it; the intent is right.
- **Purity is defined operationally.** FR-001 enumerates the exact forbidden dependencies (I/O, network, clock, randomness, environment formatting), which is why Z-02 is a one-decision fix rather than a rewrite of the determinism claim.
- **Schema-agnostic transport.** `completeJSON(request, validate)` never learns about Written Studio. This inversion is what lets one client serve both prompts and any future caller, and it is the strongest argument for keeping the Written Studio schema out of `types/llm.ts` (Z-09).
- **YAGNI is already explicit and load-bearing.** Out of Scope pre-empts retries/backoff, streaming, token accounting, tool calls, embeddings, persistence, Drive I/O, and prompt localization; Assumption 406 pre-empts top-N configurability. Z-06 is an argument to keep trusting this list, not to suspend it.
- **Ordering is fully determined and language-agnostic by construction.** `occurrences`→`last_seen`→`id` with a stated rationale and stored-order collocations; `code`+`direction`+`focus_areas` as the only language-specific inputs, no phonetic inventories. Adding a language stays a preset-only change — once Z-02 pins the `last_seen` render rule.
- **Zero new dependencies.** Hand-rolled guard plus injectable `fetchImpl` keeps the bundle clean and tests off the network — appropriate for a zero-backend SPA.
- **Self-containment of the mechanical contract.** Full type blocks, the exact locale JSON shape, the error→key table, and the dense edge-case matrix at L125–146 already read as a test matrix. The gaps are representation and organization, not absent thinking.

---

## 6. Minimal ordered amendment set (ready-for-planning threshold)

Six edits, in order. Each is a **decision**, sized as a spec paragraph, not a rewrite. Everything not listed here is safely deferrable to `plan.md`/`tasks.md` or the cleanup pass.

1. **Z-03 first — remove the five contradictions (one line each).** Cheapest, and it changes the meaning of the requirements every later edit builds on. Unblocks FR-002/009/014/015/011/003 for stable test-writing.
2. **Z-01 — add `## Risks & Mitigations` with the Data & Trust Boundary (4 numbered rules) + input bounds.** This is the missing layer and the vehicle for the Feature 001 privacy gate; it also satisfies C-02's standard requirement. Bound it with Z-06 (no token accounting, no redaction UI, no `PROMPT_VERSION`).
3. **Z-04 — freeze the transport contract in one pass:** `complete()` shape, `new URL`-based normalization with loopback exception, and the status-taxonomy decision (prefer zero new codes; at most one). Record the rejected options in the new Alternatives table.
4. **Z-02 / Z-08 — fix observability once:** canonical section markers + `last_seen` verbatim rule + one determinism term/encoding + exported selectors + one shared-block success criterion, backed by a small golden-fixture matrix and concrete US1-AC3/AC4 fixtures.
5. **Z-05 + Z-07 — document contract and composition:** add `## Alternatives Considered` (rows for steps 2–4 decisions), short Problem/Goals, promote Non-Goals; require shared section renderers for the five common sections.
6. **Z-09 + Z-N1 — placement and build hygiene:** declaration-only `types/`, runtime logic in `services/`, single exported `ErrorCategory` tuple reused by the guard, assembler-safe type block, and the pinned-i18n-test/`invalid_llm_config` resolutions. These are the last edits because they move code between files and depend on every signature above being final.

**Explicit severity accounting for this stage:** Blocker — 3 (Z-01, Z-02, Z-03). Major — 6 (Z-04, Z-05, Z-06, Z-07, Z-08, Z-09). Nit — 4 (Z-N1–Z-N4). No severity group is empty. The six-step order above is the minimum I would sign off before `plan.md`; the 30+ remaining critic/comprehension items are cleanup that does not gate planning and should be batched after step 6.
