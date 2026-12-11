# Goldfish Annotated Review Report

**Target:** `specs/005-learning-telemetry-export/spec.md` (`full file`, lines 1–769)
**Source findings:** `specs/005-learning-telemetry-export/review/zoom_out_report.md`
**Status:** resolved

**Resolution summary:** All 14 proposed fixes were accepted and applied. The formatter moved to `src/services/`; the `ui_locale`/`native_language` boundary is explicit; telemetry reuses `selectActiveErrors` and `ErrorLedgerEntry`; the Anki export reuses one download port; the connection probe uses the injected `createClient`; `totalInteractions` became `recordedCorrections`; duplicate telemetry labels were removed; the file-name sanitizer was replaced by `assertLanguageCode`; helper exports were trimmed; `SyncBadgeModel` owns `lastSyncedAt`; the probe's three channels and the Feature 002 `max_tokens` amendment are documented; and the checklist wording now matches the normative appendix.

## Prioritized Findings & AI Suggestions

### [Blocker 1] [`egm-zoom-out`] - Severity: High
*   **Affected Scope:** [Lines 160, 237, 272–275, 735, 769](spec.md#L160-L769) (FR-001, FR-066, formatter contract, assumptions, verification plan)
*   **Discrepancy Description:** The formatter is specified under `src/utils/formatters.ts`, but the constitution's Directory Boundaries enumerate `config/`, `locales/`, `services/`, `store/`, `types/`, `components/`, and `test/`. There is no `utils/` layer. The assumption claims the new directory does not change the boundary rules, which is false.
*   **Rationale:** Adding a top-level layer for one module is a boundary change, not a neutral implementation detail. `src/services/promptBuilder.ts` is the existing precedent for pure, DOM-free logic.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The reviewer's evidence is checkable in `.specify/memory/constitution.md` and `AGENTS.md`. The user asked for `src/utils/formatters.ts`, but the constitution prevails. Moving the module to `src/services/formatters.ts` preserves every purity rule, keeps the existing layer map, and stays inside the existing literal audit path. The user can overrule this at the resolution gate.
*   **Proposed Edit:**
    *   Location: FR-001, formatter contract heading and code path, assumption at line 735, FR-066, US5.5, SC-011, verification plan.
    *   Change: Replace every `src/utils/formatters.ts` and `src/utils/` reference with `src/services/formatters.ts` and `src/services/`. Add to Assumptions: "The formatter lives in `src/services/` because the constitution has no `utils/` layer; this keeps the pure-logic boundary unchanged." Remove the claim that `src/utils/` does not change the boundary rules. Change FR-066 and US5.5 to audit `src/services/` rather than `src/utils/`. Change SC-011's "utility modules" to "service modules". Update the verification plan test path to `src/test/formatters.test.ts` (test path unchanged).

### [Blocker 2] [`egm-zoom-out`] - Severity: High
*   **Affected Scope:** [Lines 117, 196, 701, 724](spec.md#L117-L724) (US5.4, FR-031, SC-002, assumption)
*   **Discrepancy Description:** FR-031 resolves Anki card labels from `memory.native_language` when it is `es` or `en`, but US5.4, SC-002, and FR-080 say all labels follow the active `ui_locale`. On the default memory (`native_language = es`), an English-interface learner receives Spanish export labels.
*   **Rationale:** The spec cannot satisfy both rules on the default path. The reviewer proposes making `ui_locale` the only authority.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The contradiction is real, but the user explicitly requires the Anki back explanation in `native_language`. Deleting the native branch would fail that requirement. The correct fix is to scope the locale-switch rules: interface chrome follows `ui_locale`; exported Anki study material follows `native_language`. This makes US5.4, SC-002, and FR-080 internally consistent while preserving the user's requirement. The fix must be explicit so a later reviewer does not read the rules as universal.
*   **Proposed Edit:**
    *   Location: US5.4, SC-002, FR-080, FR-031, Assumptions.
    *   Change: US5.4: "…all interface labels, hints, empty states, success messages, and errors change language…". Add "Exported Anki card labels are study content and follow `native_language`; they are not interface chrome." SC-002: "…all dates, numbers, telemetry labels, and connection-test labels re-render… interface export controls re-render; exported card labels follow the memory's native language." FR-080: "…only chrome copy, formatted dates, and formatted numbers change; target-language memory, learner content, and exported Anki card labels are not translated or reloaded by a `ui_locale` switch." FR-031: "The localized card labels are study content, not interface chrome." Keep the native-language resolution clause. Add an assumption stating the distinction.

### [Major 3] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 180, 259–261, 329–347](spec.md#L180-L347) (FR-018, Key Entities, telemetry contract)
*   **Discrepancy Description:** The telemetry restates the ledger ordering already implemented by `compareLedgerEntries` and introduces `TelemetryPattern`, a reduced projection of `ErrorLedgerEntry`. This invites a third comparator and a parallel type.
*   **Rationale:** `compareLedgerEntries` and `selectActiveErrors` already exist in `src/services/promptBuilder.ts`; the wiki already imports the comparator. Duplicating the ordering and shape lets the prompt, wiki, and telemetry drift.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Reuse is directly verifiable in the repository and removes a whole redundant contract type. The top-three list does not need a reduced shape; the full entry is small and the UI can ignore fields it does not render.
*   **Proposed Edit:**
    *   Location: FR-018, Key Entities, telemetry contract, verification plan.
    *   Change: FR-018: "`topPatterns` MUST be `selectActiveErrors(memory).slice(0, 3)` and MUST use the existing `compareLedgerEntries` order." Remove `TelemetryPattern`; change `topPatterns` to `readonly ErrorLedgerEntry[]`. Remove the separate ordering prose from the contract and cite `compareLedgerEntries`. Add a pin test asserting `topPatterns` equals `selectActiveErrors(memory).slice(0, 3)` for the same fixture. Keep the returned `status` field because the full entry carries it.

### [Major 4] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 206, 534–540, 550–566, 601, 732](spec.md#L206-L732) (FR-041, `SecondBrainWikiViewProps`, `AppShellProps`, assumption)
*   **Discrepancy Description:** The spec adds a second `downloadAnki` port while extending the existing `DownloadPort` with an optional MIME type. The existing `downloadBackup` port and `useBackup` export state machine already cover download, in-flight disable, success, failure, and zero-content guards.
*   **Rationale:** Two stubs and two defaults create a wiring path that can be partially configured. The spec's own assumption says no second download abstraction is introduced, but the props introduce one.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One port is sufficient. The Anki panel can use the same `DownloadPort` instance and the same feedback pattern. Extracting a shared export hook is an implementation choice, but the spec should forbid a second port and a duplicate state machine.
*   **Proposed Edit:**
    *   Location: FR-041, FR-042, FR-044, `SecondBrainWikiViewProps`, `AppShellProps`, `AnkiExportPanelProps`, assumption.
    *   Change: Remove `downloadAnki` from both prop interfaces. Keep a single `downloadBackup` (or rename it to `downloadFile` in a separate mechanical change); pass that single port to `AnkiExportPanel`. Add FR-044 sentence: "The Anki export MUST reuse the existing download port and export-feedback state pattern; it MUST NOT introduce a second port or a second default." Change `AnkiExportPanelProps.downloadFile` to `download: DownloadPort`. Update the AppShell paragraph accordingly.

### [Major 5] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 217–220, 561–563, 587–598](spec.md#L217-L598) (FR-049–FR-052, `SettingsFormProps`, `SettingsViewProps`, `AppShellProps`)
*   **Discrepancy Description:** `testLLMConnection` constructs its own client through `createLLMClient`, while `AppShell` already injects `createClient` for the Studio and Voice Bridge. The Settings view also gets a separate `testConnection` seam. The probe therefore does not test the studio's path when a factory is injected.
*   **Rationale:** US2 says the button validates "the exact configuration path used by the Written Studio." With an overridden factory it validates a different path, and tests must keep two seams in sync.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The existing factory seam is sufficient. Passing it into the probe makes the claim true and removes a duplicate injection point.
*   **Proposed Edit:**
    *   Location: FR-049, FR-051, FR-052, `LLMConnectionTestDeps` contract, `SettingsFormProps`, `SettingsViewProps`, `AppShellProps`, US2.
    *   Change: Add `createClient?: (config: LLMClientConfig) => LLMClient` to the probe deps. `testLLMConnection` uses `deps.createClient ?? createLLMClient`. Replace the `testConnection` prop in Settings with `createClient?: (config: LLMClientConfig) => LLMClient`. `AppShell` passes its existing `createClient` to `SettingsView`; remove the separate `testConnection` prop from `AppShellProps`. Update US2 wording to name the injected factory.

### [Major 6] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 81, 196, 723](spec.md#L81-L723) (US4, FR-031, assumption)
*   **Discrepancy Description:** The spec promises a native-language "explanation" on the Anki back, but `ErrorLedgerEntry` stores only `pattern` and `correction`. The proposed back is the correction plus `<category> · <status>`, which is metadata, not an explanation of why the form is wrong.
*   **Rationale:** The studio's `Correction.explanation` is never persisted. The current contract overpromises what the data can supply.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A true explanation requires a new persisted field, a migration, and prompt-compiler work. That is out of scope. The honest fix is to rename the promise to a "localized category/status note" and keep the corrected form as the meaningful answer. The note still adds context beyond the tags because the tier in `Tags` is coarser than the stored category and does not carry `active`/`resolved`.
*   **Proposed Edit:**
    *   Location: US4 body and acceptance scenario 4, FR-031, Assumptions.
    *   Change: Replace "explanation" with "localized category/status note" in US4 and FR-031. Add to Assumptions: "The card back does not contain a free-text native-language explanation because the schema does not persist one. `Back` is the corrected form plus a localized category/status note; a true explanation field is a separate schema feature and is out of scope." Keep `Back = correction + note` and `Tags = code + tier`.

### [Major 7] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 66, 176, 338, 717](spec.md#L66-L717) (US3.1, FR-014, `MemoryTelemetry.totalInteractions`, assumption)
*   **Discrepancy Description:** `totalInteractions` is the sum of `occurrences`, which counts corrected patterns, not practice turns. A learner with three turns can see `23` "interactions". The spec needs a hint to explain the gap.
*   **Rationale:** The name encodes a claim the data cannot support. A real practice-volume metric requires a persisted turn log, which is out of scope.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The user asked for a total activity metric. A rename to `recordedCorrections` keeps the metric but makes its definition visible in the name and label, removing the need for a disclaimer. The panel still shows a useful activity total without implying turn count.
*   **Proposed Edit:**
    *   Location: US3.1, FR-014, `MemoryTelemetry`, locale key tree, assumptions, verification plan.
    *   Change: Rename `totalInteractions` to `recordedCorrections`. FR-014: "`recordedCorrections` MUST equal the sum of `occurrences`…". Rename the locale key `wiki.telemetry.interactions` to `wiki.telemetry.recordedCorrections` and change its label to "Corrections recorded" / "Correcciones registradas". Remove `wiki.telemetry.interactionsHint`; the label is self-explanatory. Update US3.1 to "recorded corrections value is 23". Update the assumption to state that a true turn count requires a turn log and is out of scope.

### [Major 8] [`egm-zoom-out`] - Severity: Medium
*   **Affected Scope:** [Lines 621–640, 674–679](spec.md#L621-L679) (locale key tree)
*   **Discrepancy Description:** The telemetry namespace duplicates five existing labels: `wiki.telemetry.tier.*` duplicates `studio.tier.*`; `wiki.telemetry.active`/`resolved` duplicate `wiki.ledger.status.*`; `wiki.telemetry.mastered` duplicates `wiki.collocations.status.mastered`.
*   **Rationale:** Three copies of the same labels drift, and the parity test only compares `es`/`en`, so it cannot detect semantic divergence between copies.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The existing keys are already translated and shipped. Reusing them removes duplicate copy and keeps the contract smaller. The telemetry component can call the existing keys directly; no new shared namespace is needed for this release.
*   **Proposed Edit:**
    *   Location: Locale key contract, FR-022, FR-024, verification plan.
    *   Change: Delete `wiki.telemetry.tier.*`, `wiki.telemetry.active`, `wiki.telemetry.resolved`, and `wiki.telemetry.mastered` from the key tree. Add a note: "The telemetry labels reuse `studio.tier.{grammar,naturalness,domain_precision}`, `wiki.ledger.status.{active,resolved}`, and `wiki.collocations.status.mastered`." Update FR-022/FR-024 to name those keys. Update the locale tooling to assert the component uses existing keys rather than duplicated leaves.

### [Nit 9] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 204, 460, 728](spec.md#L204-L728) (FR-039, `ankiFileName` contract, assumption)
*   **Discrepancy Description:** `ankiFileName` introduces a third language-code normalization policy. The repository already has `LANGUAGE_CODE`, `isValidLanguageCode`, and `assertLanguageCode` used at every entry point, including `memoryFileName`.
*   **Rationale:** The sanitizer can produce names such as `compai_anki_language_both.csv` for codes the rest of the app rejects, creating a second policy for the same data.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The target language is already validated before memory load. Reusing the existing assertion keeps one policy and removes dead fallback behavior. A defensive throw is simpler than a sanitizer.
*   **Proposed Edit:**
    *   Location: FR-039, `ankiFileName` contract, edge cases, assumption 728, verification plan.
    *   Change: FR-039: "`ankiFileName` MUST accept a validated `target_language.code`; it MUST call the existing `assertLanguageCode` and throw the existing `TypeError` for an invalid code." Remove the sanitizer rule and the `language` fallback. Replace the unsafe-code edge case with "An invalid code is rejected before any file name is built; no download occurs." Update the assumption to cite `src/config/languagePresets.ts`.

### [Nit 10] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 282, 296–300, 352–356, 425–428](spec.md#L282-L428) (formatter and exporter contracts)
*   **Discrepancy Description:** `parseIsoTimestamp`, `escapeDelimitedField`, `ERROR_CATEGORY_TIER`, and `tierForCategory` are public API without independent consumers. `formatNumber` has no specified UI call site.
*   **Rationale:** Every export is a compatibility promise and a test surface. Helpers should stay private until a second caller exists.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The behavior can be covered through the public functions. `formatNumber` becomes genuinely used if the telemetry panel formats its numeric values through it, which also satisfies the user's number-formatting requirement.
*   **Proposed Edit:**
    *   Location: Formatter contract, telemetry contract, exporter contract, verification plan.
    *   Change: Do not export `parseIsoTimestamp`; keep it private. Do not export `escapeDelimitedField`; test escaping through `serializeAnkiCards`. Keep only `tierForCategory` public and keep `ERROR_CATEGORY_TIER` private. Use `formatNumber` in `TelemetrySummary` for every displayed numeric value. Update the contract code blocks and tests accordingly.

### [Nit 11] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 575, 601](spec.md#L575-L601) (`TopBarProps.lastSyncedAt`, AppShell composition)
*   **Discrepancy Description:** `useSyncBadge` already subscribes to `lastSyncedAt` and returns the sync presentation model. The spec adds a second store subscription in `AppShell` and a second prop path for the same field.
*   **Rationale:** The sync projection then lives in two places and can drift.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The existing `SyncBadgeModel` is the natural home. Adding one field there keeps a single projection and removes an unnecessary prop.
*   **Proposed Edit:**
    *   Location: `SyncBadgeModel` contract, `TopBarProps`, AppShell paragraph, FR-008/FR-009.
    *   Change: Add `lastSyncedAt: string | null` to `SyncBadgeModel`; `deriveSyncBadge` returns it. Remove `lastSyncedAt` from `TopBarProps`; `TopBar` reads `sync.lastSyncedAt`. Remove the extra `AppShell` store subscription and the sentence that says AppShell reads and passes it. Keep `timeZone` in `TopBar` where formatting happens.

### [Nit 12] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 219–220, 224, 502](spec.md#L219-L502) (FR-051/FR-052, FR-056, probe contract)
*   **Discrepancy Description:** `testLLMConnection` has three error channels but a one-channel signature: a resolved `LLMClientResult` for the five transport errors, a thrown `TypeError` for invalid configuration, and a possible rejection for unexpected errors. The Settings handler must branch three ways.
*   **Rationale:** The contract should state the three channels instead of leaving the implementer to infer them from tests.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The existing client boundary already has this shape. Documenting it is enough; changing the return type would add a new union for little benefit and would diverge from `createLLMClient`.
*   **Proposed Edit:**
    *   Location: FR-051, FR-052, `testLLMConnection` contract notes, error-to-presentation mapping.
    *   Change: Add: "`testLLMConnection` has three channels: (1) `{ ok: false, error }` for the five `LLMError` codes; (2) a thrown `TypeError` for invalid configuration, which the Settings UI prevents by validating first; (3) an unexpected rejection, which the UI maps to `settings.connection.error`." Update FR-056 to name the generic fallback.

### [Nit 13] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 215–217](spec.md#L215-L217) (FR-047–FR-048)
*   **Discrepancy Description:** Feature 002 explicitly lists `max_tokens` among the out-of-scope request features. Feature 005 adds `LLMRequest.maxTokens` without an amendment note.
*   **Rationale:** Feature 004 set the precedent of acknowledging such amendments in one sentence so later reviewers do not have to decide which spec wins.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The change is intentional and narrow. A recorded amendment is cheaper than a cross-spec ambiguity.
*   **Proposed Edit:**
    *   Location: Assumptions and the model-client contract.
    *   Change: Add: "Feature 005 amends Feature 002's explicit exclusion of `max_tokens` by adding the optional `LLMRequest.maxTokens` field used only for the connection probe. All other request-shape guarantees in Feature 002 remain unchanged."

### [Nit 14] [`egm-zoom-out`] - Severity: Low
*   **Affected Scope:** [Lines 9, 19, 30](checklists/requirements.md#L9-L30) (checklist content-quality items)
*   **Discrepancy Description:** The checklist marks "No implementation details (languages, frameworks, APIs)" and "Success criteria are technology-agnostic" as passing while the body contains TypeScript interfaces, file paths, `Intl`, RFC 4180, and MIME types. The notes explain the appendix is intentional, but the checked boxes contradict the document.
*   **Rationale:** The checklist misleads the next reviewer and repeats 004's checklist defect.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The user explicitly requested exact contracts. The checklist should reflect the agreed exception rather than claim a property the document does not have.
*   **Proposed Edit:**
    *   Location: Checklist Content Quality and Requirement Completeness items, Notes.
    *   Change: Replace "No implementation details (languages, frameworks, APIs)" with "No implementation details in user-facing sections; the requested normative contract appendix is explicitly scoped." Replace "Success criteria are technology-agnostic (no implementation details)" with "Success criteria are technology-agnostic except for the explicitly requested five-token probe and file-format behaviours." Replace "No implementation details leak into specification" with "Implementation details are confined to the normative appendix." Update the note to state that the appendix is an explicit user request and that specs 001–004 carry the same pattern.

## Summary

| Severity | Count | Proposed fixes | Contests | Escalations | Declines |
|---|---:|---:|---:|---:|---:|
| High | 2 | 2 | 0 | 0 | 0 |
| Medium | 6 | 6 | 0 | 0 | 0 |
| Low | 6 | 6 | 0 | 0 | 0 |
| **Total** | **14** | **14** | **0** | **0** | **0** |

No finding requires an escalation or a contest. The two blockers are resolved by moving the formatter into the existing `src/services/` layer and by making the `ui_locale`/`native_language` boundary explicit rather than contradictory.
