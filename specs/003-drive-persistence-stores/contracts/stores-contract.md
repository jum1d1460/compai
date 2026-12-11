# Contract: Zustand Stores & Cache Port

Three modules, one direction of dependency: `useMemoryStore` → `memoryCache` → `localStorage`. `useSettingsStore` imports nothing from the memory store. No store imports React.

## A. Settings store — `src/store/useSettingsStore.ts`

```ts
export const SETTINGS_STORAGE_KEY = 'compai_settings_v1'
export const SETTINGS_STORAGE_VERSION = 1
export const DEFAULT_LLM_TIMEOUT_MS = 30_000
export const DEFAULT_LLM_CONFIG: LLMClientConfig   // baseUrl '', apiKey '', model '', timeoutMs 30_000

export interface SettingsState {
  readonly uiLocale: UILocale
  readonly activeTargetLang: string | null
  readonly llmConfig: LLMClientConfig
  readonly googleClientId: string
}

export interface SettingsActions {
  setUiLocale(locale: UILocale): void
  setActiveTargetLang(langCode: string): void
  setLlmConfig(patch: Partial<LLMClientConfig>): void
  setGoogleClientId(clientId: string): void
  resetSettings(): void
}

export const useSettingsStore: UseBoundStore<StoreApi<SettingsState & SettingsActions>>
```

| Action | Contract |
| --- | --- |
| `setUiLocale` | accepts only `'es' | 'en'`; any other value is ignored, never coerced; does not touch memory or Drive |
| `setActiveTargetLang` | stores the string as given; empty string clears to `null`; does not load memory |
| `setLlmConfig` | shallow merge over the current `llmConfig`; omitted keys keep their values; `apiKey` may be set in memory and is never persisted |
| `setGoogleClientId` | stores in memory and persists (A4); empty string clears |
| `resetSettings` | restores every default, clears `apiKey` and `googleClientId` in memory, and rewrites the persisted payload to the defaults |

Persistence:

```ts
persist(init, {
  name: 'compai_settings_v1',
  version: 1,
  storage: createJSONStorage(() => localStorage),
  partialize: (s) => ({ uiLocale: s.uiLocale, activeTargetLang: s.activeTargetLang,
                        llmConfig: { baseUrl, model, timeoutMs }, googleClientId: s.googleClientId }),
  merge: (persisted, current) => sanitizeSettings(persisted, current),
})
```

`sanitizeSettings(persisted: unknown, current): SettingsState` never throws. Non-object → `current`. Each field validated independently; invalid fields fall back to their default while valid siblings survive. Hydration performs no write, so a corrupted payload is left in place until the next explicit action (FR-028).

Defaults are resolved once at creation with `resolveUiLocale({ cached: null, browser: navigator.languages, stored: null })`. The store's own persisted value is not an input to its own default.

## B. Cache port — `src/store/memoryCache.ts`

```ts
export interface MemoryCachePort {
  read(langCode: string): unknown
  write(langCode: string, memory: CompAIMemory): void
  clear(langCode: string): void
}

export function createLocalStorageCache(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
): MemoryCachePort
```

| Method | Contract |
| --- | --- |
| `read` | returns the stored `memory` value, or `null` for absent/corrupt; never throws |
| `write` | writes `{ version: 1, savedAt: ISO, memory }` under `compai_cache_<lang>.json`; swallows quota/security errors |
| `clear` | removes that language's key; swallows errors |

Key names are per language and never composed, merged, or enumerated. `write` does not validate: the store only writes a record it has already validated.

## C. Memory store — `src/store/useMemoryStore.ts`

```ts
export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error' | 'offline'
export type DriveNoticeKey = 'drive.notices.localMode' | 'drive.notices.cacheFallback'

export interface MemoryStoreDeps {
  readonly drive: MemoryDrivePort
  readonly createMemory?: MemoryFactory
  readonly now?: () => string
  readonly debounceMs?: number
  readonly cache?: MemoryCachePort
  readonly onLanguageLoaded?: (langCode: string) => void
}

export function createMemoryStore(deps: MemoryStoreDeps): UseBoundStore<StoreApi<MemoryStore>>
export const useMemoryStore: UseBoundStore<StoreApi<MemoryStore>>  // app instance
```

Defaults inside the factory: `createMemory = createDefaultMemory(…).memory`, `now = () => new Date().toISOString().slice(0, 10)`, `debounceMs = 1_500`, `cache = createLocalStorageCache()`, `onLanguageLoaded = () => {}`.

