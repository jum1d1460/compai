# Phase 1 Data Model — Feature 004 Bilingual UI

**Feature**: `004-bilingual-ui`
**Spec**: [spec.md](./spec.md)
**Plan**: [plan.md](./plan.md)
**Date**: 2026-12-11

This file defines the UI-only entities, the derived view models, and the exact fields the views read from the existing stores. It does not redefine `CompAIMemory`, `LLMClientConfig`, `DriveResult`, or the Feature 003 store state; those remain the source of truth in `src/types/` and `src/store/`.

## 1. Navigation and shell entities

### `ViewId`

| Value | View | Key |
| --- | --- | --- |
| `studio` | Written Studio | `nav.studio` |
| `voice` | Voice Bridge | `nav.voice` |
| `wiki` | Second Brain Wiki | `nav.wiki` |
| `settings` | Settings | `nav.settings` |

Rules:
- The default is `studio`.
- The active view is in-memory state in `AppShell`; it is not persisted and not in the URL.
- Only one view is mounted at a time. Session state that must survive a tab switch lives in `AppShell` or in a store, not in a view component. The Written Studio thread and the Voice debrief are owned by `AppShell`-level hooks so switching tabs does not destroy them.

### `ShellState`

| Field | Type | Source | Notes |
| --- | --- | --- | --- |
| `view` | `ViewId` | local state | default `studio` |
| `targetLanguage` | `string` | settings + memory | resolved and validated at startup |
| `uiLocale` | `'es' \| 'en'` | settings store | drives i18next |
| `sync` | `SyncBadgeModel` | derived | see §4 |
| `notice` | `ShellNotice \| null` | local/derived | invalid persisted language, load diagnostics, Drive notices |

### `ShellNotice`

```ts
type ShellNotice =
  | { kind: 'invalidLanguage'; fallback: string }
  | { kind: 'loadDiagnostics'; count: number; codes: readonly ReasonCode[] }
  | { kind: 'driveNotice'; key: DriveNoticeKey }
```

`ShellNotice` renders through `memory.notices.*`, `app.notices.invalidLanguage`, or `drive.notices.*`. It never contains raw diagnostic codes in user-facing text.

## 2. Written Studio entities

### `StudioTurn`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `id` | `string` | yes | monotonic per session, e.g. `turn_1` |
| `role` | `'learner' \| 'compa'` | yes | `compa` is the assistant persona |
| `content` | `string` | yes | learner text or model `reply` |
| `corrections` | `readonly Correction[]` | no | only on compa turns |
| `createdAt` | `string` | no | ISO timestamp for `key`/scroll only; not sent to the model |

The full thread is session-only. The request payload uses the last 20 messages (10 pairs) plus the system prompt.

### `Correction`

Reuses `Correction` from `src/types/llm.ts`:
`original: string`, `corrected: string`, `tier: 'grammar' | 'naturalness' | 'domain_precision'`, `explanation: string`.

View model:
- Tier order: `grammar`, `naturalness`, `domain_precision`.
- Within a tier, preserve the model's order.
- Explanation is rendered verbatim in the memory's `native_language`.

### `StudioRequestState`

```ts
type StudioRequestState =
  | { status: 'idle' }
  | { status: 'sending'; requestId: number; turnId: string }
  | {
      status: 'failed'
      requestId: number
      turnId: string
      error: LLMError
      action: 'settings' | 'retry' | 'retry-or-settings'
    }
```

Rules:
- `sending` disables send and the pedagogy controls.
- `failed` keeps the learner turn in the thread. Retry reuses `turnId` and does not append a second learner turn.
- A new target language or a new successful send clears the failed state.
- A stale response is discarded when `requestId !== currentRequestId` or the active target language changed.

### `PedagogyDraft`

| Field | Type | Source | Commit |
| --- | --- | --- | --- |
| `register` | `Register` | memory | immediate on select |
| `strictness` | `Strictness` | memory | immediate on select |
| `domainDraft` | `string` | memory | on blur or explicit Apply |

The domain draft is local until committed. It is not a `CompAIMemory` field.

## 3. Voice Bridge entities

### `VoiceCopyState`

```ts
type VoiceCopyState = 'idle' | 'copied' | 'failed'
```

The state is local. A copy resets to `idle` after 2,000 ms. The timer is cleared on unmount and before a new copy.

### `DebriefState`

```ts
type DebriefState =
  | { status: 'idle' }
  | { status: 'analyzing'; requestId: number }
  | { status: 'preview'; updates: MemoryUpdates }
  | { status: 'failed'; error: LLMError }
```

Rules:
- `transcript` is local string state, cleared after a successful apply.
- `preview` contains both `new_errors` and `suggested_collocations`.
- No memory mutation occurs until the learner presses Apply.
- A language switch resets the state and discards an in-flight extraction.

### `VoicePromptPreview`

Derived with `buildVoiceBridgePrompt(memory)`. Recomputed when `memory` changes. It is a string, not persisted.

## 4. Sync badge entity

### `SyncBadgeModel`

| Field | Type | Source |
| --- | --- | --- |
| `state` | `'idle' \| 'syncing' \| 'saved' \| 'offline' \| 'error'` | derived |
| `statusKey` | `LocaleKey` | derived |
| `errorKey` | `DriveErrorI18nKey \| null` | memory store |
| `noticeKey` | `DriveNoticeKey \| null` | memory store |
| `canConnect` | `boolean` | `driveSession === null` |

