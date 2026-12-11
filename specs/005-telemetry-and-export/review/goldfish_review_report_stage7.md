# Goldfish Annotated Review Report

**Target:** `specs/005-learning-telemetry-export/spec.md` (`full file`, current 858 lines; reviewed at 752 before resolution)
**Source findings:** `specs/005-learning-telemetry-export/review/critic_report.md`
**Status:** resolved

**Resolution summary:** All 27 proposed fixes were accepted and applied. Added Alternatives and Risks sections; nested the technical contracts under Requirements and restored the corpus section order; moved the P1 parity story before the P2 export story; aligned Key Entities with contract identifiers; added `activeErrors`/`resolvedErrors`, plural forms, a key-consumer table, and `formattedCount` interpolation; pinned date/time styles; restricted UTC to date-only values; added the pure `share` field; documented the component type sources; converted prohibitions to `MUST NOT`; corrected the US1 rationale and narrow-viewport case; moved error cards to the tier taxonomy; added the `probe()` tolerance path, `settings.connection.rejected`, and the `max_tokens` amendment/risk notes; and applied the accepted nits. Major 1 (missing plan/tasks) remains escalated because this command is `/speckit.specify`. Nit 3 remains declined.

## Prioritized Findings & AI Suggestions

### [Blocker 1] [`egm-structural`] - Severity: High
*   **Affected Scope:** [Full document](spec.md) (no `Alternatives Considered` section)
*   **Discrepancy Description:** The feature-spec standard requires an explicit evaluation of alternatives. The document commits to `Intl`, a derived tier projection, native-language card labels, `max_tokens`, and an in-client probe without recording the rejected designs.
*   **Rationale:** Adding the analysis does not change behavior and closes a Gate 1 defect already flagged for Features 002 and 004.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The decisions are defensible, but the reasoning is invisible. A short alternatives section makes the trade-offs reviewable and gives future maintainers a reason not to re-litigate them.
*   **Proposed Edit:** Add `## Alternatives Considered` before `## Assumptions`. Cover: `Intl` vs a date library; derived tier vs a persisted tier field; native-language labels vs `ui_locale`-only labels; `max_tokens` vs `max_completion_tokens`; a probe inside `llmClient.ts` vs a separate hook; one spec vs split specs. One short paragraph each with the rejection reason.

