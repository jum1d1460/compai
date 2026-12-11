# Contract: UI Composition and Component Ports

**Feature**: `004-bilingual-ui`
**Applies to**: `src/components/**`, `src/main.tsx`, `src/App.tsx`

This contract fixes the component boundaries, the injected ports, and the observable state transitions. It does not prescribe internal helper functions.

## 1. Component tree

```text
main.tsx
└── I18nextProvider
    └── AppShell
        ├── TopBar
        │   ├── LanguageSelector (target)
        │   ├── LanguageSelector (ui locale)
        │   ├── SyncBadge
        │   └── DriveConnectButton
        ├── AppNav
        ├── ShellNotice
        └── active view
            ├── WrittenStudioView
            │   ├── PedagogyBar
            │   ├── ConversationThread
            │   │   └── CorrectionCard[]
            │   ├── StudioBanner
            │   └── Composer
            ├── VoiceBridgeView
            │   ├── PromptPreview
            │   ├── CopyButton
            │   └── DebriefPanel
            │       └── SuggestionPreview
            ├── SecondBrainWikiView
            │   ├── LedgerTable
            │   ├── CollocationList
            │   └── BackupPanel
            └── SettingsView
                └── SettingsForm
```

Only `AppShell` selects the active view. `TopBar` and `AppNav` emit `onViewChange`. Views never unmount the shell.

## 2. Injected ports

```ts
import type { StoreApi, UseBoundStore } from 'zustand'
import type { MemoryStore } from '../store/useMemoryStore'
import type { SettingsStore } from '../store/useSettingsStore'
import type { DriveResult, DriveTokenInfo } from '../types/drive'
import type { LLMClient, LLMClientConfig } from '../types/llm'

export interface ClipboardPort {
  writeText(text: string): Promise<void>
}

export interface DownloadPort {
  (fileName: string, content: string): Promise<void>
}

export interface AppShellProps {
  readonly memoryStore?: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore?: UseBoundStore<StoreApi<SettingsStore>>
  readonly requestToken?: (clientId: string) => Promise<DriveResult<DriveTokenInfo>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
  readonly clipboard?: ClipboardPort
  readonly downloadBackup?: DownloadPort
  readonly now?: () => Date
}
```

Defaults:
- `memoryStore` → singleton `useMemoryStore`
- `settingsStore` → singleton `useSettingsStore`
- `requestToken` → `requestDriveAccessToken`
- `createClient` → `createLLMClient`
- `clipboard` → `{ writeText: (text) => navigator.clipboard.writeText(text) }`
- `downloadBackup` → `downloadTextFile` from `src/services/downloadTextFile.ts`
- `now` → `() => new Date()`

Every port is optional so tests inject fakes and production uses the real adapter. Views receive the same ports as props from `AppShell`; they do not create their own.

## 3. Shell and top bar

### `AppShell`

Responsibilities:
1. Resolve the startup target language (R5).
2. Guard the initial `loadLanguageMemory` call.
3. Persist the resolved target language after a successful load.
4. Own the active `ViewId`.
5. Own the Written Studio thread and the Voice debrief state so a tab switch preserves them.
6. Render global notices for invalid persisted language, load diagnostics, and Drive notices.

### `TopBar`

```ts
interface TopBarProps {
  readonly view: ViewId
  readonly onViewChange: (view: ViewId) => void
  readonly targetLanguage: string
  readonly targetOptions: readonly LanguageOption[]
  readonly onTargetLanguageChange: (code: string) => void
  readonly uiLocale: UILocale
  readonly onUiLocaleChange: (locale: UILocale) => void
  readonly sync: SyncBadgeModel
  readonly onConnectDrive: () => void
  readonly connecting: boolean
  readonly onOpenSettings: () => void
}
```

`LanguageOption` is `{ code: string; label: string }`, built from `LANGUAGE_PRESETS` plus a custom option.

