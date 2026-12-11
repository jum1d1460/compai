# Implementation Plan: Learning Telemetry, Localized Formatting & Anki/CSV Export

**Branch**: `005-telemetry-and-export` | **Date**: 2026-12-11 | **Spec**: `specs/005-telemetry-and-export/spec.md`

**Input**: EGM-audited Feature 005 specification.

## Summary

Add five connected capabilities to the existing React 19 client:

1. Pure localized date/number formatting through `Intl`.
2. A pure telemetry projection plus a Tailwind-only `TelemetrySummary` panel.
3. A pure Anki CSV/TSV exporter plus a download panel.
4. A minimal LLM connection probe in Settings.
5. Complete Spanish/English key parity.

The implementation reuses the existing `CompAIMemory`, `compareLedgerEntries`, `DownloadPort`, `LLMError`, `SettingsStore`, and `SyncBadgeModel` boundaries. No backend, schema migration, or new dependency is introduced.

## Technical Context

**Language/Version**: TypeScript 7 (strict), React 19, Vite 8 (repository state; constitution pins Vite 6 but the installed toolchain is the repository baseline).

**Primary Dependencies**: `i18next`, `react-i18next`, `zustand`, `lucide-react`, Tailwind CSS v4.

**Storage**: Browser `localStorage` and the existing Google Drive memory file. No new persistence.

**Testing**: Vitest, React Testing Library, `jsdom`.

**Target Platform**: Browser SPA.

**Performance Goals**: Formatting and telemetry operate on the small in-memory ledger; no measurable regression target beyond keeping render work pure and memoized.

**Constraints**: Zero hardcoded user-facing copy, no `any`, no new chart/date/CSV dependency, no network in pure modules.

**Scale/Scope**: One language record at a time; tens to low hundreds of ledger/collocation entries.

## Constitution Check

- **Zero-Backend**: PASS. All computation is local. The connection probe talks only to the learner-configured endpoint.
- **Language/Model Agnostic**: PASS. `ui_locale`, `native_language`, and `target_language` are runtime inputs; no vendor or language literals in source.
- **Spec-Driven**: PASS. `spec.md`, this `plan.md`, and `tasks.md` precede code.
- **Test-First**: PASS. Every task has RED/GREEN/REFACTOR sub-steps.
- **Verification Gate**: PASS. Each task ends with tests, `tsc`, and `oxlint`.
- **Directory Boundaries**: PASS. Pure formatter/telemetry/exporter modules live in `src/services/`; components stay in `src/components/`.
- **i18n**: PASS. All new visible strings go to `src/locales/{es,en}.json`; the formatter/exporter receive labels as data.

No constitutional violations require complexity tracking.

## Project Structure

### Documentation

```text
specs/005-telemetry-and-export/
├── spec.md
├── plan.md
├── tasks.md
└── review/          # EGM audit artifacts
```

### Source Code

```text
src/
├── services/
│   ├── formatters.ts          # new: pure Intl formatting
│   ├── telemetry.ts           # new: pure CompAIMemory projection
│   ├── ankiExporter.ts        # new: pure Anki card builder/serializer
│   └── llmClient.ts           # extend: maxTokens + probe
├── components/
│   ├── wiki/
│   │   ├── TelemetrySummary.tsx   # new
│   │   ├── AnkiExportPanel.tsx     # new
│   │   ├── LedgerTable.tsx         # localize last_seen/occurrences
│   │   └── BackupPanel.tsx         # optional shared export controller
│   ├── layout/
│   │   ├── TopBar.tsx              # show sync.lastSyncedAt
│   │   ├── SyncBadge.tsx           # unchanged model consumer
│   │   └── AppShell.tsx            # wire createClient/timeZone/download
│   ├── views/
│   │   ├── SecondBrainWikiView.tsx # telemetry + export + uiLocale
│   │   └── SettingsView.tsx        # pass createClient
│   └── settings/
│       └── SettingsForm.tsx        # connection-test button
├── hooks/ (existing components/hooks)
│   └── useSyncBadge.ts             # add lastSyncedAt
├── types/
│   ├── llm.ts                      # LLMRequest.maxTokens, probe()
│   └── ui.ts                       # DownloadPort MIME type
├── locales/
│   ├── es.json
│   └── en.json
└── test/
    ├── formatters.test.ts
    ├── telemetry.test.ts
    ├── ankiExporter.test.ts
    ├── llmConnection.test.ts
    ├── components/TelemetrySummary.test.tsx
    ├── components/AnkiExportPanel.test.tsx
    ├── components/SettingsView.test.tsx (extended)
    ├── components/SecondBrainWikiView.test.tsx (extended)
    └── components/AppShell.test.tsx (extended)
```

## Design Decisions

### 1. Formatters (`src/services/formatters.ts`)

