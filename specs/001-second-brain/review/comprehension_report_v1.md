# Stage 6 — Comprehension Test

**Target:** `specs/001-second-brain/spec.md` (lines 1–220, full file)
**Reviewer:** `egm-comprehension` (naive reader, zero project knowledge, no standard applied)
**Note:** The test ran against the pre-repair text. Line references will shift after any Stage 5 remediation.

## What this proposes

The document specifies a new "Second Brain" foundation: one strict record type, `CompAIMemory`, with exactly six top-level fields (a schema version plus language configuration, pedagogy configuration, learner profile, error ledger, and collocations), with one isolated record per target language. A factory builds a complete record for any target-language code from dedicated presets for `en-US`, `de-DE`, `fr-FR`, and `zh-CN`, or a generic neutral fallback. A defensive loader must never throw: it returns a usable record plus an origin (`stored` or `factory`) and an ordered list of reason-coded diagnostics, repairing individual fields, dropping invalid ledger/collocation entries, falling back to factory memory, and migrating legacy version-0 data to version 1. It also specifies the UI localization layer: Spanish and English dictionaries with identical key, placeholder, and plural-category structure, enforced by an automated parity check, plus fallback behavior for missing keys.

## How the existing system works, per this document

This is a draft specification for a feature that does not yet exist; the document describes almost no current behavior. The environment it assumes is a client-side, zero-backend application whose only persistence layer is Google Drive, with one JSON file per target language named `compai_memory_<lang_code>.json`. It also assumes an i18n runtime with `es` and `en` dictionaries, and a "project constitution" that fixes the file-naming convention, test runner, i18n runtime, and type system. The only current-system mechanisms it actually names are an injectable Google Drive read boundary and the rule that persistence is a separate, explicit user action (explicitly out of scope for this feature).

## Findings

### 1. Contradictory locale fallback and undefined browser matching — Major
- **Affected Scope:** US3 scenario 5 (L62), Edge Cases L108, FR-031 (L167).
- **Discrepancy:** FR-031 defines a three-step resolution order: stored `ui_locale` if supported, else the browser's preferred language if supported, else `es`. US3.5 and the edge case say an unsupported stored value (`"xx"`, `""`, non-string) "falls back to Spanish." A reader cannot tell what happens when the browser prefers `en` and the stored value is `"xx"`: English or Spanish? FR-031 also does not define "matches a supported locale" (exact `en` only, or BCP-47 prefix such as `en-GB`), nor whether the browser-resolved locale is written back into the memory record. Because the factory stores `ui_locale = "es"`, a browser-`en` user would see English once and Spanish thereafter; that behavior is described nowhere.

### 2. "Marks the preset source as generic" has no field to hold it — Major
- **Affected Scope:** US1 scenario 3 (L25), FR-001 (L120), FR-011 (L141), Key Entities (L175–184).
- **Discrepancy:** Scenario 3 says the factory "marks the preset source as generic." `CompAIMemory` has exactly six top-level fields and no entity has a `preset_source` attribute. Either the scenario implies an undeclared seventh field (contradicting FR-001), or "marks" means "reports a `generic_preset` diagnostic" (FR-011). A tester cannot tell which to assert.

### 3. Factory rejection contract is undefined — Major
- **Affected Scope:** US1 scenario 4 (L26).
- **Discrepancy:** "Rejects the input with a deterministic validation outcome and produces no memory record" does not define an observable contract. Does the factory throw, return an error result, return `null`, or return a diagnostic? Is there a reason code? What counts as "non-string" (`null`, `undefined`, an object, a number)? The loader is required to never throw; the factory's posture is unstated. The acceptance criterion is not testable as written.

### 4. `ui_locale` scope (global vs per target language) is unstated — Minor
- **Affected Scope:** FR-003 (L122), US3 (L48–63), FR-033 (L169), Key Entities `CompAIMemory`.
- **Discrepancy:** `ui_locale` lives inside `language_config`, which is part of the per-target-language record, yet US3 treats the interface language as a global learner setting. The document never states whether switching the target language also changes the UI language, or which memory's `ui_locale` counts during the FR-031 load.

### 5. Undefined product modules: Voice Bridge, Written Studio, Wiki — Minor
- **Affected Scope:** US1 "Why this priority" (L17), Out of Scope (L189), FR-034 (L170).
- **Discrepancy:** These project-specific modules are referenced with no definition or link. A reader cannot tell what they are, whether they exist, or how they relate to this feature. The rest of the document defines its own concepts, so this stands out.

