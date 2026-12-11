# Stage 8 — Intermediate Zoom Out Review

**Target**: `/home/jumidi/Code/compai/specs/005-learning-telemetry-export/spec.md` (858 lines)

**Range**: Full file, with emphasis on additions and mitigations introduced after Stage 5 and Stage 7.

**Standard**: Zoom-Out Standard. The external path under `/home/jumidi/.cache/.../zoom-out-standard.md` was denied (`permission.rejected: external_directory`); this review used the repository copy at `specs/001-second-brain/review/standards/zoom-out-standard.md`.

**Reviewer**: `egm-zoom-out`

**Status**: Completed

**Date**: 2026-12-11

**Context sufficiency**: Pass. The objective — localized date/number formatting, a Second Brain telemetry panel, Anki/CSV export, an LLM connection test, and i18n parity — and its motivation are clear. Two provenance gaps remain: the document still refers to “Feature 002’s current shape” and “Feature 004’s assumption” without paths, and the Alternatives section asserts “the user explicitly requires” native-language Anki labels and a five-token probe although the spec’s own `Input` line does not state either. The Stage 7 resolution report supplies that provenance, but the target document does not. This is not a context failure, but it weakens the Alternatives section’s self-containment.

## What improved since Stage 5/7

- `src/services/formatters.ts` replaces the proposed `src/utils/` layer, preserving the constitution’s directory map.
- The Anki export uses one `DownloadPort` with an optional MIME type; no second port or second default.
- `topPatterns` reuses `selectActiveErrors`/`compareLedgerEntries` rather than introducing a third comparator and `TelemetryPattern`.
- `recordedCorrections` replaces the misleading `totalInteractions`.
- Duplicate telemetry labels were removed in favour of `studio.tier.*`, `wiki.ledger.status.*`, and `wiki.collocations.status.mastered`.
- `ankiFileName` reuses `assertLanguageCode` instead of inventing a sanitizer.
- `SyncBadgeModel` owns `lastSyncedAt`; `TopBar` does not add a parallel store subscription.
- Empty `apiKey` remains valid; the connection-test channels and the Feature 002 `max_tokens` amendment are documented.
- The new `probe()` tolerance path is a genuine fix for `finish_reason: "length"`, `content: null`, and content parts.
- The Requirements section’s A–F grouping and key-consumer table improve navigation and traceability.
- The checklist now scopes its implementation-detail claims instead of claiming the whole document is technology-agnostic.

## Findings

### Blocker 1 — FR-007 forces UTC on full timestamps, reintroducing the day-shift defect

**Severity:** Blocker

**Affected Scope:** FR-004 (line 166), FR-007 (line 169), US1.7 (line 29), edge cases (lines 135–136).

**Simplicity Rationale:** The Stage 5/7 fix correctly moved UTC handling into `formatDate` for date-only `YYYY-MM-DD` values only. FR-007 then undoes it by requiring the ledger to call `formatDate` with `timeZone: "UTC"` for every `last_seen`. For a full timestamp with an offset — for example `2026-12-11T23:30:00-05:00` — `formatDate` honors the supplied UTC zone, while the top bar’s `formatDateTime` uses the client or injected zone. The ledger and top bar can therefore display different calendar days, which is precisely the defect the feature exists to remove. The edge case says both views “agree on the day,” but FR-007 makes that untrue. This is also the more complex option: `formatDate` already switches on date-only vs full timestamp, so the caller does not need to force a zone.

**Recommendation:** Remove `timeZone: "UTC"` from FR-007 and call `formatDate(entry.last_seen, uiLocale)` with no options. Let `formatDate` use UTC for date-only values and the client/injected zone for full timestamps. Add an end-to-end `LedgerTable`/wiki test with an offset timestamp near midnight and an injected top-bar zone. If the ledger genuinely must force UTC for every value, then FR-004 and the edge case must change and the top bar must use UTC too; that reintroduces the wrong-day risk and needs an explicit product decision.

---

### Major 2 — `share` is a public ratio with no unit or presentation contract

**Severity:** Major

**Affected Scope:** FR-016 (line 181), FR-024 (line 189), `TelemetryTierCount` (lines 312–318), assumption 853.

