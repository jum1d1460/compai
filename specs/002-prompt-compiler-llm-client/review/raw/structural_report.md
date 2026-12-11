# Structural Review — `specs/002-prompt-compiler-llm-client/spec.md`

**Scope audited:** lines 1–421 (full file)
**Standard applied:** `specs/001-second-brain/review/standards/feature-spec-standard.md`
**Externally verified references:** `src/types/memory.ts`, `src/types/i18n.ts`, `src/locales/es.json`, `src/locales/en.json`, `.specify/memory/constitution.md` (all exist)

## Observed Structure

```
H1 Feature Specification: Prompt Compiler & Agnostic LLM Client
├── metadata block (Branch / Created / Status / Input)
├── H2 User Scenarios & Testing *(mandatory)*
│   ├── H3 User Story 1..4 (Priority / Why / Independent Test / Acceptance Scenarios)
│   └── H3 Edge Cases
├── H2 Requirements *(mandatory)*
│   ├── H3 Functional Requirements
│   │   └── H4 A..E
│   ├── H3 Type Contracts
│   ├── H3 Key Entities
│   └── H3 Out of Scope
├── H2 Success Criteria *(mandatory)*
│   └── H3 Measurable Outcomes
└── H2 Assumptions
```

The heading tree itself is well-formed: no skipped levels, no orphaned H4s, and every H4 is nested under a single H3. The defects below are completeness, symmetry, and traceability defects, not broken nesting.

---

## Blocker

### B1. Missing mandatory "Alternatives Considered" section
- **Location:** Document level — absent between `## Out of Scope` (ends line 387) and `## Success Criteria` (line 389); standard lines 13–18.
- **Problem:** The standard's Alternatives Rule is explicit and binary: the specification "fails this standard if it proposes a single path without proving that other viable designs were considered and rejected for specific, documented reasons." The document commits to one design for every decision (two pure builders, five error codes, first-fenced-block JSON extraction, `1500`-style top-five limits, `NETWORK_ERROR` for all unmapped statuses) with no rejected alternatives recorded. Assumptions (lines 404–421) justify chosen behavior but never present a discarded option and its rationale.
- **Why it matters:** A fresh reader cannot distinguish a considered design from an accidental one, and reviewers have no record of which trade-offs (e.g., one unified prompt builder vs two, string return vs response envelope, error-code expansion vs the fixed five) were consciously rejected. This is the standard's single explicit fail condition, so it blocks sign-off regardless of the document's otherwise strong content.
- **Recommended change:** Add a top-level `## Alternatives Considered` H2 (before `## Success Criteria`) with at least: unified vs separate prompt builders; `complete()` returning `string` vs `Promise<LLMResponse>`; per-status error codes vs the fixed five-code union; JSON-mode/`response_format` vs prompt-enforced JSON + client extraction; schema validation in the client vs an injected type guard. For each, state the rejected option and the specific reason (purity, vendor agnosticism, testability, i18n surface).

---

## Major

### M1. Missing Problem Statement and Goals
- **Location:** Document level — after the metadata block (lines 1–9); standard lines 30–31. Partial motivation exists only in the `Input` quote (line 9) and per-story `Why this priority` (lines 17, 38, 61, 83).
- **Problem:** The standard requires a Problem Statement (business/user problem) and Goals & Non-Goals. The document supplies non-goals (`## Out of Scope`, lines 378–387) but no dedicated problem statement and no explicit goals list. Feature motivation is inferable only by synthesizing four separate `Why this priority` paragraphs.
- **Why it matters:** The standard's Core Principle requires a reader unfamiliar with the codebase to understand "the business motivation" directly. Motivation scattered across four story blocks does not satisfy a section-level contract, and the absence of Goals makes it impossible to check scope closure later.
- **Recommended change:** Add `## Problem Statement` (the zero-backend learner need, why vendor-coupled prompt logic and raw provider errors are unacceptable) and `## Goals` (deterministic prompt compilation, vendor-neutral transport, fully localizable errors). Keep `## Out of Scope` as the published Non-Goals and cross-link it as such.