Derivation order:
1. `error` if `errorKey !== null`.
2. `offline` if `driveSession === null`.
3. `syncing` if `syncStatus === 'syncing' || isDirty`.
4. `saved` if `lastSyncedAt !== null && !isDirty`.
5. `idle` otherwise.

Load-vs-save error presentation:
- `memory === null && errorKey !== null` → load failure notice.
- `memory !== null && errorKey !== null` → save failure banner.

## 5. Second Brain Wiki entities

### `LedgerRow`

Derived from `ErrorLedgerEntry`:
| Field | Source |
| --- | --- |
| `id`, `pattern`, `correction`, `category`, `occurrences`, `status`, `last_seen` | the entry |
| `categoryKey` | `category.<category>` |
| `statusKey` | `wiki.ledger.status.active` or `wiki.ledger.status.resolved` |

Sorting:
1. `occurrences` descending.
2. `last_seen` descending.
3. `id` ascending.

The comparator is `compareLedgerEntries` exported from `src/services/promptBuilder.ts`. The wiki does **not** filter to `active` and does **not** cap at five.

### `CollocationRow`

Derived from `CollocationEntry`; stored order is preserved. Shows expression, meaning, and `wiki.collocations.status.<status>`.

### `ImportState`

```ts
type ImportState =
  | { status: 'idle' }
  | { status: 'reading' }
  | { status: 'confirm'; candidate: BackupValidation }
  | { status: 'applying' }
  | { status: 'success'; repaired: boolean }
  | { status: 'failed'; reason: 'invalid' | 'language_mismatch' | 'apply_failed' }
```

### `BackupValidation`

```ts
type BackupValidation =
  | {
      outcome: 'valid' | 'repaired'
      memory: CompAIMemory
      diagnostics: readonly Diagnostic[]
    }
  | {
      outcome: 'invalid' | 'language_mismatch'
      memory: null
      diagnostics: readonly Diagnostic[]
    }
```

Rules:
- `invalid` covers empty, non-JSON, non-object, missing `schema_version`, missing `language_config.target_language.code`, missing any of the six top-level fields, invalid version, future version, and invalid target code.
- `language_mismatch` covers a positively parsed target code that differs from the active language.
- `repaired` is allowed only for `repaired_field` and `dropped_entries`. `same_language_pair` and `ui_locale_fallback` are warnings and do not set `repaired`.

### `BackupDocument`

The serialized form: exactly `schema_version`, `language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, `collocations`. Import preserves the active record's `language_config` and replaces the other four fields.

## 6. Settings entities

### `SettingsDraft`

| Field | Type | Initial | Validation |
| --- | --- | --- | --- |
| `baseUrl` | `string` | store `llmConfig.baseUrl` | trimmed; `https:` or `http://localhost` / `http://127.0.0.1`; non-empty |
| `apiKey` | `string` | `''` | optional; never persisted |
| `model` | `string` | store `llmConfig.model` | trimmed; non-empty |
| `timeoutMs` | `string` | `String(store.llmConfig.timeoutMs)` | finite number > 0 |
| `googleClientId` | `string` | store `googleClientId` | optional; trimmed |

Validation errors:
- `settings.errors.baseUrl`, `settings.errors.model`, `settings.errors.timeout`, `settings.errors.googleClientId`, `settings.errors.protocol`.

On save:
- `setLlmConfig({ baseUrl, apiKey, model, timeoutMs })`
- `setGoogleClientId(googleClientId)`
- Success message `settings.saved` in a status region.
- No network request.

## 7. Existing store state consumed by the UI

### From `useMemoryStore`

`memory`, `origin`, `activeTargetLang`, `driveFileId`, `driveSession`, `syncStatus`, `lastSyncedAt`, `errorKey`, `noticeKey`, `diagnostics`, `isDirty`.

New actions:
- `setErrorStatus(id, status)`
- `removeError(id)`
- `replaceMemory(memory): Promise<void>`

### From `useSettingsStore`

`uiLocale`, `activeTargetLang`, `llmConfig`, `googleClientId`, `setUiLocale`, `setActiveTargetLang`, `setLlmConfig`, `setGoogleClientId`.

## 8. State transitions

### Startup

`idle → resolving → loading → loaded | load_failed | local_offline`

- `resolving`: validate persisted code or fall back to `en-US`.
- `loading`: `loadLanguageMemory` called once.
- `loaded`: memory non-null, active target persisted.
- `load_failed`: memory null, translated error, import still available.
- `local_offline`: no Drive session, cache/factory record, `syncStatus: 'offline'`.

### Studio send

`idle → sending → success → idle`

`idle → sending → failed → retry → sending → success/failed`

### Sync badge

`offline → syncing → saved`
`offline → syncing → error → retry → syncing → saved`
`saved → syncing (isDirty) → saved`

### Import

`idle → reading → confirm → applying → success | failed`

## 9. Invariants

- No view mutates `CompAIMemory`, `llmConfig`, or store state directly.
- No user-facing string is stored in a component, hook, service, or store.
- No API key, access token, prompt, or transcript is persisted in localStorage or a backup.
- Only one model request is in flight per view at a time.
- A stale response never mutates the current language's state.
- The import flow never replaces the record with a factory default unless the user explicitly chooses to reset, which is not part of this feature.
- The ledger comparator is shared with the prompt compiler; the prompt's active filter and five-entry cap are not.