**Simplicity Rationale:** The previous Major 9 asked for proportion arithmetic to live in the pure telemetry module, which is the right direction. The fix added `share: number` defined as “the row’s proportion of the total.” But “proportion” is 0–1, while the UI needs a percentage for inline width and a human-readable value in text. FR-024 says the bar must use `share` and be “accompanied by the same value in text,” and that every numeric value goes through `formatNumber`; it does not say `style: "percent"` or how to round. Two compliant implementations can render `0.43` versus `43%`, and a bar width of `0.43%` versus `43%`. The field exists only for a decorative bar; the active/resolved/total counts already carry the information. The mitigation has therefore added a public derived value and a new ambiguity for a visual that could be simpler.

**Recommendation:** Choose one:
- Drop `share` and render the bar from counts as a decorative, `aria-hidden` element while the counts remain in text; or
- Define `share` as a percentage 0–100 (or add `sharePercent`) and specify `formatNumber(share, uiLocale, { style: "percent", maximumFractionDigits: 0 })` for text and `width: \`${share}%\`` for the bar.

Add tests for `share = 0`, `total = 0`, and a row with 100% of the total. Do not display a raw fraction to the learner.

---

### Major 3 — The null-memory path cannot produce `AnkiLabels`

**Severity:** Major

**Affected Scope:** `SecondBrainWikiView` paragraph (line 629), `AnkiExportPanelProps` (lines 546–551), FR-043 (line 211), edge case (line 129).

**Simplicity Rationale:** `AnkiExportPanelProps.labels` is required, and the composition paragraph says `SecondBrainWikiView` must resolve it from `memory.language_config.native_language.code`. But `memory` is nullable, and FR-043 requires the download action to be disabled when no memory is loaded. There is no native-language code when memory is null, so the unconditional `resolveAnkiLabels(memory.language_config...)` throws before the disabled state can render. This is a recurrence of the Stage 7 Blocker 4 producer gap, now localized to the null state.

**Recommendation:** Define the null policy explicitly. Either:
- Make `resolveAnkiLabels` accept `string | null` and treat `null` as `uiLocale`; or
- Make `labels` optional on `AnkiExportPanelProps` and default to the `uiLocale` dictionary; or
- Do not render the panel when memory is null and remove the “disabled with no memory” requirement.

Add a null-memory `AnkiExportPanel` test that asserts no throw and a disabled download.

---

### Major 4 — The probe risk table records a message change as a mitigation

**Severity:** Major

**Affected Scope:** US2 (lines 35–54), FR-049/FR-050 (lines 220–221), Risks row (line 789), error-to-presentation table (line 731).

**Simplicity Rationale:** A reasoning-model endpoint that rejects `max_tokens` with HTTP 400 still fails the probe. The documented mitigation is to map 400 to `settings.connection.rejected` with a specific explanation and tell the learner to “check the token parameter; try a normal turn.” That is a better error message, not a mitigation: the learner still sees a failed pre-flight check on an endpoint that may work. The risk table’s impact column says “Learner sees a broken connection on a working endpoint,” and that outcome remains. This is the one residual false-negative class the tolerance path does not fix.

**Recommendation:** If the five-token cap is fixed, implement a real fallback: on HTTP 400, retry once without `max_tokens` and report success or an explicit “inconclusive” state. That changes SC-008’s “exactly one probe,” so update the success criterion and tests accordingly. If a fallback is not acceptable, mark the reasoning-model case as an accepted residual risk with a distinct “test inconclusive” presentation; do not claim the message is a mitigation. At minimum, the UI should not tell the learner the endpoint is rejected when it may work.

---

### Major 5 — The Alternatives section rejects a UI hook for a transport reason and omits the Studio-shape probe

**Severity:** Major

**Affected Scope:** Alternatives (lines 773–780), US2, FR-053–FR-058.

**Simplicity Rationale:** The `Probe inside llmClient.ts vs a separate useConnectionTest hook` alternative says a hook “would duplicate that boundary or bypass the injected createClient factory.” That is not accurate: a `useConnectionTest` hook can call `testLLMConnection(config, { createClient })` and own only the UI state (in-flight, stale-result discard, success/error). It would not duplicate endpoint normalization, headers, timeout handling, or typed errors. The real trade-off is whether the state machine lives in `SettingsForm` or in a small hook; rejecting the hook for a transport reason prevents a fair comparison. Separately, the alternatives compare `max_tokens` with `max_completion_tokens` but never consider probing with the Studio’s existing request shape or a no-cap fallback — the only alternatives that address the reasoning-model false negative.

