# Stage 5 — Initial Zoom Out Review

**Target**: `specs/005-learning-telemetry-export/spec.md`
**Range**: Full file, lines 1–769
**Standard**: Zoom-Out Standard
**Reviewer**: `egm-zoom-out`
**Status**: completed
**Date**: 2026-12-11

> Reviewer note: external reads of the persona and standard under `/home/jumidi/.cache/...` were denied (`permission.rejected: external_directory`). The audit applied the repository copy of the same standard at `specs/001-second-brain/review/standards/zoom-out-standard.md` and inspected the source and spec files cited below.

**Context sufficiency**: Pass. The objective — localized date/number formatting, a Second Brain telemetry panel, Anki/CSV export, an LLM connection test, and i18n parity — and its motivation are stated clearly.

## Findings

### Blocker 1 — The formatter's home, `src/utils/`, violates the constitution's Directory Boundaries
**Scope:** Lines 160 (FR-001), 237 (FR-066), 735 (assumption); `.specify/memory/constitution.md:124,205–219`; `AGENTS.md` §D
**Rationale:** The constitution enumerates the permitted top-level directories: `config/`, `locales/`, `services/`, `store/`, `types/`, `components/`, `test/`. There is no `utils/`; pure, DOM-free logic is assigned to `src/services/` ("Pure and external adapters"), and Principle IV names `src/services/promptBuilder.ts` as the precedent for pure logic. `src/utils/` does not exist in the repository. The assumption at line 735 claims the formatter "does not change the constitution's service/UI boundary rules" — that is false: creating a new top-level layer for one file *is* a boundary change, and it requires a constitution amendment before Gate 1 can pass.
**Recommendation:** Specify `src/services/formatters.ts`. It satisfies every purity rule in FR-001, keeps the existing layer map intact, and the literal audit already covers `src/services/` (`noLiteralAudit.test.ts:11`), so FR-066 loses nothing. Do not add an `src/utils/` layer for one module.

### Blocker 2 — Export card labels use a second locale authority, contradicting US5, SC-002, and FR-080
**Scope:** Lines 196 (FR-031), 724 (assumption); lines 117 (US5.4), 701 (SC-002), 254 (FR-080); `src/config/defaultMemory.ts:11–15`
**Rationale:** FR-031 resolves the Anki card's category/status labels from `memory.native_language` when its primary subtag is `es` or `en`, and only otherwise from `ui_locale`. The default memory's native language is `es` (`DEFAULT_NATIVE_LANGUAGE`). Therefore a learner whose interface is English but whose memory has the default native language would still see Spanish card labels — while US5.4 says "all labels … change language without a reload", SC-002 says "all … export labels … re-render in the new language", and FR-080 says only chrome copy changes with `ui_locale`. The spec cannot satisfy both rules on the default path. The same rule also forces the component to resolve translations from a dictionary other than the active one, a pattern used nowhere else in the codebase.
**Recommendation:** Make `ui_locale` the only authority for every label this feature renders, including `AnkiLabels`. If native-language card text is ever wanted, it belongs to a future feature that persists an explanation field, not to a label-selection branch in the exporter. Delete lines 196's native-language clause and the corresponding assumption.

### Major 3 — Telemetry re-derives the ledger ordering already exported as `compareLedgerEntries`
**Scope:** Lines 180 (FR-018), 259–261 (Key Entities), 329–360 (contracts), 376; `src/services/promptBuilder.ts:23–38`; `src/components/views/SecondBrainWikiView.tsx:3,33`
**Rationale:** `compareLedgerEntries` is already exported and implements exactly `occurrences` descending → `last_seen` descending → `id` ascending; the wiki already imports it, and `selectActiveErrors` demonstrates the filter/sort/slice pattern. The spec restates the comparator as prose and introduces `TelemetryPattern` (an `ErrorLedgerEntry` minus `correction` and `last_seen`), so an implementer will write a third comparator and a parallel projection type. The studio prompt, the wiki table, and the telemetry panel can then drift in ordering or field shape with no test binding them.
**Recommendation:** Import `compareLedgerEntries` in the telemetry module and type `topPatterns` as `readonly ErrorLedgerEntry[]` (or `Pick<ErrorLedgerEntry, …>` only if a real field reduction appears). Drop `TelemetryPattern`. Add one pin test asserting telemetry order equals `selectActiveErrors(memory).slice(0, 3)` for the same fixture.

