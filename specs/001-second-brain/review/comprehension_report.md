# Stage 6 — Comprehension Test (re-audit)

**Target:** `specs/001-second-brain/spec.md` (lines 1–222, full file)
**Reviewer:** `egm-comprehension` (fresh naive reader, zero project knowledge, no standard applied)
**Round:** 2 of 2 (re-audit allowance used). First report retained as `comprehension_report_v1.md`.

## What this proposes

This feature spec defines the "Second Brain" foundation for a client-only language-learning app, in four parts. (1) A single strict record type `CompAIMemory` made of `schema_version` plus five sections (`language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, `collocations`), with enumerations for every field and a ban on storing `null`. (2) A memory factory that, given a target-language code, returns a complete record by copying declared defaults from a preset catalogue (`en-US`, `de-DE`, `fr-FR`, `zh-CN`) or from a generic neutral preset for any other code. (3) A "loader" that reads a JSON memory file associated with one target language, validates it without ever throwing, repairs individual bad fields in place, drops bad array entries, and otherwise returns the factory record; every outcome is accompanied by an ordered list of machine-readable diagnostics (`empty_file`, `invalid_json`, `language_mismatch`, `repaired_field`, …). (4) i18next configured with exactly two dictionaries, `es` and `en`, enforced by a test-suite parity check on keys, interpolation placeholders, plural categories, and non-empty string leaves, plus a single locale-resolution order for choosing the interface language.

## How the existing system works, per this document

The document does not describe an existing application. It treats this as the first feature of a greenfield product and relies on an external "constitution" (`AGENTS.md` at the repo root) for the stack and for one hard external contract: memory files are named `compai_memory_<lang_code>.json`. It asserts a zero-backend architecture in which a Google Drive file is the only persistence layer, and it places prompt compilation, Voice Bridge, error-ledger update rules, and Drive writes in later features. So the "existing system" a reader can infer is: repo + constitution + file-naming convention, with Drive reads implicitly in scope now and Drive writes explicitly deferred.

## Verification of the three previously reported contradictions

**1. Unsupported stored `ui_locale` — now unambiguous.** FR-031 closes the gap ("An unsupported stored value is treated as absent…"), gives an exact match rule with an example (`en-GB` → `en`), and US3.5 plus the edge case restate it consistently. The ordering problem of *when* the stored value becomes readable remains (finding 5).

**2. Generic-preset signalling — the contradiction is resolved, the mechanism is not.** FR-011 and US1.3 agree that the loader reports `generic_preset`. What remains is *how the loader knows*: the factory returns only `CompAIMemory`, no field marks preset origin, and no requirement exposes a preset-catalogue lookup, so the loader would have to test catalogue membership, a step the spec never authorizes.

**3. Factory rejection contract — now unambiguous at the factory boundary.** FR-009, US1.4, and FR-017 agree on the `TypeError` + `invalid_target_language_code` contract. Residuals: the fallback record's target code, possible double-reporting with `generic_preset` (finding 3), and the whitespace-only boundary (finding 8).

## Findings

### 1. The loader's own contract is never defined — Major
- **Affected Scope:** FR-015, FR-017, FR-026; US2 Independent Test (L36); Key Entities (`LoadResult` at L183, no `Loader` entity).
- **Discrepancy:** The loader is the central subject of Section C and of US2, and is referenced as early as L25, but the document never states what a loader *is*: inputs and outputs. `LoadResult` is defined; the loader that produces it is not. A fresh implementer cannot tell whether it receives raw bytes, a parsed object, or a `{ fileName, content }` pair, nor whether the active target language is an argument or derived. Every FR in Section C is phrased relative to this undefined boundary, so the requirements cannot be turned into tests.

### 2. "Active target language" is used as a given but never defined — Major
- **Affected Scope:** FR-025; US2.1 (L40); Edge Case `language_mismatch` (L99).
- **Discrepancy:** FR-025 compares against "the active target language"; the edge case says "the active file's language". A reader cannot tell whether that value comes from a user setting, the file name, or a caller argument. The routes are not equivalent: the file-name route makes `language_mismatch` nearly untriggerable; a settings route makes it routine.

### 3. What the loader returns when the factory rejects the target code — Major
- **Affected Scope:** FR-009 (L131), US1.4 (L26), FR-011 (L141), FR-003 (L122).
- **Discrepancy:** The rejection contract is clear, but its consequence is not. FR-009 says the factory produces no record, yet US1.4 requires the loader to return the generic preset memory. `CompAIMemory` mandates a `target_language.code`, and the spec never says which code the fallback carries (the invalid input, an empty string, a sentinel). Also, FR-011 requires `generic_preset` for any code without a dedicated preset, which an invalid code satisfies, so it is unclear whether one diagnostic or two are emitted.

### 4. Preset data cannot satisfy the required `label` field — Major
- **Affected Scope:** FR-003 and FR-009 vs FR-010 table (L132–139), FR-011 (L141).
- **Discrepancy:** FR-003 requires `label` (a human-readable endonym) on both language references; FR-009 promises zero missing required values; the preset table declares no `label`. The document never says where the label comes from (per-preset string, `Intl.DisplayNames`, or the raw code), nor what it is for the defaulted native language or an arbitrary generic code such as `pt-BR`. SC-002 becomes untestable with an expected value.

### 5. Where "stored `ui_locale`" lives, and the bootstrap order — Major
- **Affected Scope:** FR-031 (L167), FR-003 (L122), US3.5–6 (L62–63).
- **Discrepancy:** FR-031 resolves "on initialization" from "the stored `ui_locale`", but FR-003 places it inside the memory record read from Drive. Resolving the interface language therefore appears to require a completed Drive read, a sequencing prerequisite the document never acknowledges. It also never says whether a second copy exists in browser storage. A naive implementer will build a render-before-load path that FR-031 does not cover.

### 6. The read side of Drive is neither described nor explicitly scoped — Major
- **Affected Scope:** Out of Scope (L189), US2 premise (L32), SC-001 (L201), SC-006 (L206), Assumptions (L219).
- **Discrepancy:** Out of Scope defers only writing/syncing, which implies reading is in scope, but no FR describes how a file is located, fetched, or decoded; Assumptions only says the read boundary "is injectable and stubbed in tests". Meanwhile the feature promises "does not overwrite the file" and "zero writes to Drive" for a persistence layer it does not build. A reader cannot tell whether this feature ships a read adapter or only a pure in-memory transform.

### 7. FR-032 names the default locale outside the resolver it forbids — Major
- **Affected Scope:** FR-031 (L167), FR-013 (L143), FR-032 (L168), Edge Case (L109).
- **Discrepancy:** FR-031 says the resolver "MUST be the only place that names a default locale", and FR-013 says the `es` literal appears only inside that resolver. FR-032 then hardcodes `es` as the fallback dictionary, and the edge case repeats it. This is a normative MUST contradicted by another requirement in the same section, and it determines whether the fallback language is imported from one constant or written twice.

### 8. Whitespace-only target codes fall through every rule — Nit
- **Affected Scope:** FR-009 (L131), Edge Cases (L88–112).
- **Discrepancy:** FR-009's boundary is "non-empty string"; the invalid-input cases enumerate `""` and non-string only. `"   "` is non-empty, so by the letter it is accepted and gets the generic preset with `target_language.code = "   "`. Whether trimming is intended is unstated.

### 9. FR-008 refers to "optional fields" that the model does not have — Nit
- **Affected Scope:** FR-008 (L127) vs FR-001 (L120).
- **Discrepancy:** FR-001 says the record has no optional top-level field, and no sub-field is declared optional (`domain_context` *may be empty*, which is not absence). FR-008's "absence is represented by omission only for optional fields" describes a category that does not exist, leaving unclear whether any nested field may be omitted on input.

### 10. Diagnostic granularity for drops and warnings — Nit
- **Affected Scope:** `Diagnostic` (L184), FR-015, FR-017, Edge Cases (L101, L105).
- **Discrepancy:** `Diagnostic` has every locator optional, yet the edge cases say a dropped duplicate id "is reported" and `same_language_pair` is "a non-blocking warning" without stating which locators must be populated or what identifies the dropped entry. The duplicate-id reason code is not named. FR-015's "ordered list" leaves ordering undefined.

### 11. Project-specific downstream terms undefined — Nit
- **Affected Scope:** L1, L17, L190.
- **Discrepancy:** "Second Brain", "Voice Bridge", and "Written Studio"/"prompt compilation" appear as known entities but are defined nowhere and carry no link. A reader can still implement the feature, but cannot evaluate the priority argument that rests on them. By contrast, `AGENTS.md` is named with its location.

### 12. Two opposite tie-break conventions — Nit
- **Affected Scope:** Edge Cases L93 and L105; Assumptions L215.
- **Discrepancy:** Duplicate JSON keys resolve last-occurrence-wins, duplicate ledger ids resolve first-occurrence-wins. Both are explicit, but the asymmetry has no rationale, and one generic "dedupe" helper will silently get one wrong.

### 13. Success criteria do not cover the two newly introduced reason codes — Nit
- **Affected Scope:** SC-001 (L201), Edge Cases (L88–112), FR-011, FR-009.
- **Discrepancy:** SC-001 covers "every reason code in FR-017 … including every negative case in Edge Cases", but `generic_preset` and `invalid_target_language_code` appear only in US1.3/US1.4 and never in Edge Cases or a success criterion, so their coverage bar is unclear.

## Assessment

No Blocker. The three previously reported contradictions are resolved at the level they were raised. This round surfaces interface-level gaps that the earlier read did not: the loader's input contract, the meaning of "active target language", the fallback record's target code, and the source of the language `label`. Findings 1–4 and 6 block a test-first implementation more than any of the original contradictions did.