**Recommendation:** Add a short “probe state: inline in SettingsForm vs hook” alternative with the actual trade-off. If inline state is chosen, state why (fewer files, local draft coupling) and test the stale/in-flight paths. Add “probe using the existing `complete` request shape” to the `max_tokens` alternative and state why it was rejected (cost/latency) or adopt it.

---

### Major 6 — FR-065’s global count rule is not applied to the ledger’s existing count

**Severity:** Major

**Affected Scope:** US1 (line 15), FR-065 (line 239), locale key contract (line 703), `src/components/wiki/LedgerTable.tsx:46–48`, existing `wiki.ledger.occurrences`.

**Simplicity Rationale:** US1 promises “every date, time, and count” is localized. FR-065 is written globally: “A count embedded inside a translated sentence MUST use i18next interpolation with a numeric `count` … and a preformatted `formattedCount` from `formatNumber(count, uiLocale)`.” But the key contract only adds `formattedCount` to the new `wiki.telemetry.patternOccurrences`, `wiki.export.success`, and `wiki.export.cardCount` keys. The ledger still renders `t('wiki.ledger.occurrences', { count: entry.occurrences })` with the existing `"{{count}} times"` leaf. A ledger occurrence count of `1234` will therefore render as `1234` in both locales, not `1.234` / `1,234`, while a test can pass by checking only the new surfaces. The feature’s localized-number promise is incomplete.

**Recommendation:** Choose the scope explicitly. If “every count” is real, update `wiki.ledger.occurrences` (and any other shipped count sentence in scope) to use `{{formattedCount}}` plus `count`, and add a `LedgerTable` test with a value ≥ 1000. If the feature only intends the new telemetry/export counts, rewrite US1 and FR-065 to say so and exempt the existing ledger count explicitly. Do not leave a global MUST with no implementation path.

---

### Major 7 — The formatter no-throw guarantee does not cover invalid `Intl` options

**Severity:** Major

**Affected Scope:** FR-005 (line 167), FR-006 (line 168), formatter contract (lines 269–299), edge cases (lines 134–137).

**Simplicity Rationale:** FR-006 says formatting functions “MUST NOT throw for invalid input.” The contract validates the date/number value, but it passes `options.timeZone` to `Intl.DateTimeFormat` and arbitrary `Intl.NumberFormatOptions` to `Intl.NumberFormat`. An invalid time zone such as `"Mars/Olympus"`, or an invalid `currency`/`unit`, throws `RangeError` during `Intl` construction. A single bad injected time zone would crash the top bar or ledger, and the edge-case list does not cover it. This is a correctness gap in a public pure API, not an optimization.

**Recommendation:** Wrap `Intl` construction in a `try/catch` and return `null` for invalid options, or narrow the options types to a trusted subset and remove the universal no-throw claim for caller-supplied options. Prefer the catch because `timeZone` is explicitly injectable/testable. Add tests for an invalid time zone and invalid number-format options.

---

### Nit 8 — `resolveAnkiLabels` mixes label policy with serialization and its data flow is incomplete

**Severity:** Nit

**Affected Scope:** exporter contract (lines 371–385, 435), assumptions 841–843.

**Simplicity Rationale:** The resolver is pure and testable, which is good. Three small issues remain. (a) It lives in `ankiExporter.ts`, so the serializer module also owns native-language/`ui_locale` selection policy; if it grows, a small `src/services/ankiLabels.ts` would keep the exporter a pure serializer. (b) The primary-subtag comparison is case-sensitive; a native code `EN` or `Es` falls back to `uiLocale` rather than the matching dictionary. (c) Error-card `Back` includes `occurrences`, but `buildAnkiCards` receives only `AnkiLabels` and no locale, so the count is a raw integer; the export is study content in the native language, and the number is the one unlocalized value left in the card.

**Recommendation:** Normalize the code with `.toLowerCase()` before comparing. Test `EN`, `es-ES`, and `fr-FR` fallback. Either pass a preformatted occurrence label from the view (using `formatNumber` in the memory’s native locale) or explicitly state that the count is a raw integer study token. Move the resolver to its own module if it acquires more responsibilities.

---

### Nit 9 — The Alternatives’ “user explicitly requires” claims are not traceable to the spec’s Input

