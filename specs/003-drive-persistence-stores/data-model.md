# Phase 1 Data Model — Feature 003

Every entity below is derived from `spec.md` and the plan's amendments (plan §12). Field names are the source of truth for `src/types/drive.ts`, `src/store/useSettingsStore.ts`, and `src/store/useMemoryStore.ts`.

## 1. Transport entities (`src/types/drive.ts`)

### DriveErrorInfo / DriveError

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `code` | `DriveErrorCode` | yes | One of five literals |
| `i18nKey` | `DriveErrorI18nKey` | yes | Fixed by `code` |
| `httpStatus` | `number` | no | Present only when a response carried a status |

`DriveError extends Error`, sets `name = 'DriveError'`, calls `super(i18nKey)`. It carries no `cause`, no body, no headers, no token, no file name.

Mapping, asserted by T1:

| `code` | `i18nKey` | Source condition |
| --- | --- | --- |
| `TOKEN_EXPIRED_401` | `drive.errors.tokenExpired` | HTTP 401 |
| `QUOTA_OR_RATE_429` | `drive.errors.quota` | HTTP 429 |
| `NETWORK_ERROR` | `drive.errors.network` | fetch rejection, abort |
| `DRIVE_API_ERROR` | `drive.errors.api` | any other non-success status, malformed success body, GIS callback error, consent denial |
| `GIS_NOT_LOADED` | `drive.errors.gisNotLoaded` | `globalThis.google?.accounts?.oauth2` absent |

### DriveResult\<T\>

`{ readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: DriveError }`. Every exported async operation resolves to this. Only programmer-input guards reject (with `TypeError`).

### DriveTokenInfo

| Field | Type | Validation |
| --- | --- | --- |
| `accessToken` | `string` | non-empty, from Google |
| `expiresAt` | `number` | epoch milliseconds; informational only, never compared |
| `scope` | `string` | granted scope as returned, defaulted to `DRIVE_SCOPE` |

### DriveMemoryFile

`extends LoadResult` (Feature 001), plus:

| Field | Type | Validation |
| --- | --- | --- |
| `fileId` | `string` | non-empty from the response |
| `modifiedTime` | `string` | ISO-8601 from the response |

Inherited: `memory: CompAIMemory`, `origin: 'stored' | 'factory'`, `diagnostics: readonly Diagnostic[]`.

### SaveMemoryResult

`{ fileId: string; modifiedTime: string }`, both required and non-empty.

### DriveSession

`{ accessToken: string }` only. The file identity lives in `MemoryStoreState.driveFileId` (plan §12 A6).

### PendingSnapshot (internal, not exported)

`{ language: string; fileId: string | null; memory: CompAIMemory }`. The language tag is what makes a late completion harmless.

## 2. Settings entities (`src/store/useSettingsStore.ts`)

### SettingsState

| Field | Type | Default | Validation on rehydrate |
| --- | --- | --- | --- |
| `uiLocale` | `'es' | 'en'` | `resolveUiLocale({ cached: null, browser, stored: null })` | must be a supported locale, else default |
| `activeTargetLang` | `string | null` | `null` | non-empty string, else `null` |
| `llmConfig.baseUrl` | `string` | `''` | string, else `''` |
| `llmConfig.apiKey` | `string` | `''` | **never persisted**; always `''` after reload |
| `llmConfig.model` | `string` | `''` | string, else `''` |
| `llmConfig.timeoutMs` | `number` | `30_000` | finite, `> 0`, else default |
| `googleClientId` | `string` | `''` | string, else `''`; persisted per A4 |

### PersistedSettings

Exactly `uiLocale`, `activeTargetLang`, `llmConfig: { baseUrl, model, timeoutMs }`, `googleClientId`. `apiKey` is absent by construction of `partialize`, not by redaction.

Envelope written by Zustand: `{ state: PersistedSettings, version: 1 }` under key `compai_settings_v1`.

Invalid-payload behaviour: a non-object, a missing `state`, or a wrong `version` all return the current defaults. A single invalid field is replaced while its valid siblings survive.

## 3. Memory entities (`src/store/useMemoryStore.ts`)

### MemoryStoreState