Behavior:
- Target selection calls `onTargetLanguageChange`; the shell validates, clears the studio transcript, and calls `loadLanguageMemory`.
- UI locale selection calls `onUiLocaleChange`; the shell persists and calls `i18n.changeLanguage`.
- The Drive button is disabled while `connecting` or while a token request is in flight.
- The sync badge is an `aria-live="polite"` status.

### `AppNav`

Uses `role="tablist"` with four `role="tab"` buttons. Roving tabindex:
- ArrowRight/ArrowLeft move focus and selection.
- Home/End jump to the first/last tab.
- Each tab has `aria-controls` pointing at the active panel id.
- The active panel has `role="tabpanel"` and `aria-labelledby`.

## 4. Written Studio

```ts
interface WrittenStudioViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly thread: StudioThreadController
}
```

`StudioThreadController` is owned by `AppShell`:
```ts
interface StudioThreadController {
  readonly turns: readonly StudioTurn[]
  readonly request: StudioRequestState
  readonly composer: string
  readonly setComposer: (value: string) => void
  readonly send: () => Promise<void>
  readonly retry: () => Promise<void>
  readonly selectPedagogy: (patch: PedagogyConfigPatch) => Promise<void>
  readonly commitDomain: (value: string) => Promise<void>
  readonly reset: () => void
}
```

Send flow:
1. Trim composer. If empty, return.
2. Read `settings.llmConfig` from the current store state (not a captured value).
3. Check `baseUrl`, `model`, and `timeoutMs`; if invalid, set a configuration banner and return without a request.
4. `createLLMClient(config)`.
5. `buildWrittenStudioPrompt(memory)`.
6. Append the learner turn optimistically; clear composer; set `sending`.
7. Send `messages = [system, ...last 20 turns, learner]`.
8. On success: append compa turn with `reply` and corrections; `applyTurnUpdates(memory_updates)` once; set `idle`.
9. On failure: keep the learner turn; set `failed` with the typed error and the retry action; do not restore the composer.
10. Discard the result if `requestId` or language changed.

Correction rendering:
- Group by tier in `grammar`, `naturalness`, `domain_precision` order.
- Within a tier, preserve model order.
- Each card shows original, corrected, translated tier label, a text marker, and the explanation verbatim.
- `studio.corrections.empty` when the array is empty.

## 5. Voice Bridge

```ts
interface VoiceBridgeViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly clipboard: ClipboardPort
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly debrief: DebriefController
}
```

```ts
interface DebriefController {
  readonly transcript: string
  readonly setTranscript: (value: string) => void
  readonly state: DebriefState
  readonly analyze: () => Promise<void>
  readonly apply: () => void
  readonly reset: () => void
}
```

Behavior:
- Prompt preview is `buildVoiceBridgePrompt(memory)`; it recomputes on memory change.
- Copy sets `copyState = 'copied'` and starts one 2,000 ms reset timer.
- Copy failure sets `'failed'`; the prompt remains selectable.
- Analyze is disabled for an empty trimmed transcript or no memory.
- Analyze calls `buildVoiceDebriefPrompt(memory, transcript)` and `completeJSON` with `isMemoryUpdates`.
- Success shows the preview; Apply calls `applyTurnUpdates` once and clears the transcript/preview.
- A language switch resets the controller and discards a stale result.

## 6. Second Brain Wiki

```ts
interface SecondBrainWikiViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly downloadBackup: DownloadPort
  readonly now: () => Date
}
```

Behavior:
- Ledger rows use `compareLedgerEntries` from `promptBuilder`, without the active filter or the five-entry cap.
- Mark mastered calls `setErrorStatus(id, 'resolved')`; reactivate calls `setErrorStatus(id, 'active')`.
- Delete opens `ConfirmInline`; confirm calls `removeError(id)`.
- Export calls `serializeMemoryForDrive(memory)` and `downloadBackup(memoryFileName(lang), content)`.
- Import uses `validateBackup(raw, { langCode, uiLocale, nativeLanguage, today })`; it shows a confirmation only for `valid` or `repaired`.
- On confirm, `replaceMemory(importedMemory)`; if the store has a session but no file id, the store performs discovery first.
- Import is available when `activeTargetLang` is set, even if `memory` is null.
- Export is disabled when `memory` is null.