### M2. Missing Risks & Mitigations section
- **Location:** Document level — absent; related fragments at lines 99–146 (`Edge Cases`), 404–421 (`Assumptions`); standard lines 20–24 and 35–36.
- **Problem:** The standard requires explicit identification of failure modes, security implications, scalability limits, and how each will be mitigated. Failure modes are enumerated in `Edge Cases`, but there is no mitigation narrative and no consolidated security treatment. Security is only implied piecemeal (FR-041, line 206; SC-006, line 398) and never framed as a risk with residual exposure.
- **Why it matters:** `Edge Cases` answers "what must the code do," not "what can go wrong at the feature level and what bounds the damage." Unlisted feature-level risks here include: API keys in browser storage, CORS rejection by arbitrary endpoints, prompt injection via learner-authored content in `CompAIMemory`, and unbounded prompt size from long collocation/ledger strings.
- **Recommended change:** Add `## Risks & Mitigations` with at least: secret exposure (key held client-side, never logged, never echoed into errors — cite FR-041), malicious/oversized memory content entering the prompt (escaping/truncation policy), third-party endpoint CORS/provider drift, and prompt-length growth. State the mitigation or the accepted residual risk for each.

### M3. Missing Proposed Architecture / data-flow section
- **Location:** Document level — partial substitutes at lines 311–320 (`src/services/promptBuilder.ts`) and 228–362 (`Type Contracts`); standard lines 32–33.
- **Problem:** The standard requires component layout, data flows, and ecosystem integration. The document gives file paths and type signatures but no narrative of how `CompAIMemory` → prompt builder → `LLMClient` → `WrittenStudioResponse` compose at runtime, and no statement of the boundary between this feature and Feature 001 / the later persistence feature.
- **Why it matters:** The type blocks are a contract inventory, not an architecture. A new engineer must reverse-engineer call order, ownership of the validator, and where the injected `fetchImpl` sits from scattered FRs (FR-029–FR-037).
- **Recommended change:** Add a short `## Proposed Architecture` H2 or an explicit "### Data Flow" H3 under Requirements: a numbered flow (memory record ingested → builder emits string → caller sends via `complete`/`completeJSON` → validator returns typed object → UI consumes `i18nKey`), plus a one-line statement of the module boundary against Feature 001 types and the deferred persistence feature.

### M4. Contradictory return contract for `complete()`
- **Location:** FR-033 (line 195), User Story 2 Acceptance Scenario 6 (line 49), Type Contracts `LLMClient.complete` (lines 276–283) and `LLMResponse` (lines 272–274).
- **Problem:** FR-033 states `complete(request)` "MUST resolve to the assistant content from `choices[0].message.content` as a string," and US2-AC6 says it "returns the assistant content … as a string." The normative Type Contract declares `complete(request): Promise<LLMResponse>`, i.e. an object wrapper, not a string. A reader cannot tell whether the resolved value is `string` or `{ content: string }`.
- **Why it matters:** This is a direct conflict inside a section the document itself labels "normative" (line 230). Any test and implementation written from the spec will disagree on the assertion shape, which is exactly the ambiguity a spec must eliminate.
- **Recommended change:** Pick one contract and align all three locations. Preferred: keep `Promise<LLMResponse>` and rewrite FR-033 as "resolve to an `LLMResponse` whose `content` is `choices[0].message.content`"; alternatively change the type to `Promise<string>` and delete `LLMResponse` or repurpose it.

### M5. Normative Type Contracts cannot be assembled into one file (duplicate import, unused import)
- **Location:** Lines 233–234 (`// src/types/llm.ts`) and lines 323–324 (`// Written Studio response contract (src/types/llm.ts, continued)`); third block at lines 311–320.
- **Problem:** Both `src/types/llm.ts` blocks declare `import type { ErrorCategory } from './memory'`. Since the second block is explicitly marked "(continued)" for the same file, concatenating the two produces a duplicate identifier for `ErrorCategory` (a TypeScript error). In the first block the import is also unused, because `ErrorCategory` is only referenced by `NewErrorSuggestion` in the second block.
- **Why it matters:** The document calls these contracts "normative" (line 230). A normative artifact that cannot be pasted into its declared file without modification will either be transcribed incorrectly or force an improvised deviation at implementation time.
- **Recommended change:** Keep a single import in the first `src/types/llm.ts` block and remove the import from the "(continued)" block, or merge both blocks into one. Note explicitly that the second block is a continuation to be appended, not a standalone module.