### Major 4 — A second download port and a second export pipeline duplicate what already ships
**Scope:** Lines 206 (FR-041), 534–540 (`SecondBrainWikiViewProps`), 550–566 (`AppShellProps`), 601; assumption 732; `src/types/ui.ts:7–9`; `src/services/downloadTextFile.ts:1–2`; `src/components/hooks/useBackup.ts:104–114`; `src/components/wiki/BackupPanel.tsx:26–54`
**Rationale:** There is one browser download capability (`downloadTextFile`) and one port type. Extending `DownloadPort` with an optional MIME type already covers Anki; adding a separate `downloadAnki` port creates two stubs, two defaults, and two wiring paths, and lets a caller set one while forgetting the other (`downloadBackup` is required on the wiki view, `downloadAnki` optional). The spec's own assumption 732 says "no second download abstraction is introduced", yet the props introduce a second port instance. Separately, `AnkiExportPanel` will re-implement the export state machine that `useBackup` + `BackupPanel` already implement: in-flight disable, success announcement, failure announcement, zero-content guard.
**Recommendation:** Keep a single download port (renaming `downloadBackup` to `downloadFile` is optional) and pass the MIME type. Fold the Anki controls into the existing export section or extract one small `useDownload`/`useTextExport` hook reused by both exports. Delete `downloadAnki` from both prop interfaces.

### Major 5 — The connection-test seam bypasses the existing `createClient` factory, so it does not test the studio's path
**Scope:** Lines 217–220 (FR-049–FR-052), 561–563 and 587–598 (props); `src/services/llmClient.ts:141,209–218`; `src/components/layout/AppShell.tsx:25–33,44–52`; line 37 (US2)
**Rationale:** `AppShell` already injects `createClient` for the Studio and Voice Bridge. `testLLMConnection` constructs its own client through `createLLMClient`, ignoring the injected factory, and the Settings view gets a new, independent `testConnection` seam. US2 says the button "validates the exact configuration path used by the Written Studio"; with an overridden factory it validates a different path. In tests, stubbing `createClient` has no effect on the probe, so two seams must be kept in sync.
**Recommendation:** Make the probe consume the injected factory (for example `testLLMConnection(config, { createClient })`, or a small `useConnectionTest` hook that calls the injected `createClient(config).complete(...)`), and keep one seam. If the probe is intentionally independent, say so in US2 and remove the "exact path" claim.

### Major 6 — Anki cards cannot deliver the promised "explanation"; the back is metadata repeated in the tags
**Scope:** Line 81 (US4), 196 (FR-031), 723 (assumption); `src/types/memory.ts:52–60`; `src/types/llm.ts:82–87`
**Rationale:** `ErrorLedgerEntry` stores only `pattern` and `correction`; the studio's `Correction.explanation` is never persisted. The specified back — correction plus `<category> · <status>` — is a category tag, not an explanation, and both values already appear in `Tags`. A learner practising in Anki therefore gets "what was wrong" and "which bucket it is", never "why". The spec's own assumption admits the schema has no explanation field, so the user story overpromises.
**Recommendation:** For this release, make `Back = correction` (the meaningful contrast) and keep tier/status in `Tags`, then remove "localized explanation" from US4 and FR-031. Persisting `explanation` in the ledger is a separate schema feature with its own migration and prompt-compiler work; do not approximate it with labels.

### Major 7 — `totalInteractions` is an invented proxy metric that needs a disclaimer to be honest
**Scope:** Lines 66 (US3.1), 176 (FR-014), 338 (`MemoryTelemetry.totalInteractions`), 717 (assumption)
**Rationale:** The sum of `occurrences` counts how often distinct patterns were corrected, not how much the learner practised. It is dominated by repeated errors: a learner who wrote three turns can see `23` "recorded interactions". The spec acknowledges the gap and adds an explanatory hint, which is a band-aid for a metric name that encodes a false claim. The panel already answers "how am I doing?" with active/mastered counts, tier rows, top patterns, and collocation totals; this value adds a caveat, not information.
**Recommendation:** Drop `totalInteractions` from the snapshot and the panel, or rename it to `recordedCorrections` and label it "corrections recorded" so the definition is visible, not hidden in a hint. A real practice-volume metric requires a turn log, which is out of scope.

### Major 8 — The telemetry namespace duplicates five existing labels
**Scope:** Lines 621–640 (locale tree), 674–679; `src/locales/en.json:92–96,158–161,170–173`
**Rationale:** `wiki.telemetry.tier.{grammar,naturalness,domain_precision}` duplicates `studio.tier.*`; `wiki.telemetry.active`/`resolved` duplicate `wiki.ledger.status.*`; `wiki.telemetry.mastered` duplicates `wiki.collocations.status.mastered`. Three copies of the same six labels across namespaces will drift, and the parity test only compares `es`/`en` key sets — it cannot detect semantic divergence between copies. It also grows the frozen key contract for no new copy.
**Recommendation:** Reference the existing keys from the telemetry component and delete the duplicates from the tree. If the `studio.` and `wiki.` prefixes feel wrong, promote the labels once to a shared namespace (e.g. `tier.*`, `status.error.*`) and update the existing call sites, rather than adding a third copy.