## 7. Settings

```ts
interface SettingsViewProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
}
```

Behavior:
- The form holds a `SettingsDraft` in local state.
- `apiKey` starts empty; `type="password"`; `autoComplete="off"`.
- Save validates the draft. A failure focuses the first invalid field and does not call the store.
- Save calls `setLlmConfig` and `setGoogleClientId` only. No network request.
- A successful save shows `settings.saved` in a status region.
- The API-key help text says the key stays in memory for this page and is cleared on reload.

## 8. Error and retry policy

`src/services/llmRetry.ts`:
```ts
export type LLMAction = 'settings' | 'retry' | 'retry-or-settings'
export function isRetryableLLMError(error: LLMError): boolean
export function llmErrorAction(error: LLMError): LLMAction
```

Mapping:
| Condition | Key | Action |
| --- | --- | --- |
| `AUTH_ERROR` | `llm.errors.auth` | `settings` |
| `RATE_LIMIT` | `llm.errors.rateLimit` | `retry` |
| `TIMEOUT_ERROR` | `llm.errors.timeout` | `retry` |
| `INVALID_LLM_JSON` | `llm.errors.invalidJson` | `retry` |
| `NETWORK_ERROR`, no status or 5xx | `llm.errors.network` | `retry` |
| `NETWORK_ERROR`, 400–499 except 408/429 | `studio.errors.configRejected` | `settings` |
| Empty `baseUrl`/`model` | `studio.config.incomplete` | `settings` |
| Empty `apiKey` | `studio.config.apiKeyMissing` | `settings` (send still allowed) |

No raw HTTP status, provider body, key, URL, or token is rendered.

## 9. Sync badge

```ts
interface SyncBadgeModel {
  readonly state: 'idle' | 'syncing' | 'saved' | 'offline' | 'error'
  readonly statusKey: LocaleKey
  readonly errorKey: DriveErrorI18nKey | null
  readonly noticeKey: DriveNoticeKey | null
  readonly canConnect: boolean
}
```

Derivation:
1. `error` if `errorKey !== null`.
2. `offline` if `driveSession === null`.
3. `syncing` if `syncStatus === 'syncing' || isDirty`.
4. `saved` if `lastSyncedAt !== null && !isDirty`.
5. `idle` otherwise.

The badge uses `role="status"` and `aria-live="polite"`. A load failure (`memory === null`) renders a load notice; a save failure (`memory !== null`) renders `drive.status.error`.

## 10. Accessibility invariants

- Every interactive control has a visible label or an `aria-label` from the dictionary.
- Icon-only buttons use `lucide-react` icons with `aria-hidden` and a translated `aria-label`.
- All status, copy, save, import, and error feedback is announced through a live/status region.
- Tier and status labels include text, not only color.
- Inline confirmations trap focus and restore it to the invoking control.
- No native `window.confirm`, `alert`, or `prompt`.
- Focus order follows DOM order; tab panels are reachable with the keyboard.

## 11. Responsive invariants

- Below `md` (768 px): single column; navigation is a horizontally scrollable tab strip; the composer is full width.
- `md`–`lg`: two-column Studio (thread + composer) is allowed; Wiki table becomes stacked cards.
- `lg` and above (1280 px): top navigation, two-column Studio, and a ledger table.
- No fixed pixel width on the root; `max-w-6xl` and horizontal padding.
- Primary actions remain visible at 375 px.

## 12. Prohibited patterns

- Reading `useMemoryStore.getState()` inside render to derive props that never update.
- Creating an LLM client at mount and reusing it after a settings change.
- Writing user-facing strings in JSX, `aria-label`, `title`, `placeholder`, or `alt`.
- Writing to `CompAIMemory` or `llmConfig` outside the store actions.
- Catching an error and rendering `error.message` for a typed `LLMError` or `DriveError`.
- Auto-applying debrief suggestions without the preview step.
- Replacing the whole memory on import without preserving `language_config`.