### M6. Requirement → Success Criteria traceability is incomplete and implicit
- **Location:** `### Functional Requirements` (lines 150–226, FR-001–FR-045) vs `### Measurable Outcomes` (lines 391–402, SC-001–SC-010).
- **Problem:** No SC cites any FR ID and no FR cites an SC. Roughly a dozen requirements have no measurable outcome at all, most importantly FR-032 (config validation must throw `TypeError` containing `invalid_llm_config` before any network call) — US3-AC9 tests it, but SC-006 only covers the five typed LLM codes, and a `TypeError` is deliberately outside that set, so config validation is unmeasured. Other uncovered groups: FR-006/FR-007 (collocation five-limit and empty statement), FR-009 (compa tone), FR-011 (native-language explanations), FR-013–FR-015 (tier definitions and strictness mapping), FR-017–FR-019 (`memory_updates` new-only instruction), FR-023/FR-024 (pacing and oral-correction rules), FR-025–FR-028 (pronunciation/rtl/no-JSON), FR-030 (POST + `stream: false` body), FR-036/FR-037 (injectable fetch, timer clearing).
- **Why it matters:** Without a bidirectional link the document cannot demonstrate that every MUST is verifiable, and a dropped requirement will pass review silently. This is the single most consequential structural gap after the missing standard sections.
- **Recommended change:** Add a traceability column or trailing tag to each SC (e.g., `SC-003 (FR-004, FR-005)`) and add SCs — or explicitly fold requirements into existing SCs — for FR-032, FR-023/FR-024, FR-025–FR-028, and FR-030. Where an FR is intentionally non-measured (FR-011, per line 387), say so in the SC section rather than only in Out of Scope.

### M7. Edge Cases are an ungrouped 45-item flat list that duplicates upstream sections
- **Location:** `### Edge Cases`, lines 99–146.
- **Problem:** Forty-five single-line bullets mix three unrelated concerns — prompt compilation (lines 103–113), endpoint/transport (114–124), and JSON extraction/validation (125–146) — with no sub-headings, unlike the `A`–`E` thematic grouping used in Functional Requirements. Many entries are verbatim restatements of acceptance scenarios (e.g., 114–116 duplicate US2-AC1–AC3; 119–123 duplicate FR-039/FR-040; 128–131 duplicate US2-AC7–AC8), and some are normative mappings rather than edge cases (121, 122).
- **Why it matters:** The section is the spec's densest block and the hardest to audit; a missed line here is a missed test. The break in symmetry with the A–E grouping makes the document read as two different organizational conventions. Duplication also creates multiple sources of truth: an edit to FR-039 can silently desynchronize Edge Case 121.
- **Recommended change:** Split `### Edge Cases` into `#### Prompt compilation`, `#### Transport & endpoint normalization`, and `#### JSON extraction & validation`, mirroring FR groups A, D, and E. Remove entries that merely repeat an FR or acceptance scenario, replacing them with a cross-reference (e.g., "See FR-039 for status mapping"). Keep genuine boundary cases (fence without closing fence, prose outside fence, unknown keys, type guard throwing).

---

## Nit

### N1. Mixed-language headings and metadata
- **Location:** H1 line 1 (English) vs user-story H3s lines 13, 34, 57, 79 (Spanish) vs all body text and the `Input` quote (line 9) in Spanish.
- **Problem:** Every navigational heading except the H1 and H2s is Spanish while content is English; the `Input` field is Spanish.
- **Why it matters:** A reader scanning the outline sees a language switch at every section, and the inconsistency looks like translation drift in an otherwise English document — ironic in a spec whose first purity requirement (FR-002) is language-agnosticism.
- **Recommended change:** Normalize user-story headings to English (`User Story 1 - Compile the Written Studio prompt from memory`) and either translate or explicitly label the `Input` quote as the verbatim requester statement.

### N2. Placeholder `…` inside a normative locale contract
- **Location:** FR-043, lines 208–224 (JSON block lines 210–222, clarifying note line 224).
- **Problem:** The FR mandates five keys "with non-empty, user-facing translations," then displays `"…"` as each value and requires the "exact structure" shown. The following sentence resolves the intent, but the block as written contradicts the non-empty mandate and echoes the placeholder prohibition of FR-003.
- **Why it matters:** A literal reader can satisfy the shown structure while violating the same FR's non-empty clause.
- **Recommended change:** Replace `"…"` with `"<localized copy>"` or `"TODO(locale)"` and add `// placeholders — must be replaced` as a comment, so the block cannot be mistaken for shippable content.