### 6. "Project constitution" never named or linked — Minor
- **Affected Scope:** Assumptions L216, L218; FR-035 (L171); SC-007 (L206).
- **Discrepancy:** The constitution fixes the file-naming convention, i18n runtime, test runner, and type system, but the document does not name or locate it. Since the filename convention drives `language_mismatch` and the isolation model, a fresh reader cannot verify the external contract. "The project's automated verification" (FR-035) is likewise unnamed.

### 7. "Configuration layer" and "preset catalogue" undefined — Minor
- **Affected Scope:** FR-013 (L143), US4 scenario 1 (L77), Key Entity `LanguagePreset` (L182).
- **Discrepancy:** FR-013 requires defaults to live "only in the preset/configuration layer," but no configuration layer is defined. "The preset catalogue" is used without linking it to `LanguagePreset`; a reader cannot tell whether it is the FR-010 preset set.

### 8. Diagnostic payload shape undefined — Minor
- **Affected Scope:** FR-015 (L148), FR-017 (L150), US2.2 (L41), FR-030 (L166), FR-032 (L168).
- **Discrepancy:** FR-015 says each diagnostic carries only a reason code, but scenarios require the repaired field, the missing key, the file, and placeholder mismatch details. FR-032 introduces diagnostics for missing dictionary keys without a reason code, while every other diagnostic has one. The parity-check failure output is also unspecified as a structure.

### 9. "The fallback dictionary" is undefined — Minor
- **Affected Scope:** FR-032 (L168), FR-031 (L167).
- **Discrepancy:** FR-032 never says whether the fallback dictionary is `es`, an i18next fallback language, or something else. With two dictionaries it is likely `es`, but that is assumed knowledge.

### 10. Loader input contract and "active target language" undefined — Minor
- **Affected Scope:** FR-015 (L148), US2 (L30–44), Edge Cases L99–L100.
- **Discrepancy:** FR-015 defines only the loader's output. The document never states the loader's input: the active target-language code, the raw JSON text, or the Drive read boundary. The `language_mismatch` and "rebuild `language_config` from the active target code" rules depend on that input. "The active target language" is used throughout but never defined.

### 11. FR-008 optional-field clause is vacuous — Nit
- **Affected Scope:** FR-008 (L127), FR-001 (L120).
- **Discrepancy:** FR-008 says absence is represented by omission "only for optional fields," but FR-001 states there are no optional top-level fields and no nested optional fields are defined. The clause invites a search for optional fields that do not exist.

### 12. Edge case mentions save behavior that is out of scope — Nit
- **Affected Scope:** Edge Cases L98, Out of Scope L188.
- **Discrepancy:** "Unknown extra top-level keys … not persisted on save" refers to a save path that this feature excludes. The reader cannot tell whether a save path is in scope or the sentence is a forward reference.

### 13. Edge-case coverage is uneven — Nit
- **Affected Scope:** Edge Cases L94–L97, L105; Assumptions L214.
- **Discrepancy:** FR-021 includes `schema_version = 0` as legacy but the Edge Cases list mentions only missing/`null`. Duplicate `error_ledger` IDs are handled explicitly while duplicate collocation IDs appear only in Assumptions. A reader using Edge Cases as the test matrix could miss these cases.

### 14. FR-024 "migration step unavailable" is unreachable — Nit
- **Affected Scope:** FR-024 (L157).
- **Discrepancy:** The condition cannot occur given the stated model (only version 0 migrates to version 1). "Unavailable" is undefined and undetectable.

### 15. Terms used without a gloss — Nit
- **Affected Scope:** FR-003 (L122), US1 (L23), US3 Independent Test (L54).
- **Discrepancy:** "Endonym" is explained only as "human-readable," which does not convey "the language's native name." "Session" is central to US1 but never defined. "Application shell" is used without definition. Context makes them guessable, but an inline gloss would remove the assumption.

## Assessment

No Blocker. The paraphrase is possible for every section, and the document is unusually explicit about its own model. The significant issues are two genuine internal contradictions (finding 1: Spanish fallback vs browser preference; finding 2: "marks the preset source" vs the fixed six-field record) plus the untestable factory rejection contract (finding 3). Those three should be resolved before implementation.