Invalid configuration: non-finite, negative, or non-number `debounceMs` → `TypeError` containing `invalid_memory_store_config` at creation (FR-043).

### Actions

| Action | Pre | Post |
| --- | --- | --- |
| `loadLanguageMemory(lang, {force})` | empty/non-string lang → `TypeError invalid_target_language_code`, no state change, no request | see load flow below |
| `applyTurnUpdates(updates)` | — | no-op when nothing effective; otherwise new memory, `isDirty`, cache write, one scheduled sync |
| `updatePedagogyConfig(patch)` | invalid key or value → `TypeError invalid_pedagogy_patch`, no state change | patched memory, `isDirty`, cache write, one scheduled sync |
| `flushPendingSync()` | — | clears timer, awaits any in-flight write, issues at most one write for the pending snapshot; local mode keeps it |
| `retrySync()` | — | re-issues the retained snapshot exactly once; no-op when nothing is pending |
| `connectDrive(session)` | blank token → `TypeError invalid_token` | stores token; materialises the language file; marks dirty and flushes (A7) |
| `disconnectDrive()` | — | token dropped, `driveFileId` cleared, status `offline`, memory kept |
| `reset()` | — | timer cleared, token dropped, active language cache cleared, defaults restored |

### Load flow

1. Same language already loaded and `force` is not set → resolve without a request.
2. `await flushPendingSync()` so the previous language's snapshot is not lost.
3. Increment `activeRequestId`; clear `memory`, `origin`, `driveFileId`, `lastSyncedAt`, `errorKey`, `noticeKey`, `diagnostics`; set `syncStatus: 'syncing'`.
4. No session → cache read → validation → adopt with `'offline'` + `cacheFallback`, or factory record with `'offline'` + `localMode`. Zero requests.
5. Session → `drive.findOrCreateMemoryFile`. On success adopt `memory`, `origin`, `diagnostics`, `driveFileId`, `lastSyncedAt = modifiedTime`, `syncStatus: 'idle'`, write the cache, call `onLanguageLoaded(lang)`.
6. On failure: `NETWORK_ERROR` or `QUOTA_OR_RATE_429` → cache fallback if present, else empty, with `syncStatus: 'error'` and `errorKey`. Every other code → `memory: null`, `syncStatus: 'error'`, `errorKey`, no fallback.
7. Every response is applied only if `activeRequestId` and `activeTargetLang` still match; otherwise discarded silently.

### Merge contract

Comparison key: category plus `pattern.trim().toLowerCase()`, or `expression.trim().toLowerCase()`. No locale-specific folding: `Straße` and `STRASSE` stay distinct, `Make a photo` and `  make a photo  ` match.

- Matching ledger entry: keeps `id`, `occurrences += count in batch`, `last_seen = now()`, latest non-empty correction, `status = 'active'`.
- New ledger entry: `occurrences = count in batch`, `status = 'active'`, deterministic id, `last_seen = now()`.
- Matching collocation: unchanged, no new entry.
- New collocation: `status = 'learning'`, suggested expression and meaning, deterministic id.
- Normalized key empty → suggestion dropped, no entry.
- Identifiers: `err_<slug>` / `col_<slug>`, slug from the normalized key, suffix `_2`, `_3` while taken.
- Batch processed in sorted key order, so counts and identifiers do not depend on suggestion order.
- The input `CompAIMemory` is never mutated; no field outside `error_ledger` and `collocations` changes.

### Write lifecycle

- `scheduleSync` replaces the pending snapshot with the latest one and restarts the debounce timer. One write per window.
- `runWrite` returns early when a write is in flight, setting `trailing = true`. After the in-flight write settles, exactly one trailing write may start.
- `lastSyncedAt` is the max of its current value and the response's `modifiedTime`, compared as ISO strings; never derived from the local clock.
- A completion whose snapshot language differs from `activeTargetLang` updates no visible field.
- A failed write retains the snapshot; `retrySync` sends it again.

## D. Test seams

| Seam | Type | Used for |
| --- | --- | --- |
| `drive` | `MemoryDrivePort` | every scripted Drive outcome, call recording |
| `createMemory` | `MemoryFactory` | deterministic factory records |
| `now` | `() => string` | `last_seen`, `today` |
| `debounceMs` | `number` | `0` with fake timers, or a known window |
| `cache` | `MemoryCachePort` | in-memory cache spy, storage-failure simulation |
| `onLanguageLoaded` | `(lang) => void` | asserting publication without importing the settings singleton |

`createMemoryStore` performs no I/O and reads no clock at construction time.