### Nit 9 — `ankiFileName` introduces a third language-code policy that cannot be reached through the app
**Scope:** Lines 204 (FR-039), 460; assumption 728; `src/config/languagePresets.ts:75–85`; `src/services/googleDrive.ts:53–55`
**Rationale:** The repository already has one code-shape rule (`LANGUAGE_CODE`, `isValidLanguageCode`, `assertLanguageCode`) used at every entry point, including `memoryFileName`. FR-039 adds a different policy (replace unsafe characters with `-`, collapse repeats, empty → `language`), producing names such as `compai_anki_language_both.csv` for codes the rest of the app rejects. Because loaded target codes are validated and repaired, the fallback is effectively dead code. Two normalization policies are exactly the drift 004's review flagged for custom-language validation.
**Recommendation:** Accept a validated `target_language.code` and reuse `isValidLanguageCode`/`assertLanguageCode`; if defense-in-depth is required, throw the existing `TypeError`. Keep the scope segment mapping (`active-errors`), which is a genuine new concern.

### Nit 10 — Public API surface without consumers
**Scope:** Lines 282, 296–300, 352–356, 425–428
**Rationale:** `parseIsoTimestamp` is an internal parse step; `formatNumber` has no UI call site (every displayed telemetry value is an integer count, so FR-065's non-integer case never occurs); `escapeDelimitedField` is only reached through `serializeAnkiCards`/`buildAnkiExport`; `ERROR_CATEGORY_TIER` and `tierForCategory` are two exports for one record lookup. Each export is a compatibility promise and a test surface for behavior that has no second caller.
**Recommendation:** Export only what the UI and tests actually consume; keep helpers module-private until a second caller exists. Behavior can still be covered through `formatDate`, `buildAnkiExport`, and `computeTelemetry`.

### Nit 11 — `SyncBadgeModel` already projects `lastSyncedAt`; do not add a parallel TopBar prop and store subscription
**Scope:** Line 575 (`TopBarProps.lastSyncedAt`), 601; `src/components/hooks/useSyncBadge.ts:44–58`; `src/components/layout/SyncBadge.tsx:28–49`
**Rationale:** `useSyncBadge` already subscribes to `lastSyncedAt` and returns the sync presentation model. The spec adds a second subscription in `AppShell` and a second prop path for the same field, so the sync projection now lives in two places.
**Recommendation:** Add `lastSyncedAt` (or a formatted label) to `SyncBadgeModel`; `TopBar` can then consume `sync.lastSyncedAt` without another store read. Keep `timeZone` where the formatting happens.

### Nit 12 — The probe has three error channels but a one-channel signature
**Scope:** Lines 219–220 (FR-051/FR-052), 224 (FR-056), 502
**Rationale:** `testLLMConnection` returns a resolved `LLMClientResult` for the five transport errors, throws `TypeError` for invalid configuration, and can reject for unexpected errors (`settle` rethrows non-`LLMError`). The Settings handler must branch three ways while the declared return type suggests one. This mirrors `createLLMClient`, but the contract should state it.
**Recommendation:** Add one sentence naming the three channels, or return a discriminated union that includes the configuration failure. Do not leave the implementer to infer it from tests.

### Nit 13 — Feature 002 explicitly excluded `max_tokens`; this feature adds it without an amendment note
**Scope:** Lines 215–217 (FR-047–FR-048); `specs/002-prompt-compiler-llm-client/contracts/llm-client-contract.md:200`
**Rationale:** Feature 002's contract lists `max_tokens` among the explicitly out-of-scope request features. 005 adds it to `LLMRequest`. Feature 004 set the precedent of acknowledging such amendments in one sentence so a later reviewer does not have to decide which spec wins.
**Recommendation:** State that 005 amends 002's exclusion of `max_tokens` and that all other request-shape guarantees remain; no other change needed.

### Nit 14 — The quality checklist asserts properties the document does not have
**Scope:** `specs/005-learning-telemetry-export/checklists/requirements.md:9,19,30`
**Rationale:** The checklist marks "No implementation details (languages, frameworks, APIs)" and "Success criteria are technology-agnostic" as passing while the body contains TypeScript interfaces, file paths, `Intl`, RFC 4180, and MIME types. The notes explain the appendix is intentional, but the checked boxes contradict the document and mislead the next reviewer. This repeats 004's checklist defect.
**Recommendation:** Re-scope the checklist items to allow the normative contract appendix (the repository's specs 001–004 all carry one), or uncheck the two items and record the exception in the notes.

---

**Highest-leverage simplification:** move the formatter to `src/services/`, delete the second download port and the scope-segment sanitizer, reuse `compareLedgerEntries` and `ErrorLedgerEntry` in telemetry, delete the duplicated tier/status locale keys, drop `totalInteractions` (or rename it honestly), remove the native-language label branch so `ui_locale` is the only chrome authority, and stop promising an "explanation" the schema cannot supply. That removes roughly 150 lines of contract and three duplicate policies without changing any user-visible behavior the feature needs.
