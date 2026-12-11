# Goldfish Annotated Review Report

**Target:** `specs/005-learning-telemetry-export/spec.md` (`full file`, current 859 lines; reviewed at 858 before resolution)
**Source findings:** `specs/005-learning-telemetry-export/review/intermediate_zoom_out_report.md`
**Status:** resolved

**Resolution summary:** All 15 proposed fixes were accepted and applied. Removed FR-007's forced UTC; defined `share` as a 0–1 ratio with percent text and `share * 100` bar width; added the null `AnkiLabels` policy; added the HTTP 400 probe fallback and `LLMClientResult<void>`; corrected the Alternatives hook/Studio-shape comparison; applied `formattedCount` to the ledger occurrence count; caught invalid `Intl` options; normalized and localized `resolveAnkiLabels`; recorded the user-requirement provenance; removed the unused probe content API; required a shared text-export controller; removed the prompt-budget dependency from telemetry; made the 400 message generic; reworded FR-002; and aligned the visible telemetry label to “Mastered.”

## Prioritized Findings & AI Suggestions

### [Blocker 1] [`egm-zoom-out`] - Severity: High
*   **Affected Scope:** [FR-004](spec.md#L166), [FR-007](spec.md#L169), [US1.7](spec.md#L29), [edge cases](spec.md#L135-L136)
*   **Discrepancy Description:** FR-007 tells the ledger to call `formatDate` with `timeZone: "UTC"` for every `last_seen`. For a full timestamp with an offset, the ledger and the top bar can show different calendar days, undoing the Stage 5/7 fix.
*   **Rationale:** `formatDate` already applies UTC only to date-only values; the caller must not override full timestamps.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Removing the forced zone restores one policy and satisfies the offset edge case.
*   **Proposed Edit:** FR-007: call `formatDate(entry.last_seen, uiLocale)` with no options. Add a wiki/`LedgerTable` test with an offset timestamp near midnight and an injected top-bar zone.

### [Major 2] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [FR-016](spec.md#L181), [FR-024](spec.md#L189), [`TelemetryTierCount`](spec.md#L312-L318)
*   **Discrepancy Description:** `share` is a 0–1 proportion with no unit, rounding, text format, or bar-width contract. Two implementations can render `0.43`, `43%`, or a 0.43%-wide bar.
*   **Rationale:** The pure field was added to remove JSX arithmetic, but the presentation contract is unfinished.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Defining the unit and display makes the field safe and testable.
*   **Proposed Edit:** Define `share` as 0–1. Text uses `formatNumber(share, uiLocale, { style: "percent", maximumFractionDigits: 0 })`; bar width uses `share * 100` in the inline style. Add tests for `0`, `1`, and `total = 0`.

### [Major 3] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [`SecondBrainWikiView` paragraph](spec.md#L629), [`AnkiExportPanelProps`](spec.md#L546-L551), [FR-043](spec.md#L211)
*   **Discrepancy Description:** `AnkiExportPanelProps.labels` is required, but `memory` is nullable and `SecondBrainWikiView` would call `resolveAnkiLabels(memory.language_config...)` unguarded. The disabled no-memory state cannot render.
*   **Rationale:** The Stage 7 producer gap reappears in the null state.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A null policy makes the disabled state reachable without a second label authority.
*   **Proposed Edit:** `resolveAnkiLabels(nativeLanguageCode: string | null, uiLocale, dictionaries)` treats `null` as `uiLocale`. `SecondBrainWikiView` passes `memory?.language_config.native_language.code ?? null`. Add a null-memory `AnkiExportPanel` test asserting no throw and a disabled download.

### [Major 4] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [US2](spec.md#L35-L54), [FR-049/FR-050](spec.md#L220-L221), [Risks row](spec.md#L789), [error mapping](spec.md#L731)
*   **Discrepancy Description:** A reasoning-model endpoint that rejects `max_tokens` with HTTP 400 still fails the probe. Mapping 400 to a better message is not a mitigation.
*   **Rationale:** The pre-flight check still reports a working endpoint as failed.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A single fallback without `max_tokens` is the smallest real mitigation and keeps the five-token attempt.
*   **Proposed Edit:** `probe()` first sends `max_tokens: 5`; on HTTP 400 it retries once without `max_tokens` and no learner content. If the fallback succeeds, return success with `usedFallback: true`; if it fails, show the generic `settings.connection.rejected`. Update SC-008 to “at most two requests: one capped probe plus one 400 fallback.” Update US2, Risks, and tests.

### [Major 5] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Alternatives](spec.md#L773-L780)
*   **Discrepancy Description:** The hook alternative is rejected for a false transport reason. A `useConnectionTest` hook can call `testLLMConnection(config, { createClient })` and own only UI state. The alternatives also omit probing with the Studio request shape or a no-cap fallback.
*   **Rationale:** The comparison is not fair, and the alternative that addresses the remaining false negative is missing.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A correct alternative record makes the chosen inline/hook split defensible.
*   **Proposed Edit:** Replace the hook paragraph with the real state-machine trade-off. Add “probe using the Studio request shape / no cap” to the `max_tokens` alternative and state why the fallback was chosen.

### [Major 6] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [US1](spec.md#L15), [FR-065](spec.md#L239), [locale contract](spec.md#L703), `wiki.ledger.occurrences`
*   **Discrepancy Description:** FR-065 is global, but only the new count keys use `formattedCount`. The ledger’s existing `wiki.ledger.occurrences` still renders a raw integer, so `1234` does not become `1.234`/`1,234`.
*   **Rationale:** The “every count” promise has no implementation path for the ledger.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Updating the existing key closes the gap and keeps one count rule.
*   **Proposed Edit:** Change `wiki.ledger.occurrences` to use `{{formattedCount}}` plus numeric `count`; pass both from `LedgerTable`. Add a `LedgerTable` test with `1234`.

### [Major 7] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [FR-005/FR-006](spec.md#L167-L168), [formatter contract](spec.md#L269-L299)
*   **Discrepancy Description:** Invalid `timeZone`, `currency`, or `unit` options make `Intl` throw `RangeError`; FR-006 promises no throw for invalid input.
*   **Rationale:** A bad injected time zone would crash the top bar or ledger.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A `try/catch` around `Intl` construction preserves the public no-throw contract.
*   **Proposed Edit:** Wrap `Intl.DateTimeFormat`/`Intl.NumberFormat` construction in `try/catch` and return `null`. Add invalid-time-zone and invalid-number-option tests.

### [Nit 8] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [exporter contract](spec.md#L371-L385), [assumptions](spec.md#L841-L843)
*   **Discrepancy Description:** `resolveAnkiLabels` lives in the serializer, compares the primary subtag case-sensitively, and leaves the error-card occurrence count unlocalized.
*   **Rationale:** Label selection should be bounded, case-insensitive, and the study card should not contain a raw integer.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** These are small, testable corrections.
*   **Proposed Edit:** Normalize with `.toLowerCase()`. Add `formatOccurrences: (value: number) => string` to `AnkiLabels`; `resolveAnkiLabels` builds it with `formatNumber` in the chosen locale. Test `EN`, `es-ES`, and `fr-FR`. Keep the resolver in `ankiExporter.ts` while it stays label-only.

### [Nit 9] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Input](spec.md#L9), [Alternatives](spec.md#L774-L777)
*   **Discrepancy Description:** The spec asserts “the user explicitly requires” native-language Anki notes and `max_tokens: 5`, but its Input line does not record those requirements.
*   **Rationale:** A fresh reader cannot verify the provenance.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One assumption sentence makes the decision traceable.
*   **Proposed Edit:** Add to Assumptions: “The user brief explicitly requires native-language Anki notes and a `max_tokens: 5` probe; these are product requirements, not team preferences.”

### [Nit 10] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [model client contract](spec.md#L467-L482), [FR-049](spec.md#L220)
*   **Discrepancy Description:** `LLMConnectionProbe.content` has no consumer, and `CONNECTION_TEST_MAX_TOKENS` is public but only used internally.
*   **Rationale:** Every export is a compatibility promise.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A smaller probe result removes dead API.
*   **Proposed Edit:** Change `LLMConnectionProbe` to `{ readonly usedFallback: boolean }`. Keep the token constant module-private and assert `max_tokens: 5` in the request test.

### [Nit 11] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [FR-044](spec.md#L212), [`AnkiExportPanelProps`](spec.md#L546-L555)
*   **Discrepancy Description:** “Reuse the export-feedback state pattern” is not code reuse; `AnkiExportPanel` will duplicate `useBackup`/`BackupPanel` in-flight, success, failure, and zero-content logic.
*   **Rationale:** Two state machines can drift around stale results and unmount.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One shared controller keeps the behavior aligned.
*   **Proposed Edit:** Require a shared `useTextExport` controller (or fold the Anki controls into the existing export section) used by both `BackupPanel` and `AnkiExportPanel`. Name the shared state shape in FR-044 and test both panels.

### [Nit 12] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [FR-018](spec.md#L183), [Risks row](spec.md#L797)
*   **Discrepancy Description:** `selectActiveErrors` truncates to `MAX_ACTIVE_ERRORS`, a prompt-budget constant. Telemetry’s top-three list now depends on that budget.
*   **Rationale:** The `>= 3` test guards the symptom, not the coupling.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Using `compareLedgerEntries` directly removes the prompt dependency without adding a comparator.
*   **Proposed Edit:** FR-018: filter `status === "active"`, sort with `compareLedgerEntries`, `slice(0, 3)`. Remove the `MAX_ACTIVE_ERRORS >= 3` assertion and update the pin test.

### [Nit 13] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [error mapping](spec.md#L731), [FR-056](spec.md#L227)
*   **Discrepancy Description:** Every HTTP 400 is described as a `max_tokens` shape rejection. A 400 can mean an invalid model, URL, or another parameter.
*   **Rationale:** The learner may be sent to fix the wrong thing.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A generic message is honest and still actionable.
*   **Proposed Edit:** Make `settings.connection.rejected` generic: “The endpoint rejected the test request. Check the model, URL, and token settings.” Add an invalid-model 400 test.

### [Nit 14] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [FR-001/FR-002](spec.md#L163-L164)
*   **Discrepancy Description:** FR-002 says the formatter “MUST use `settingsStore.uiLocale`,” but FR-001 forbids importing a store.
*   **Rationale:** The callers pass the locale; the module must not read the store.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Rewording removes the apparent contradiction without changing the signature.
*   **Proposed Edit:** FR-002: “Callers MUST pass the authoritative `settingsStore.uiLocale`; the formatter module MUST NOT read the store or `i18n.language`. The `locale: UILocale` parameter is the only locale input.”

### [Nit 15] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [FR-022](spec.md#L187), [key-reuse note](spec.md#L697)
*   **Discrepancy Description:** The telemetry count key `resolvedErrors` and the reused ledger status leaf “Mastered” can label the same status two ways.
*   **Rationale:** The product’s ledger label is “Mastered”; the prose says “resolved.”
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One visible term avoids a label contradiction.
*   **Proposed Edit:** Rename the locale key to `wiki.telemetry.masteredErrors` and use “Mastered errors” in FR-022/US3. Keep `MemoryTelemetry.resolvedErrors` as the data field mapped from `status === "resolved"`, and add a sentence: “The stored status is `resolved`; the UI label is Mastered.”

## Summary

| Severity | Count | Proposed fixes | Contests | Escalations | Declines |
|---|---:|---:|---:|---:|---:|
| High | 1 | 1 | 0 | 0 | 0 |
| Medium | 6 | 6 | 0 | 0 | 0 |
| Low | 8 | 8 | 0 | 0 | 0 |
| **Total** | **15** | **15** | **0** | **0** | **0** |

All findings are accepted as valid; no escalation or contest is needed.