### N3. No stable identifiers for acceptance scenarios and edge cases
- **Location:** Lines 21–30, 42–53, 65–75, 87–95 (numbered restarts per story) and the unnumbered Edge Cases list.
- **Problem:** Acceptance scenarios restart numbering at 1 in each story and carry no IDs; Edge Cases have no IDs. Traceability references must therefore cite prose positions.
- **Why it matters:** Test plans and review findings cannot cite a scenario unambiguously, and the FR↔SC traceability gap (M6) is harder to close.
- **Recommended change:** Adopt `US1-AC1 … US1-AC8`, `US2-AC1 …`, and `EC-01 …` identifiers, and use them in the traceability matrix.

### N4. Unnamed cross-reference to the "existing dictionary parity check"
- **Location:** FR-043, line 208; also SC-008, line 400.
- **Problem:** The requirement depends on an "existing dictionary parity check" and a "compile-time locale key list" without naming the file or test. Only `src/types/i18n.ts` is named.
- **Why it matters:** Cross-reference accuracy degrades when the referenced artifact is unnamed; a reader cannot confirm the dependency exists.
- **Recommended change:** Name the parity test file/path explicitly (or mark it as "to be located in Feature 001 test suite") and cite `LOCALE_KEYS` in `src/types/i18n.ts` by symbol.

### N5. Inconsistent capitalization across H4 requirement groups
- **Location:** Lines 152, 165, 179, 189, 201.
- **Problem:** `A. Prompt compiler purity and shared selection rules` and `D. Agnostic LLM client transport` are sentence case; `B. Written Studio prompt`, `C. Voice Bridge prompt`, and `E. Typed errors and localization` are title-style/sentence hybrids.
- **Why it matters:** Purely cosmetic, but it undercuts the otherwise disciplined outline.
- **Recommended change:** Standardize all five to sentence case.

### N6. `ActiveErrorPriority` listed as a Key Entity but undefined in Type Contracts
- **Location:** Line 376 vs `### Type Contracts` (lines 228–362).
- **Problem:** Every other Key Entity maps to a declared type (`LLMClientConfig`, `LLMError`, `WrittenStudioResponse`, `Correction`, etc.); `ActiveErrorPriority` has no corresponding declaration, while the actual selection constants (`MAX_ACTIVE_ERRORS`, `MAX_RELEVANT_COLLOCATIONS`, lines 315–316) are not listed as entities.
- **Why it matters:** The entity inventory claims a type that implementers cannot import, and omits the two constants that FR-004/FR-006 make normative.
- **Recommended change:** Either declare `ActiveErrorPriority` in the prompt-builder block (or rename it to describe the selection rule rather than a type), and add the two exported constants to Key Entities.

### N7. `Out of Scope` is nested under `Requirements` and substitutes for Non-Goals
- **Location:** `### Out of Scope`, line 378, under `## Requirements` (line 148).
- **Problem:** Scope exclusion is a document-level statement, not a requirement; and the standard's `Goals & Non-Goals` concern is only half-served (non-goals yes, goals no — see M1).
- **Why it matters:** A reader scanning `## Requirements` does not expect exclusions there, and the placement hides the non-goal contract from the document outline.
- **Recommended change:** Promote to a top-level `## Out of Scope / Non-Goals` H2 adjacent to the new `## Goals` (M1).

### N8. FR-004/FR-006 mandate "a single named constant" without naming it
- **Location:** Lines 157 and 159 vs constants at lines 315–316.
- **Problem:** Both FRs require the limit live in "a single named constant" but do not name the constant; the names appear only later in the prompt-builder contract block.
- **Why it matters:** Minor traceability friction — the requirement is checkable only after cross-reading two sections.
- **Recommended change:** Cite `MAX_ACTIVE_ERRORS` and `MAX_RELEVANT_COLLOCATIONS` directly in FR-004/FR-006.

### N9. SC-010 is not automatable and conflicts with the metrics assumption
- **Location:** SC-010, line 402 vs Assumptions line 421 ("Metrics are evaluated by automated unit tests and a repository audit").
- **Problem:** "A learner can copy the Voice Bridge prompt into an external voice tool without editing it" is a human judgment, not an automated check, contradicting line 421; only the second clause (`zero unresolved placeholders`, `zero vendor names`) is machine-checkable.
- **Why it matters:** `### Measurable Outcomes` must contain only measurable outcomes; mixing in a manual criterion weakens the section's contract.
- **Recommended change:** Restate SC-010 in automatable terms (prompt contains no placeholder tokens, no vendor names, contains all nine sections and no JSON instruction) and move the "copy/paste works in an external tool" claim to Assumptions or a manual QA note.