- `formatDate` validates `YYYY-MM-DD` and full ISO timestamps with a strict parser. Date-only values use UTC; full timestamps use the supplied/client zone.
- `formatDateTime` uses `dateStyle: "medium"` and `timeStyle: "short"`.
- `formatNumber` uses `Intl.NumberFormat` and returns `null` for non-finite input.
- Invalid `Intl` options are caught and return `null`.
- Locale tags: `es-ES`, `en-US`.
- The module never reads a store or i18n; callers pass `UILocale`.

### 2. Telemetry (`src/services/telemetry.ts`)

- `ERROR_CATEGORY_TIER` maps the six stored categories to the three correction tiers.
- `recordedCorrections` = sum of `occurrences`.
- `errorCount`/`activeErrors`/`resolvedErrors` count entries.
- Tier rows carry `active`, `resolved`, `total`, and `share` (0–1, `0` when total is 0).
- `topPatterns` filters active entries, sorts with the existing `compareLedgerEntries`, and slices 3. It does not use the prompt-budget-capped `selectActiveErrors`.
- `null` memory returns an all-zero snapshot.

### 3. TelemetrySummary

- Receives `memory` and `uiLocale`.
- Renders a `dl` grid, three tier rows with decorative bars (`aria-hidden`, width `share * 100%`), a top-three list, and collocation totals.
- Values use `formatNumber`; tier labels reuse `studio.tier.*`; active/mastered counts use `wiki.telemetry.*`.
- Zero values render `wiki.telemetry.empty`; no division by zero.

### 4. Anki exporter (`src/services/ankiExporter.ts`)

- `AnkiLabels` carries tier labels, collocation-status labels, and a locale-bound occurrence formatter.
- `resolveAnkiLabels(nativeCode | null, uiLocale, dictionaries)` lowercases the primary subtag, chooses `es`/`en`, and falls back to `uiLocale`.
- Error card: front `pattern`; back `correction + tier label + formatted occurrences`; tags `targetCode + tier`.
- Collocation card: front `expression`; back `meaning + status note`; tags `targetCode + collocation`.
- Scopes: `active_errors`, `collocations`, `both`.
- CSV uses RFC 4180 quoting; TSV uses tab delimiter with the same quote rules; LF line endings; no header; no trailing newline; UTF-8 content (BOM optional at download).
- `ankiFileName` calls `assertLanguageCode` and returns `compai_anki_<code>_<scope>.<ext>`.

### 5. AnkiExportPanel

- Receives `memory`, `download`, `uiLocale`, `labels`.
- Scope and format selectors; download disabled when `memory` is null or `cardCount === 0`.
- Uses the shared text-export controller/state with the backup panel, or a small shared hook.
- Success/error states announced through `StatusAnnouncer`.

### 6. LLM probe (`src/services/llmClient.ts`)

- `LLMRequest.maxTokens?: number`; validate positive finite integer before transport.
- `LLMClient.probe(): Promise<void>` sends `{ messages: [{ role: 'user', content: 'ping' }], maxTokens: 5 }`.
- Probe accepts any 2xx JSON with a `choices` array, including `finish_reason: "length"`, `content: null`, empty/parts.
- On HTTP 400, retry once without `max_tokens`; no other request shapes.
- `testLLMConnection` uses `deps.createClient ?? createLLMClient`, calls `probe`, and returns `LLMClientResult<void>`.
- Invalid config rejects with `TypeError`; unexpected errors reject and the UI maps to a generic translated message.

### 7. Settings connection test

- `SettingsForm` receives `createClient?`.
- Button uses current draft values, validates `baseUrl`/`model`/`timeoutMs`, disables while in flight, discards stale results.
- Success shows `settings.connection.ok` with model; typed failures show `llm.errors.*`; 400 after fallback shows `settings.connection.rejected`; unexpected shows `settings.connection.error`.

### 8. i18n

Add keys:

```text
common.unknownDate
topbar.drive.lastSynced
wiki.ledger.occurrences (updated to formattedCount)
wiki.telemetry.{title,subtitle,recordedCorrections,errors,activeErrors,masteredErrors,collocations,masteredCollocations,tiers,patterns,noPatterns,patternOccurrences,empty}
wiki.export.{title,description,scope,scopeActiveErrors,scopeCollocations,scopeBoth,format,formatCsv,formatTsv,download,downloading,success,error,empty,cardCount}
settings.connection.{title,description,test,testing,ok,rejected,error,hint}
```

Count keys use `_one`/`_other` and `{{formattedCount}}`; `wiki.ledger.lastSeen` and `topbar.drive.lastSynced` use `{{date}}`; `settings.connection.ok` uses `{{model}}`.

## Test Strategy

- Pure unit tests for formatters, telemetry, exporter, and probe.
- Component tests for TelemetrySummary, AnkiExportPanel, SettingsForm/SettingsView, SecondBrainWikiView, AppShell.
- Extend locale parity and literal audits.
- Use injected `now`/`timeZone`, fetch stubs, download stubs, and fake stores.

## Complexity Tracking

No violations.