| Field | Type | Meaning |
| --- | --- | --- |
| `memory` | `CompAIMemory | null` | active record; `null` while loading or after a failed load with no cache |
| `origin` | `MemoryOrigin | null` | `'stored'`, `'factory'`, or `null` before a load |
| `activeTargetLang` | `string | null` | language that owns `memory` |
| `driveFileId` | `string | null` | single owner of the file identity |
| `driveSession` | `DriveSession | null` | token only; `null` in local mode |
| `syncStatus` | `SyncStatus` | five-state badge |
| `lastSyncedAt` | `string | null` | max of prior value and each successful `modifiedTime` |
| `errorKey` | `DriveErrorI18nKey | null` | last failure, cleared on a new attempt or a success |
| `noticeKey` | `DriveNoticeKey | null` | `localMode` or `cacheFallback`, else `null` |
| `diagnostics` | `readonly Diagnostic[]` | from the last load, unchanged from Feature 001 |
| `activeRequestId` | `number` | monotonic generation token |
| `isDirty` | `boolean` | a pending snapshot exists |

### SyncStatus transitions

```text
idle ──load──> syncing ──ok──> idle
                     └──fail──> error            (errorKey set; cache path may keep memory)
idle|saved|error ──change──> (isDirty = true) ──timer──> syncing ──ok──> saved
                                                        └──fail──> error
* ──disconnect──> offline
offline ──change──> offline                        (no write, isDirty stays true)
offline ──connect──> syncing ──ok──> saved
* ──reset──> idle
```

Rules:
- `syncing` is entered only by a load or a write actually starting.
- `saved` is reachable only from a successful write whose snapshot language still matches the active language.
- A late write for a previous language completes without touching `syncStatus`, `lastSyncedAt`, `driveFileId`, or `errorKey` of the current session.
- `error` never clears `memory` when the cache path supplied it; it does clear `memory` when no cache exists.

### Load sequence (generation token)

```text
n = activeRequestId
set({ activeRequestId: n + 1, activeTargetLang: L, memory: null, origin: null,
      driveFileId: null, lastSyncedAt: null, errorKey: null, noticeKey: null,
      diagnostics: [], syncStatus: 'syncing' })
await port.findOrCreateMemoryFile(token, L)
if (activeRequestId !== n + 1 || activeTargetLang !== L) -> discard
```

A discarded response changes nothing: not `memory`, not `syncStatus`, not `errorKey`.

### Connect / disconnect / reset

| Action | Preconditions | Effects |
| --- | --- | --- |
| `connectDrive(session)` | non-empty token | store token; if a language is loaded, find-or-create its file, adopt `fileId`, mark dirty, flush |
| `disconnectDrive()` | — | drop token, clear `driveFileId`, `syncStatus = 'offline'`; memory and pending snapshot survive |
| `reset()` | — | clear timer and pending snapshot, drop token, clear the active language's cache key, restore defaults |

## 4. Cache entity (`src/store/memoryCache.ts`)

Stored under `compai_cache_<langCode>.json`:

```json
{ "version": 1, "savedAt": "2026-12-11T10:00:00.000Z", "memory": { "...six fields...": "..." } }
```

| Condition on read | Result |
| --- | --- |
| absent key | `null` |
| `JSON.parse` throws | `null` |
| non-object, missing `memory` | `null` |
| `memory` fails `loadMemory` (corrupt, foreign language, future version) | `null`, and the load diagnostics from the attempt are ignored |
| valid | the `memory` value, adopted with `origin` from the `LoadResult` |

Every `getItem`, `setItem`, and `removeItem` call is wrapped: a storage exception is indistinguishable from an absent cache.

## 5. Invariants

| # | Invariant | Enforced by |
| --- | --- | --- |
| I1 | At most one Drive file id is known at a time | `driveFileId` is the only state field; `DriveSession` has no id |
| I2 | No memory field is written by a response whose language does not match the active one | generation + language comparison |
| I3 | `lastSyncedAt` never decreases | `laterOf(current, modifiedTime)` on ISO strings |
| I4 | At most one write in flight, at most one trailing write | `inFlight` + `trailing` |
| I5 | Local mode issues zero requests | every write path returns early without a session |
| I6 | `apiKey` and `accessToken` never appear in storage | `partialize` omits `apiKey`; the token lives in state/closure only and is never persisted |
| I7 | A found file is never written during discovery | `findOrCreateMemoryFile` has no write branch on the found path |
| I8 | Merging never mutates the input record | new arrays and new entries only |
| I9 | Every failure resolves as one of five codes | `DriveResult` on every exported async operation |
| I10 | No user-facing sentence lives in `src/services/` or `src/store/` | i18n keys only; `noLiteralAudit.test.ts` |