### N10. Unlinked file and feature references
- **Location:** Line 9 ("Feature 001"), lines 234/313/324/362 (`./memory`, `src/types/memory.ts`), line 420 (`AGENTS.md`, `.specify/memory/constitution.md`).
- **Problem:** References are plain code spans with no links; "Feature 001" has no path even though `specs/001-second-brain/spec.md` exists and all cited implementation files exist.
- **Why it matters:** Navigability only; no correctness issue.
- **Recommended change:** Link the Feature 001 spec and the constitution by relative path on first mention.

### N11. Nested quadruple-backtick inline code at line 50
- **Location:** User Story 2, Acceptance Scenario 7, line 50.
- **Problem:** The fenced-JSON example is written as a four-backtick inline span containing a three-backtick fence. It is legal CommonMark but visually noisy and easy to mangle in downstream renderers or copy-paste.
- **Why it matters:** Readability only, and this is the one acceptance scenario most likely to be quoted into a test name.
- **Recommended change:** Replace with a short fenced block or describe it in words: "wrapped in a triple-backtick `json` fence."

### N12. Locale JSON contract is embedded in FR-043 rather than Type Contracts
- **Location:** FR-043, lines 210–222, inside Functional Requirements group E.
- **Problem:** The document centralizes normative shapes in `### Type Contracts` (TypeScript blocks) but places the normative JSON shape in an FR. Structural symmetry is broken for the one non-TypeScript contract.
- **Why it matters:** Readers looking for "the contracts" will not find the locale shape where every other contract lives.
- **Recommended change:** Move the JSON block to `### Type Contracts` and have FR-043 reference it, matching how FR-016 and FR-045 reference that section.

---

## Severity Summary

| Severity | Count | IDs |
|---|---|---|
| Blocker | 1 | B1 |
| Major | 7 | M1–M7 |
| Nit | 12 | N1–N12 |

---

## Strengths

- **Heading hierarchy is structurally sound.** H1 → H2 → H3 → H4 with no skipped levels; all five H4 requirement groups are correctly nested under `### Functional Requirements`, and both code-language and prose subsections follow the same pattern.
- **All three spec-kit mandatory sections are present and marked** (`User Scenarios & Testing`, `Requirements`, `Success Criteria`, each `*(mandatory)*`), and the metadata header (Branch / Created / Status / Input) is complete.
- **Requirement numbering is clean.** FR-001 through FR-045 are contiguous with no gaps, duplicates, or reused numbers, and they are partitioned into five coherent thematic groups (A–E) whose scope accurately matches their contents.
- **User stories are fully symmetric.** All four carry the same Priority / Why this priority / Independent Test / Acceptance Scenarios quartet, and all acceptance scenarios use strict Given/When/Then phrasing with concrete literals rather than abstractions.
- **Normative contracts are declared with language-tagged fenced blocks and file paths**, and every type referenced in an FR (`LLMClientConfig`, `LLMClientDeps`, `LLMClient`, `LLMError`, `WrittenStudioResponse`, `Correction`) is actually declared — only `ActiveErrorPriority` (N6) is orphaned.
- **Cross-references to the codebase were verified accurate.** `ErrorCategory`, `Direction`, `CollocationStatus`, and `CompAIMemory` exist in `src/types/memory.ts`; `LOCALE_KEYS` exists in `src/types/i18n.ts`; both locale files and `.specify/memory/constitution.md` exist. FR-043's claim about a compile-time locale key list is factually grounded.
- **Success Criteria are numbered contiguously (SC-001–SC-010), quantified with percentages**, and SC-004's "nine required sections" exactly matches the nine-section Voice Bridge order in FR-008 — a non-trivial consistency win.
- **Edge Cases are genuinely exhaustive** and cover the hard boundary conditions (fence without closing fence, prose outside fence, type guard throwing, RTL direction, empty ledger/collocations, whitespace-only `baseUrl`), even though their organization needs work (M7).
- **Assumptions are unusually thorough (16 entries)** and correctly declare the unmeasured-by-design areas, keeping hidden assumptions out of the requirements.

**No findings** in the following groups: **empty** — none. Blocker, Major, and Nit each contain findings.