**Severity:** Nit

**Affected Scope:** Input (line 9), Alternatives (lines 774, 777), US2 (line 35), US4.4 (line 94).

**Simplicity Rationale:** The target’s only user description asks for localized formatting, telemetry, Anki/CSV export, a connection-test button, and i18n parity. It does not mention native-language card labels or `max_tokens: 5`. The Alternatives section uses “The user explicitly requires” both to reject `ui_locale`-only labels and to reject `max_completion_tokens`. The Stage 7 resolution report asserts the user requirement, but a fresh reader of the spec cannot verify it. Without that provenance, the simpler alternatives look viable.

**Recommendation:** Add one sentence to the Input or Assumptions recording the user requirement and its source, or label it a team decision. If it is a team decision, evaluate the simpler alternative on its merits instead of asserting an explicit user requirement.

---

### Nit 10 — `LLMConnectionProbe.content` and `CONNECTION_TEST_MAX_TOKENS` are public API without consumers

**Severity:** Nit

**Affected Scope:** model client contract (lines 467–482), FR-049 (line 220).

**Simplicity Rationale:** The Settings success message needs only success/failure and the configured model name; no acceptance scenario consumes `LLMConnectionProbe.content`. `CONNECTION_TEST_MAX_TOKENS` is exported but used only inside `llmClient`. Every export is a compatibility promise and a test surface. This repeats the Stage 5 Nit 10 pattern in the new probe API.

**Recommendation:** Return `void` or `{ ok: true }` from `probe()` unless a consumer actually needs the content. Keep the token constant module-private and assert the request body’s `max_tokens: 5` in tests.

---

### Nit 11 — “Reuse the export-feedback state pattern” is not code reuse

**Severity:** Nit

**Affected Scope:** FR-044 (line 212), `AnkiExportPanelProps` (lines 546–555), `src/components/hooks/useBackup.ts:104–114`, `src/components/wiki/BackupPanel.tsx:88–93`.

**Simplicity Rationale:** `useBackup` and `BackupPanel` already implement in-flight disable, success announcement, failure announcement, and zero-content/no-memory guards. `AnkiExportPanel` will implement the same state machine again because FR-044 asks it to reuse a “pattern,” not a controller. Two similar state machines can drift, especially around stale results and unmount.

**Recommendation:** Extract a small `useTextExport`/`useDownload` hook or a shared controller used by both `BackupPanel` and `AnkiExportPanel`, or fold the Anki controls into the existing export section. If duplication is intentional, name the shared state shape and test both panels against it.

---

### Nit 12 — `MAX_ACTIVE_ERRORS` coupling is guarded by a test, not by structure

**Severity:** Nit

**Affected Scope:** FR-018 (line 183), Risks row (line 797), `src/services/promptBuilder.ts:8,32–38`.

**Simplicity Rationale:** `selectActiveErrors` truncates to `MAX_ACTIVE_ERRORS = 5`, a prompt-budget constant. Telemetry’s top-three list now depends on that prompt budget. The `MAX_ACTIVE_ERRORS >= 3` test prevents silent truncation, but it is a band-aid: if the prompt budget changes, a telemetry test fails for a prompt reason. The cleaner structure is a telemetry-side filter/slice using `compareLedgerEntries`, or a shared uncapped selector.

**Recommendation:** Use `compareLedgerEntries` directly in `telemetry.ts` with a local filter and `slice(0, 3)`, or add a shared `selectActiveEntries(memory)` without the prompt cap and have both prompt and telemetry slice it. Keep the pin test if desired, but remove the prompt-budget dependency from telemetry.

---

### Nit 13 — HTTP 400 is overgeneralized to “probe request shape rejected”

**Severity:** Nit

**Affected Scope:** error-to-presentation table (line 731), FR-056 (line 227).

**Simplicity Rationale:** The mapping treats every `NETWORK_ERROR` with `httpStatus: 400` as evidence that the endpoint refused the probe’s `max_tokens` shape, and the offered action says “Check the token parameter; try a normal turn.” A 400 can also mean an invalid model name, a malformed URL, or a different parameter error. The learner may be sent to fix the wrong thing. The typed model cannot distinguish these cases, so the message should not pretend to.