### [Blocker 2] [`egm-design`] - Severity: High
*   **Affected Scope:** [Assumptions and end matter](spec.md#L695-L752) (no `Risks & Mitigations` section)
*   **Discrepancy Description:** Edge Cases list behaviors, not risks. The document has no failure-mode, security, or scalability analysis and no mitigations for the probe false-negative, UTC day shift, or host-ICU variance.
*   **Rationale:** The two decisions that can harm a learner — a green probe on a broken endpoint and a wrong calendar day — have no owner or mitigation.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A risk table is cheap and makes the residual limitations explicit instead of burying them in assumptions.
*   **Proposed Edit:** Add `## Risks & Mitigations` with columns Risk, Trigger, Impact, Mitigation, Verification. Include: probe false negatives on reasoning models or truncated output; date-only UTC day shift; `Intl` ICU variance; settings-store vs i18next locale drift; export leaking settings/secrets; category-vs-tier tag mismatch; placeholder `…` keys; `MAX_ACTIVE_ERRORS` coupling.

### [Blocker 3] [`egm-design`] - Severity: High
*   **Affected Scope:** [FR-021/FR-024](spec.md#L183-L190), [`TelemetrySummaryProps`/`AnkiExportPanelProps`](spec.md#L498-L518)
*   **Discrepancy Description:** `formatNumber` and `formatDate` require a `UILocale`, but both new components receive only `memory` (and `download`). They cannot format numbers or re-render on a locale switch from the authoritative `settingsStore.uiLocale`.
*   **Rationale:** Reading `useTranslation().i18n.language` would create a second locale authority and a `string`-to-`UILocale` narrowing gap.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** `LedgerTable` and `TopBar` already receive the locale explicitly. The same pattern keeps one authority and satisfies SC-002.
*   **Proposed Edit:** Add `readonly uiLocale: UILocale` to `TelemetrySummaryProps` and `AnkiExportPanelProps`. State that `SecondBrainWikiView` reads `settingsStore.uiLocale` and forwards it. Add to FR-002/FR-067: formatting MUST use the settings-store locale, never `i18n.language`.

### [Blocker 4] [`egm-design`] - Severity: High
*   **Affected Scope:** [FR-031/FR-032](spec.md#L196-L197), [`AnkiLabels` contract](spec.md#L366-L403), [`AnkiExportPanelProps`](spec.md#L511-L518)
*   **Discrepancy Description:** `AnkiLabels` is required by the exporter but nothing produces it. `AnkiExportPanel` has no labels, locale, or translator prop; the native dictionary may differ from the active `useTranslation` language.
*   **Rationale:** The label branch is unimplementable inside the declared contracts, and the fallback rule adds a second authority with no testable seam.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A pure resolver plus an explicit prop gives the component one source and keeps the exporter language-agnostic.
*   **Proposed Edit:** Add `readonly labels: AnkiLabels` and `readonly uiLocale: UILocale` to `AnkiExportPanelProps`. Add a pure `resolveAnkiLabels(nativeLanguageCode, uiLocale, dictionaries)` contract in `src/services/ankiExporter.ts`; `SecondBrainWikiView` builds the `es`/`en` label sets from the loaded resources and passes the resolved `AnkiLabels`. Name the resolver in FR-031/FR-032 and the verification plan.

### [Blocker 5] [`egm-design`] - Severity: High
*   **Affected Scope:** [US2](spec.md#L33-L54), [FR-047–FR-051](spec.md#L215-L219), [model client contract](spec.md#L482-L489)
*   **Discrepancy Description:** The probe adds `max_tokens`, which the Studio never sends, and reuses `complete`'s strict `content` parser. A valid endpoint that truncates at five tokens with `content: null`, an array of content parts, or `finish_reason: "length"` is reported as `INVALID_LLM_JSON`.
*   **Rationale:** A pre-flight check that fails on healthy endpoints is worse than no check, and the "exact Studio path" claim is false.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The user explicitly requires a five-token ping, so removing `max_tokens` is not an option. A dedicated tolerant probe on the same client/config path fixes the false-negative parser without changing the Studio. The remaining reasoning-model `max_tokens` limitation goes in Risks.
*   **Proposed Edit:** Add `probe(): Promise<LLMConnectionProbe>` to `LLMClient`. `testLLMConnection` calls `client.probe()`. Define success as HTTP 2xx with valid JSON containing a `choices` array; `finish_reason: "length"`, `content: null`, empty string, and content parts are success. Map a 400 probe rejection to a new `settings.connection.rejected` key with a translated explanation. Change US2's "exact request path" to "same client factory and configuration path"; document the `max_tokens` reasoning-model risk.

### [Major 1] [`egm-structural`] - Severity: Medium
*   **Affected Scope:** [Contracts and verification plan](spec.md#L268-L590), feature directory
*   **Discrepancy Description:** The feature has no `plan.md` or `tasks.md`; contracts and a per-test-file plan live inside `spec.md`.
*   **Rationale:** AGENTS.md Gate 1 requires spec, plan, and tasks before coding.
*   **AI Suggestion:** ESCALATE
*   **Justification:** This invocation is `/speckit.specify`, whose contract creates only `spec.md`; `plan.md` and `tasks.md` are the next commands (`/speckit.plan`, `/speckit.tasks`). The exact TypeScript contracts were explicitly requested in the spec. The reviewer could not read the command scope from the repository. The user must decide whether to create the planning artifacts now or continue the prescribed command sequence.
*   **Proposed Edit:** No edit. Record that the planning artifacts are the next phase. If the user wants them now, create `plan.md` and `tasks.md` in a separate step.

### [Major 2] [`egm-structural`] - Severity: Medium
*   **Affected Scope:** [Section hierarchy](spec.md#L256-L268), [Out of Scope](spec.md#L727)
*   **Discrepancy Description:** The contracts are an H2 sibling between Requirements and Success Criteria; Key Entities precedes them; Out of Scope sits after Assumptions.
*   **Rationale:** The sibling specs navigate by position; the current order separates requirements from their contracts and hides scope at the end.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Nesting the contracts under Requirements and restoring the corpus order improves navigation without changing content.
*   **Proposed Edit:** Change `## Normative Technical Contracts` to `### Normative Technical Contracts` and move it inside `## Requirements` before Key Entities. Move `### Key Entities` after the contracts. Move `## Out of Scope` before `## Success Criteria`. Keep `## Verification Plan` only if it is added to the shared template; otherwise fold its test list into `tasks.md` in the planning phase.

### [Major 3] [`egm-structural`] - Severity: Medium
*   **Affected Scope:** [US4 and US5](spec.md#L79-L121)
*   **Discrepancy Description:** The priority sequence is P1, P1, P1, P2, P1. US5 is P1 and depends on the export labels it validates.
*   **Rationale:** The template orders stories by priority; an implementer reading top-down schedules the P2 export before the P1 parity work it needs.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Reordering the two stories makes the document order match the stated priority without changing scope.
*   **Proposed Edit:** Move US5 (parity) before US4 (Anki export) and renumber them. Update cross-references to US4/US5.

### [Major 4] [`egm-structural`] - Severity: Medium
*   **Affected Scope:** [Key Entities](spec.md#L256-L266)
*   **Discrepancy Description:** `TelemetrySnapshot`, `TierCount`, `ExportScope`, `ConnectionProbe`, `FormattedValue`, and `TopPattern` do not match the contract identifiers or do not exist.
*   **Rationale:** The glossary is what implementers type against; five of nine entries mislead.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Renaming to the real identifiers removes ambiguity and keeps one vocabulary.
*   **Proposed Edit:** Rename to `MemoryTelemetry`, `TelemetryTierCount`, `AnkiExportScope`, `LLMConnectionProbe`; replace `TopPattern` with “one of the first three `ErrorLedgerEntry` values”; delete `FormattedValue` or define it as `string | null`.

### [Major 5] [`egm-structural`] - Severity: Medium
*   **Affected Scope:** [Locale key contract](spec.md#L590-L661), FR-022, FR-062, FR-064
*   **Discrepancy Description:** The tree cannot label the separate active/mastered counts; `wiki.ledger.lastSeen` is missing from the interpolation list; count keys lack plural forms; several leaves have no named consumer.
*   **Rationale:** An implementation can satisfy the tree and still have unlabeled values, a broken ledger template, and ungrammatical counts.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The key contract is the i18n acceptance surface; it must express every required label and placeholder.
*   **Proposed Edit:** Add `wiki.telemetry.activeErrors` and `wiki.telemetry.resolvedErrors`; add `wiki.ledger.lastSeen` to the `{{date}}` interpolation list; require `_one`/`_other` for `patternOccurrences`, `export.success`, and `export.cardCount` in both dictionaries; add a compact consumer table mapping each remaining leaf to the FR that renders it.

### [Major 6] [`egm-design`] - Severity: Medium
*   **Affected Scope:** [FR-024](spec.md#L186), [FR-065](spec.md#L236), [interpolation list](spec.md#L657-L659)
*   **Discrepancy Description:** “Every number through `formatNumber`” contradicts the required `{{count}}` interpolation, which inserts the raw number and loses grouping separators.
*   **Rationale:** The two rules are jointly unsatisfiable as written.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Pre-formatting the interpolation value satisfies both rules and keeps the sentence localizable.
*   **Proposed Edit:** FR-024/FR-065: require `t('key', { count: formatNumber(n, uiLocale) })` for count-bearing sentences. Add a test with `1234` asserting `1.234`/`1,234` inside the sentence.

### [Major 7] [`egm-design`] - Severity: Medium
*   **Affected Scope:** [FR-004](spec.md#L163), [edge cases](spec.md#L133-L134), [assumption](spec.md#L700)
*   **Discrepancy Description:** `formatDate` forces UTC for full timestamps, so an offset timestamp near midnight displays a different day than `formatDateTime`.
*   **Rationale:** UTC is justified only for date-only values; overriding an offset timestamp is a second, silent timezone policy.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** The stable-day rule belongs to date-only values; full timestamps should respect their offset or the client zone.
*   **Proposed Edit:** FR-004: `formatDate` uses UTC only for `YYYY-MM-DD`; full timestamps use the supplied zone or the client zone. Add offset-near-midnight tests in both directions.

### [Major 8] [`egm-design`] - Severity: Medium
*   **Affected Scope:** [FR-002](spec.md#L161), [formatter contract](spec.md#L274-L307)
*   **Discrepancy Description:** The style is never pinned; `dateStyle: 'medium'`, `timeStyle: 'short'`, and `hour12` are unspecified, so short/medium/long all pass.
*   **Rationale:** SC-001's “conventional presentation” has no definition.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Pinning the style makes the example strings derivable and the tests meaningful.
*   **Proposed Edit:** Add `dateStyle: 'medium'`, `timeStyle: 'short'`, and “no forced `hour12`” to FR-002 and the formatter contract. Keep the examples as the expected output.

### [Major 9] [`egm-design`] - Severity: Medium
*   **Affected Scope:** [FR-024/FR-025](spec.md#L186-L187), [`TelemetryTierCount`](spec.md#L320-L340)
*   **Discrepancy Description:** The panel must draw proportion bars, but the pure snapshot exposes only counts. The component would compute `active / total * 100` in JSX, including `NaN` at zero.
*   **Rationale:** The safety requirement has no implementation site, and the arithmetic is outside the unit-tested pure module.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A computed `share` field keeps the arithmetic pure and testable.
*   **Proposed Edit:** Add `readonly share: number` to `TelemetryTierCount`, defined as `0` when `total === 0`. Mandate its use in FR-024. Add the zero-total case to `src/test/telemetry.test.ts`.

### [Major 10] [`egm-structural`] - Severity: Medium
*   **Affected Scope:** [Component contracts](spec.md#L493-L586)
*   **Discrepancy Description:** The component blocks omit imports for project types and `SecondBrainWikiView` has no function signature.
*   **Rationale:** The normative section cannot be pasted and typechecked.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A short “pre-existing types” table plus one function signature is enough; adding every import would bloat the spec.
*   **Proposed Edit:** Add a table mapping `MemoryStore`/`SettingsStore` to `src/store/`, `SelectOption` to `src/components/ui/Select`, `SyncStatus`/`DriveNoticeKey` to `src/store/useMemoryStore`, `DriveErrorI18nKey`/`DriveResult`/`DriveTokenInfo` to `src/types/drive`, `LocaleKey` to `src/types/i18n`, `ErrorLedgerEntry`/`UILocale` to `src/types/memory`, `DownloadPort` to `src/types/ui`, and the LLM types to `src/types/llm`. Add `export function SecondBrainWikiView(props): ReactElement`.

### [Major 11] [`egm-style`] - Severity: Medium
*   **Affected Scope:** [FR-010](spec.md#L169), [FR-062](spec.md#L233), [FR-072](spec.md#L246), [FR-079](spec.md#L253), [contracts intro](spec.md#L268-L270)
*   **Discrepancy Description:** The document uses RFC 2119 `MUST` but switches to “may” for absolute prohibitions; “normative” is used without a definition.
*   **Rationale:** Conformance tests cannot be written against “may not”.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Consistent keywords make the requirements mechanically checkable.
*   **Proposed Edit:** Replace every prohibition “may/may not” with `MUST NOT`; add one sentence: “Normative means a violation fails the verification gate.” Reserve “may” for genuine options.

### [Major 12] [`egm-design`] - Severity: Medium
*   **Affected Scope:** [US1 rationale](spec.md#L15-L17), [FR-008/FR-009](spec.md#L167-L168), [FR-077](spec.md#L251)
*   **Discrepancy Description:** The wiki defect is real, but the top bar currently has no timestamp. FR-008 adds a new element rather than localizing an existing string.
*   **Rationale:** Reviewers approve a “localization fix” and get new chrome whose narrow-viewport behavior is unspecified.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** An honest rationale and a responsive requirement close the gap.
*   **Proposed Edit:** Restate US1's rationale: “the ledger echoes ISO strings; the top bar will gain a localized last-sync value.” Add the new top-bar element to FR-077 and the edge cases.

### [Major 13] [`egm-design`] - Severity: Medium
*   **Affected Scope:** [FR-031](spec.md#L196), [card construction](spec.md#L430), [tier mapping](spec.md#L349-L361)
*   **Discrepancy Description:** `Back` uses the stored category label while `Tags` uses the derived tier; an `orthography` card says “Orthography” and carries `grammar`. The status note is a constant “Active” because every exported error is active.
*   **Rationale:** The two halves make contradictory taxonomy claims, and the status note carries no information.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One taxonomy on the card and tag removes the contradiction; occurrences add varying information.
*   **Proposed Edit:** Error card `Back = correction + tier label + occurrences`; `Tags = code + tier`. Remove the stored category and constant status from the card. Change `AnkiLabels` to `tier: Record<CorrectionTier, string>` plus `collocationStatus`. Keep the collocation card unchanged except for the shared label seam.

### [Nit 1] [`egm-style`] - Severity: Low
*   **Affected Scope:** [US2](spec.md#L35), [SC-008](spec.md#L687)
*   **Discrepancy Description:** “Five-token ping” reads as a five-token request; `max_tokens: 5` caps the completion.
*   **Rationale:** The shorthand invites a wrong token-counting test.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Precise wording prevents a misleading acceptance test.
*   **Proposed Edit:** Say “a probe capped at five completion tokens (`max_tokens: 5`)”.

### [Nit 2] [`egm-structural`] - Severity: Low
*   **Affected Scope:** [FR-021](spec.md#L183), [FR-017](spec.md#L179), [FR-062](spec.md#L233)
*   **Discrepancy Description:** Quoted section names differ in case or suffix from the real headings.
*   **Rationale:** A reader searching for the exact string finds nothing.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Exact heading references are cheap and reduce navigation errors.
*   **Proposed Edit:** Quote headings exactly and add anchor links.

### [Nit 3] [`egm-style`] - Severity: Low
*   **Affected Scope:** Requirements, contracts, success criteria, assumptions
*   **Discrepancy Description:** Several rules are stated in multiple layers; FR-078 and SC-014 are near-duplicates.
*   **Rationale:** Duplication can drift.
*   **AI Suggestion:** DECLINE
*   **Justification:** The repetition is intentional: requirements define behavior, contracts define signatures, edge cases define failure modes, and success criteria define measurable outcomes. Deduplicating the whole document would remove useful cross-checking and is not worth the churn for a Nit.
*   **Proposed Edit:** None.

### [Nit 4] [`egm-design`] - Severity: Low
*   **Affected Scope:** [FR-018](spec.md#L180), [verification plan](spec.md#L741)
*   **Discrepancy Description:** `topPatterns` is pinned to `selectActiveErrors(...).slice(0, 3)`, but `selectActiveErrors` truncates to the prompt-budget constant `MAX_ACTIVE_ERRORS = 5`.
*   **Rationale:** If the prompt budget drops below 3, telemetry silently under-reports and the pin still passes.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** An explicit lower-bound assertion protects the top-three guarantee.
*   **Proposed Edit:** Add a test asserting `MAX_ACTIVE_ERRORS >= 3`, or add an uncapped selector and slice in `telemetry.ts`.

### [Nit 5] [`egm-design`] - Severity: Low
*   **Affected Scope:** [FR-048](spec.md#L216), [FR-052](spec.md#L220)
*   **Discrepancy Description:** Config failures use `invalid_llm_config`; the new request failure uses `invalid_llm_request`.
*   **Rationale:** Callers cannot pattern-match one convention, and “same boundary” is literally false.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Either convention works if it is documented; the current text implies one.
*   **Proposed Edit:** Adopt `invalid_llm_config: maxTokens is not valid` for symmetry, or document `invalid_llm_request` as a distinct request-error catalog and add it to the contract.

### [Nit 6] [`egm-style`] - Severity: Low
*   **Affected Scope:** [FR-051/FR-052](spec.md#L219-L220), [probe notes](spec.md#L486)
*   **Discrepancy Description:** “Thrown” and “rejected” describe the same async channel.
*   **Rationale:** Test authors must choose `toThrow` or `rejects`.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One verb removes the ambiguity.
*   **Proposed Edit:** Use “rejects with `TypeError`” consistently.

### [Nit 7] [`egm-design`] - Severity: Low
*   **Affected Scope:** [FR-003](spec.md#L162), [formatter signatures](spec.md#L282-L298)
*   **Discrepancy Description:** FR-003 requires rejecting non-string values, but the signatures accept only `string | null | undefined`.
*   **Rationale:** The requirement is untestable through the public API.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Either widen the input or drop the impossible case.
*   **Proposed Edit:** Drop “non-string” from FR-003, or type the parameter `unknown` and narrow inside.

### [Nit 8] [`egm-style`] - Severity: Low
*   **Affected Scope:** [assumption on language codes](spec.md#L709)
*   **Discrepancy Description:** The text says Feature 004 validates the persisted code; it validates only custom input. `assertLanguageCode` and Feature 003's `memoryFileName` are the real precedent.
*   **Rationale:** The defence-in-depth argument rests on the wrong guard.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Correct provenance prevents a future reader from removing the local check.
*   **Proposed Edit:** Cite `assertLanguageCode` in `src/config/languagePresets.ts` and Feature 003's `memoryFileName`; state that the exporter repeats the check as defense in depth.

### [Nit 9] [`egm-structural`] - Severity: Low
*   **Affected Scope:** [locale key tree](spec.md#L592-L650), [FR-062](spec.md#L233), [SC-010](spec.md#L689-L690)
*   **Discrepancy Description:** Every leaf is `…`; an implementation can ship the placeholder and pass parity and literal audits.
*   **Rationale:** The “no empty leaf” rule does not reject `…`.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** A placeholder audit makes the key contract enforceable.
*   **Proposed Edit:** Add a test that rejects `…` or the literal placeholder character in both dictionaries; state the minimum semantic content for each leaf in the contract.

### [Nit 10] [`egm-style`] - Severity: Low
*   **Affected Scope:** [US4.7](spec.md#L95), [FR-036](spec.md#L201), [SC-006](spec.md#L685)
*   **Discrepancy Description:** “Compliant TSV reader” has no standard; RFC 4180 governs CSV only.
*   **Rationale:** An unfalsifiable conformance claim cannot be tested.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** Naming the oracle makes the test concrete.
*   **Proposed Edit:** Define the oracle as Anki's importer (or the Rust `csv` crate with `delimiter = '\t'` and default quoting) in the assumption and verification plan.

### [Nit 11] [`egm-style`] - Severity: Low
*   **Affected Scope:** [Download port](spec.md#L452)
*   **Discrepancy Description:** `downloadTextFile` is cited without its path or role.
*   **Rationale:** A fresh reader cannot tell whether it is the default port implementation or a separate service.
*   **AI Suggestion:** PROPOSE FIX
*   **Justification:** One sentence resolves the provenance gap.
*   **Proposed Edit:** Add “`downloadTextFile` is the default `DownloadPort` implementation at `src/services/downloadTextFile.ts`.”

## Summary

| Severity | Count | Proposed fixes | Contests | Escalations | Declines |
|---|---:|---:|---:|---:|---:|
| High | 5 | 5 | 0 | 0 | 0 |
| Medium | 13 | 12 | 0 | 1 | 0 |
| Low | 11 | 10 | 0 | 0 | 1 |
| **Total** | **29** | **27** | **0** | **1** | **1** |

The one escalation is Major 1: the missing `plan.md`/`tasks.md` is a command-scope fact (`/speckit.specify` creates only `spec.md`), not something the reviewer could verify from the repository. The one decline is Nit 3: the layered repetition is intentional cross-checking, not accidental duplication.
