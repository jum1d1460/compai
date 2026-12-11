# Tasks: Learning Telemetry, Localized Formatting & Anki/CSV Export

**Input**: `specs/005-telemetry-and-export/spec.md`, `plan.md`

**Prerequisites**: Existing Features 001–004.

**Tests**: Required. Every unit has an explicit RED step before GREEN.

## Phase 1: Shared Types and Locale Contract

- [x] T001 Locale keys and parity
  - [x] [RED] Extend `src/test/i18n.test.ts` / `localeParity` expectations for the new key tree, `_one`/`_other` forms, `{{formattedCount}}`, and `…` rejection; run `pnpm test:run` and confirm failure.
  - [x] [GREEN] Add the new keys to `src/locales/es.json` and `src/locales/en.json`; update `wiki.ledger.occurrences` to `{{formattedCount}}` with plural forms.
  - [x] [REFACTOR] Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`.

- [x] T002 Shared ports and LLM request types
  - [x] [RED] Extend `src/test/llmTypes.test.ts` / `llmClient.test.ts` for `LLMRequest.maxTokens`, `LLMClient.probe`, and `DownloadPort` MIME; run tests and confirm failure.
  - [x] [GREEN] Add `maxTokens?: number`, `probe(): Promise<void>`; extend `DownloadPort` with `mimeType?`; update `downloadTextFile`.
  - [x] [REFACTOR] Run the full gate.

## Phase 2: User Story 1 — Localized dates/numbers

- [x] T003 Formatter service
  - [x] [RED] Create `src/test/formatters.test.ts` covering date-only, full ISO, offset-near-midnight, pinned styles, invalid dates, invalid `timeZone`/`currency`/`unit`, numbers, `NaN`, infinities, and null; run and confirm failure.
  - [x] [GREEN] Implement `src/services/formatters.ts`.
  - [x] [REFACTOR] Run the full gate.

- [x] T004 Ledger and top-bar integration
  - [x] [RED] Extend `src/test/components/SecondBrainWikiView.test.tsx` and `AppShell.test.tsx` for localized `last_seen`, localized occurrence counts, and `sync.lastSyncedAt`; run and confirm failure.
  - [x] [GREEN] Add `uiLocale` to `LedgerTable`, format `last_seen`/`occurrences`; add `lastSyncedAt` to `SyncBadgeModel`, display it in `TopBar`, and pass `timeZone`/`uiLocale`.
  - [x] [REFACTOR] Run the full gate.

## Phase 3: User Story 2 — LLM connection test

- [x] T005 Probe service
  - [x] [RED] Extend `src/test/llmClient.test.ts` for `maxTokens` validation, probe request shape, tolerant `choices` responses, 400 fallback success/failure, and typed errors; run and confirm failure.
  - [x] [GREEN] Implement `probe` and `testLLMConnection`; keep `max_tokens: 5` private.
  - [x] [REFACTOR] Run the full gate.

- [x] T006 Settings connection-test UI
  - [x] [RED] Extend `src/test/components/SettingsView.test.tsx` for the test button, draft values, validation, one-in-flight, success, typed errors, 400 rejection, generic error, and stale discard; run and confirm failure.
  - [x] [GREEN] Add the button/state to `SettingsForm`, wire `createClient` through `SettingsView`/`AppShell`; add translated copy.
  - [x] [REFACTOR] Run the full gate.

## Phase 4: User Story 3 — Telemetry

- [x] T007 Telemetry projection
  - [x] [RED] Create `src/test/telemetry.test.ts` for null/empty memory, tier mapping, counts, `share`, top-three ordering, `compareLedgerEntries` reuse, and collocation totals; run and confirm failure.
  - [x] [GREEN] Implement `src/services/telemetry.ts`.
  - [x] [REFACTOR] Run the full gate.

- [x] T008 TelemetrySummary component
  - [x] [RED] Create `src/test/components/TelemetrySummary.test.tsx` for values, formatted counts, percent `share`, zero state, no-patterns state, accessibility, and both locales; run and confirm failure.
  - [x] [GREEN] Implement `src/components/wiki/TelemetrySummary.tsx` and integrate it in `SecondBrainWikiView` with `settingsStore.uiLocale`.
  - [x] [REFACTOR] Run the full gate.

## Phase 5: User Story 5 — Anki export

- [x] T009 Anki exporter service
  - [x] [RED] Create `src/test/ankiExporter.test.ts` for scopes, cards, tags, stored order, skipped empty cards, CSV/TSV escaping, CJK, file names, `assertLanguageCode`, `resolveAnkiLabels` (`EN`/`es-ES`/`fr-FR`), localized occurrences, and zero cards; run and confirm failure.
  - [x] [GREEN] Implement `src/services/ankiExporter.ts`.
  - [x] [REFACTOR] Run the full gate.

- [x] T010 Anki export panel and wiki integration
  - [x] [RED] Create `src/test/components/AnkiExportPanel.test.tsx` for scope/format controls, disabled states, single download port, resolved labels, success/error, and no file on empty scope; run and confirm failure.
  - [x] [GREEN] Implement `src/components/wiki/AnkiExportPanel.tsx`, build `AnkiLabels` in `SecondBrainWikiView`, and reuse the single download controller.
  - [x] [REFACTOR] Run the full gate.

## Phase 6: Final Audit

- [x] T011 Full verification
  - [x] [RED] Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build`; record any failure.
  - [x] [GREEN] Fix every failure without weakening tests.
  - [x] [REFACTOR] Re-run the full gate, audit hardcoded literals and locale parity, check `git status`, then commit and push only if all four commands exit `0`.

## Dependencies

- T001/T002 block all UI and service work.
- T003 → T004.
- T005 → T006.
- T007 → T008.
- T009 → T010.
- T011 depends on every prior task.

## Definition of Done

`pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`, and `pnpm build` exit `0`; locale parity and literal audits pass; no generated junk is staged; the final commit is `feat(telemetry): add localized date formatting, progress summary, anki export and llm connection test (spec 005)`.
