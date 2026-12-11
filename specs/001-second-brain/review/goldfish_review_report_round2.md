# Goldfish Annotated Review Report — Round 2 (Comprehension Majors)

**Target:** `specs/001-second-brain/spec.md` (lines 1–222)
**Findings source:** `comprehension_report.md` (Stage 6 re-audit)
**Status:** resolved — all 7 fixes applied

Applied: FR-015 loader boundary; Out of Scope read scope; ActiveTargetLanguage and FactoryResult entities; FR-009 and US1.3/US1.4; FR-010/FR-011 labels; FR-031 bootstrap order; FR-032 fallback wording; Assumptions locale cache; SC-001/SC-006 write-path wording.

## Decisions

| # | Finding | Decision |
| --- | --- | --- |
| 1 | Loader contract undefined | PROPOSE FIX |
| 2 | "Active target language" undefined | PROPOSE FIX |
| 3 | Fallback record target code + double diagnostic | PROPOSE FIX |
| 4 | Preset data cannot supply `label` | PROPOSE FIX |
| 5 | `ui_locale` bootstrap order | PROPOSE FIX |
| 6 | Drive read scope ambiguous | PROPOSE FIX |
| 7 | FR-032 hardcodes `es` | PROPOSE FIX |

Two of these (3, 7) are defects introduced by the previous edit pass. Finding 7 is a direct contradiction of the sentence added to FR-031.

---

## Proposed edits

### 1. Define the loader boundary
**PROPOSE FIX.** Add to FR-015:

> The loader accepts the active target-language code and an injectable read boundary that returns the raw text of `compai_memory_<code>.json` or a not-found result, and returns a `LoadResult`. The loader performs no network call; tests inject the boundary.

Add to Out of Scope (L189): "Writing or syncing memory files to Google Drive. The real Drive client (OAuth, file discovery) is a later feature; this spec covers only the injectable read boundary."

### 2. Define "active target language"
**PROPOSE FIX.** Add to Key Entities:

> **ActiveTargetLanguage**: The target-language code the learner selected for the current session. The caller passes it to the loader; it selects the preset, the memory file, and the `language_mismatch` comparison.

Replace "the active file's language" in the edge case (L99) with "the active target language".

### 3. Fix the fallback record and the generic-preset signal
**PROPOSE FIX.** Two changes:

- FR-009 returns a factory result, not a bare record: "returns a `FactoryResult` containing the complete memory and `preset_source` (`dedicated` or `generic`)". Add the entity to Key Entities. US1.3 reports `generic_preset` from `preset_source`; the loader no longer has to infer catalogue membership.
- US1.4 and FR-009: on an invalid code, the loader returns a generic memory whose `target_language` is `{ code: "und", label: "Undetermined", direction: "ltr" }` and reports only `invalid_target_language_code`, not `generic_preset`.

### 4. Supply `label` from the preset layer
**PROPOSE FIX.** Extend FR-010:

> Each dedicated preset MUST declare the target-language endonym as `label`: `English (US)` for `en-US`, `Deutsch` for `de-DE`, `Français` for `fr-FR`, `中文` for `zh-CN`. The default native language uses the label `Español`.

Extend FR-011: "The generic preset uses the target code itself as `label`." This makes SC-002 testable with expected values.

### 5. Pin the locale bootstrap order
**PROPOSE FIX.** Rewrite FR-031's opening:

> On initialization, the UI locale MUST be resolved in this order: a supported `ui_locale` cached in local settings, else the browser's preferred language if it matches a supported locale, else `es`. After the active memory loads, a supported stored `ui_locale` wins, updates the cached value, and is reported as a switch if it differs.

This acknowledges that the memory record comes from Drive and names the pre-load source. Add to Assumptions: "The settings cache is browser-local and is not learning data."

### 6. Scope the Drive read explicitly
**PROPOSE FIX.** Covered by the Out of Scope sentence in item 1. Also reword SC-001/SC-006's "calls no write API" to "the loader exposes no write path", so the criterion does not imply a Drive client exists.

### 7. Stop FR-032 from naming `es`
**PROPOSE FIX.** FR-032: "present in the fallback dictionary (the terminal locale of the FR-031 resolver)". Edge case L109: "falls back to the fallback dictionary". This keeps the single literal in the resolver.

---

## Residual nits (not proposed for edit)

Findings 8–13 are recorded in `comprehension_report.md` and left as accepted trade-offs: whitespace-only codes, the vacuous optional-field clause, diagnostic locator granularity, undefined downstream product terms, the two tie-break conventions, and SC coverage of the two new reason codes. None blocks an implementer who follows the FRs.