**Recommendation:** Make `settings.connection.rejected` generic (“The endpoint rejected the test request. Check the model, URL, and token settings.”) or inspect a provider error field when available. Add a 400-for-invalid-model test so the message does not claim a token-shape cause.

---

### Nit 14 — FR-002’s store wording conflicts with FR-001’s purity rule

**Severity:** Nit

**Affected Scope:** FR-001 (line 163), FR-002 (line 164).

**Simplicity Rationale:** FR-001 says `formatters.ts` imports no store; FR-002 says the functions “MUST use the authoritative `settingsStore.uiLocale`.” The module cannot read the store without violating FR-001. The intended contract is that the caller passes the locale. The current wording invites an implementer to import the store into the pure module, which would break the formatter’s testability and the layer boundary.

**Recommendation:** Reword FR-002: “Callers MUST pass the authoritative `settingsStore.uiLocale`; the formatter module MUST NOT read the store or `i18n.language`.” Keep the `locale: UILocale` parameter as the only input.

---

### Nit 15 — “Resolved” and “Mastered” labels can diverge in the telemetry panel

**Severity:** Nit

**Affected Scope:** FR-022 (line 187), key-reuse note (line 697), `src/locales/en.json:158–161`.

**Simplicity Rationale:** FR-022 requires `wiki.telemetry.activeErrors`/`resolvedErrors` for the two error counts, while the key note says telemetry reuses `wiki.ledger.status.{active,resolved}`. The shipped English value for `wiki.ledger.status.resolved` is “Mastered.” The panel can therefore show “Resolved errors” from the new count key and “Mastered” from the reused status leaf for the same status, or the new leaf can say “Mastered errors” and diverge from the prose. Stage 6 flagged “mastered errors” versus “resolved”; the prose was fixed, but the label contract still permits the ambiguity.

**Recommendation:** Choose one term for the error status across ledger, telemetry, and export labels. If the product keeps “Mastered” in the ledger, make the telemetry count label “Mastered errors” and do not reuse the badge leaf for a count label. If “Resolved” is the product term, update the existing `wiki.ledger.status.resolved` translation in a separate mechanical change.

---

## Focus-area verdicts

### Alternatives Considered

The section is a real improvement: it covers `Intl` vs a date library, derived tier vs a persisted field, native-language vs `ui_locale` labels, `max_tokens` vs `max_completion_tokens`, probe placement, and one spec vs split specs. It is concise and states rejection reasons. Two gaps remain: the hook rejection is based on a false transport premise, and the probe alternatives do not include the Studio request shape or a fallback. The provenance of the two “user explicitly requires” statements should be carried into the spec.

### Risks & Mitigations

The table is useful and covers the major risks: reasoning-model 400, truncated output, UTC day shift, ICU variance, locale drift, export leakage, category/tier drift, placeholder leaves, and prompt-budget truncation. The probe row overstates its mitigation. Three residual risks are missing: invalid `Intl` options throwing, the null-memory `AnkiLabels` path, and `share`’s proportion/percentage ambiguity. Add those rows or fold them into the existing rows.

### `ui_locale` / `native_language` label seam

The seam is conceptually sound if the user requirement is real: interface chrome follows `ui_locale`; exported study material follows `native_language`. It is bounded to the two shipped dictionaries and the fallback is documented. The default memory’s native language is `es` (`src/config/defaultMemory.ts:11–15`), so an English-UI learner with an unconfigured memory will get Spanish card labels; that is consistent with the stated carve-out but worth an explicit test and, perhaps, an assumption note. The null path, case normalization, and occurrence-count formatting are the incomplete parts.

### `resolveAnkiLabels`

The pure resolver is the right shape for keeping the exporter language-agnostic. It is not a second locale authority for chrome; it is a bounded selection policy for study content. The remaining issues are placement (serializer module vs a small labels module), case-sensitive primary-subtag matching, and the missing locale for the occurrence count. It should not grow beyond label selection.

### `probe()` tolerance path

The tolerant success definition is a genuine fix: HTTP 2xx with valid JSON containing a `choices` array, treating `finish_reason: "length"`, `content: null`, an empty string, and content parts as success, is exactly what prevents the truncated-output false negative. `probe()` on `LLMClient` reuses the client’s endpoint/headers/timeout/error boundary, which is better than a second transport. The remaining issues are the reasoning-model 400 false negative, the unused `content` field, and the interface growth: every `LLMClient` stub now needs `probe()` (the existing casts hide this, but the interface is wider).

### `share`

The intent is right: move proportion arithmetic out of JSX and into the pure module. The contract is not finished: the unit (0–1 vs 0–100), the text format (fraction vs percent), the rounding, and the bar width conversion are unspecified. The field is also only needed for a decorative bar; the counts already communicate the same information. Define it fully or drop it.

### Restructured Requirements

The A–F grouping is a readability win, and the key-consumer table makes the locale contract traceable. The section still restates contract details in places (FR-031, FR-039, FR-047–FR-049), and the document remains a hybrid spec/contracts/test plan. That is accepted by the resolution report because the user requested exact TypeScript contracts and `/speckit.specify` only creates `spec.md`; if `plan.md`/`contracts/` are created next, move the contract blocks there. The requirement-level issues are FR-007 (Blocker 1), FR-065 (Major 6), FR-002 wording (Nit 14), and the `share` contract (Major 2).

## Reuse and architecture checks

Reuse is generally strong:

- `Intl.DateTimeFormat` / `Intl.NumberFormat` are the platform primitive; no existing formatter exists in `src/`, so a new `src/services/formatters.ts` is justified.
- `compareLedgerEntries` and `selectActiveErrors` already exist in `src/services/promptBuilder.ts:23–38`; telemetry reuses them.
- `assertLanguageCode` already exists in `src/config/languagePresets.ts:75–85`; the exporter reuses it.
- `DownloadPort` is extended with an optional MIME type; `downloadTextFile` remains the single default implementation and JSON backup calls stay valid.
- The five `LLMError` codes and `llm.errors.*` keys are reused; no new error catalog for transport failures.
- `SyncBadgeModel` is the existing sync projection; adding `lastSyncedAt` there avoids a second subscription.
- `studio.tier.*`, `wiki.ledger.status.*`, and `wiki.collocations.status.*` are existing leaves; the telemetry panel does not duplicate them.
- `noLiteralAudit.test.ts` already scans `components`, `services`, and `store`; extending it to `src/services/` is consistent. `localeParity.test.ts` already compares keys and placeholders; extending it to plural forms is consistent.
- No new chart, date, CSV, or backend dependency is introduced. That is correct for this feature.

Reuse gaps:

- `useBackup`/`BackupPanel` already implement the download-feedback state machine; `AnkiExportPanel` will duplicate it (Nit 11).
- `MAX_ACTIVE_ERRORS` is a prompt-budget constant leaking into telemetry (Nit 12).
- `LLMClient.probe()` widens a shared interface for one Settings-only operation; a narrower `probeConnection(config, deps)` function could keep the client interface smaller, but the current choice is defensible because the client owns the transport.

No architectural dead-ends were found. The `AnkiLabels` fallback is explicitly bounded to `es`/`en`; adding a third locale would require a new dictionary, which is out of scope. `share` as a row-level total would need additional fields if a future panel wants separate active/resolved bars, but that is a future extension, not a current blocker.

## Summary

- **1 Blocker**: FR-007’s forced UTC for full timestamps contradicts FR-004 and the offset edge case; the ledger and top bar can disagree on the calendar day.
- **6 Major findings**: `share` has no unit/display contract; the null-memory `AnkiLabels` path is unimplementable; the probe risk table overstates a message change as a mitigation; the Alternatives section rejects a UI hook for a false transport reason and omits the Studio-shape probe; FR-065’s global count rule is not applied to the ledger’s existing count; the formatter no-throw guarantee does not cover invalid `Intl` options.
- **8 Nit findings**: label-resolver placement/case/occurrence formatting; Alternatives provenance; unused public probe API; duplicate export state machine; `MAX_ACTIVE_ERRORS` coupling; overgeneralized HTTP 400 mapping; FR-002 store wording; “resolved” vs “mastered” label divergence.

**Highest-leverage simplifications:** remove FR-007’s forced UTC; define `share` completely or drop it; give `resolveAnkiLabels` a null policy; make the probe’s reasoning-model behavior a real fallback or an accepted “inconclusive” state; add the missing probe-state/Studio-shape alternatives; scope FR-065; and catch invalid `Intl` options. These changes reduce contract surface and remove two internal contradictions without changing the feature’s user-visible intent.

No source file or target document was modified during this review.
