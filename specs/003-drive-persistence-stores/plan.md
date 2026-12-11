# Implementation Plan: Google Drive Isolated Persistence & Zustand State Stores

**Branch**: `003-drive-persistence-stores` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-drive-persistence-stores/spec.md`, plus the requester brief that adds `GIS_NOT_LOADED`, the storage key `compai_settings_v1`, a `localStorage` offline cache, and persisted `googleClientId`. Section 12 records every divergence and the spec amendment each one requires.

## Summary

Ship four decoupled modules over Features 001 and 002, with no new runtime dependency:

1. `src/types/drive.ts` — `DriveResult<T>`, a five-code `DriveErrorCode` union, `DriveError`, multipart-independent request/result types. All fields `readonly`; the class mirrors the existing `LLMError` construction pattern because `erasableSyntaxOnly` forbids parameter properties.
2. `src/services/googleIdentity.ts` — the Google Identity Services wrapper alone: `requestDriveAccessToken(clientId, deps?)` returns `DriveResult<DriveTokenInfo>` and never rejects for an expected condition. It does **not** inject a `<script>` tag; a missing or blocked GIS script is exactly the `GIS_NOT_LOADED` condition the brief asks for.
3. `src/services/googleDrive.ts` — REST v3 operations over `drive/v3/files` and `upload/drive/v3/files` (`uploadType=multipart`), `memoryFileName`, the six-field `serializeMemoryForDrive`, and the error mapper. Every downloaded or freshly built payload passes through Feature 001's `loadMemory` before it is returned.
4. `src/store/useSettingsStore.ts`, `src/store/memoryCache.ts`, `src/store/useMemoryStore.ts` — a persisted, secret-free settings store; a language-isolated `localStorage` cache; and a memory store with `activeRequestId` generation tokens, debounced serialized writes, immutable ledger/collocation merging, and a cache fallback that is only entered on a transport-class failure.
5. i18n parity — 12 new `drive.*` keys in both dictionaries, `LOCALE_KEYS` extended, and the existing `i18n-types.test.ts` union updated as a planned edit (not a weakened assertion).

Every task follows RED → GREEN → REFACTOR and ends at `pnpm test:run` + `pnpm tsc` + `pnpm oxlint`.

## Technical Context

**Language/Version**: TypeScript `~7.0.2`, `strict: true`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. React 19.3.1 is present but **not imported** by types, services, or stores.

**Primary Dependencies**: none added. Native `fetch`, `AbortController`, `JSON.parse`, `crypto.randomUUID` (guarded), `localStorage`. Zustand 5.1.0 for both stores and its `persist` middleware. `i18next` 27.2.11 only for key typing.

**Storage**:
- Google Drive: one JSON file per language, `compai_memory_<langCode>.json`.
- `localStorage` key `compai_settings_v1` (versioned envelope) for settings.
- `localStorage` key `compai_cache_<langCode>.json` for the offline cache (one key per language, never merged).
- No other persistence. Access tokens live in a closure, never in storage.

**Testing**: Vitest 5.1.2 + jsdom 31.0.1, existing `src/test/setup.ts`. `vi.useFakeTimers()` for debounce, `vi.stubGlobal('fetch', …)` for REST, `globalThis.google` assignment for GIS. No test touches the network or a real Google account.

**Target Platform**: Browser SPA built by Vite. `navigator.languages`, `localStorage`, and `crypto` are the only host APIs used.

**Project Type**: Single-project SPA (`src/`), tests colocated under `src/test/`.

**Performance Goals**:
- Discovery is one list call plus at most one media download; create is one multipart upload.
- Merge is O(n log n) in batch size and O(m) in existing entries (two map lookups per entry), no nested scans.
- The cache write is one `JSON.stringify` per effective change; typical ledger under 1,000 entries stays far below 1 ms.
- Zero import-time work: no clock read, no storage read, no `fetch` at module scope.

**Constraints**:
- No `any` in `src/`. Boundary casts are limited to the GIS global and to test doubles.
- `DriveError.message === i18nKey` with no provider body, token, key, client id, or foreign file name.
- No literal user-facing sentence may appear in `src/services/` or `src/store/`; `noLiteralAudit.test.ts` globs both directories and will fail.
- Language codes are validated against `/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/` before any URL is built.
- The adapter never compares the local clock to token expiry (FR-005); expiry is recorded for diagnostics only.
- Local mode and cache fallback never issue a request.

**Scale/Scope**: 1 new type module, 2 new service modules, 3 new store modules (2 stores + 1 cache), 12 i18n keys, 1 updated key union, 2 updated test files, ~40 acceptance and edge cases from the spec plus 6 brief-driven additions.

**NEEDS CLARIFICATION**: none. The four brief-vs-spec divergences are resolved in section 12 with explicit amendments; the six spec defects found by the Stage 5 review are recorded with interim positions.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Evidence |
| --- | --- | --- |
| I. Zero-backend client-side | PASS | The browser calls Google APIs directly with a user-supplied client id and an in-memory token. No proxy, no server, no embedded secret. The cache is a browser-local copy; Drive remains the canonical store. |
| II. Language and model agnosticism | PASS | No language literal in services or stores: every label comes from `resolvePreset`, every message from a `drive.*` key. No vendor name. Parity test covers all 12 new keys. |
| III. Spec-driven development | CONDITIONAL PASS | `spec.md` exists and passed a cold audit (Stage 5 report: `zoom_out_report.md`). The brief requires four spec amendments listed in section 12; they **must** land in `spec.md` before the matching RED step. |
| IV. Test-first engineering | PASS | Every task names its test file and its spec clause. All boundaries are injectable: `fetchImpl`, `googleIdentity`, `cache`, `now`, `debounceMs`. |
| V. Verification gate | PASS (with R0) | `pnpm test:run`, `pnpm tsc`, `pnpm oxlint`. R0 lists the two pre-existing files that this feature must edit, so no gate is reported clean by accident. |
| Technology stack | PASS | `pnpm` only, no dependency added, pinned majors untouched. Zustand 5 `persist` is used, not a competing store library. |
| Second Brain persistence | PASS | Exactly one file per language, exact name, no enumeration of other languages, corruption falls back to the factory instead of throwing. |
| Prompt compiler purity | PASS | No prompt code is touched. `src/services/promptBuilder.ts` keeps zero I/O. |
| Product voice and register | PASS | The 12 new strings are written in the informal peer register in both locales (drafts in `contracts/i18n-contract.md`); tone never weakens the correction policy, which stays memory-driven. |
| Directory boundaries | PASS | `src/types/`, `src/services/`, `src/store/`, `src/locales/`, `src/test/`. No React import in services or stores. |

### Prerequisite R0 — repository state this feature must edit

1. `src/test/i18n-types.test.ts` pins the `LocaleKey` union and asserts `LOCALE_KEYS` has length **16**, and `src/test/quickstart.test.ts` (S9, Feature 002) asserts the same length. Adding 12 keys makes both fail by construction until the unions and the lengths are extended to **28**. That is a planned edit; neither assertion is weakened.
2. `src/config/defaultMemory.ts` keeps `DEFAULT_NATIVE_LANGUAGE` private. The Drive adapter needs the same default to build a `LoadContext`, so T2 exports it. No second literal is introduced.
3. `src/test/noLiteralAudit.test.ts` scans `src/{components,services,store}/**/*.{ts,tsx}` as raw text. The new service and store files must therefore contain no shipped sentence.
4. `package.json` still installs `vite ^8.4.0` against the constitution's Vite 6. This feature does not change it and must not claim the drift is fixed.
5. `pnpm tsc` is `tsc -b --noEmit`; run it from the repository root.

CONSTITUTION GATE: **CONDITIONAL PASS** — the only condition is the spec amendment set in section 12, which is a documentation prerequisite, not a design exception. No Complexity Tracking entry is required for the design itself.

**Post-design re-check (after Phase 1)**: unchanged. The design adds no dependency, no server component, no hardcoded copy, and no React import outside components. The two boundaries that could have violated a principle were resolved in their favour: the cache is a browser-local copy with Drive still canonical (Principle I and Second Brain Persistence), and `onLanguageLoaded` keeps the store factory free of the settings singleton (Principle IV testability). Section 12 A1–A4 remain the only open condition, and they are spec-text edits, not design changes.

## Project Structure

### Documentation (this feature)

```text
specs/003-drive-persistence-stores/
├── plan.md                      # This file
├── spec.md                      # Input (reviewed)
├── research.md                  # Phase 0 output
├── data-model.md                # Phase 1 output
├── quickstart.md                # Phase 1 output
├── contracts/
│   ├── drive-contract.md        # GIS + REST v3 + multipart wire contract
│   ├── stores-contract.md       # settings store, memory store, cache port
│   └── i18n-contract.md         # exact keys plus es/en copy
└── tasks.md                     # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
src/
├── config/
│   └── defaultMemory.ts         # EDIT: export DEFAULT_NATIVE_LANGUAGE
├── locales/
│   ├── en.json                  # EDIT: add drive.* block
│   └── es.json                  # EDIT: add drive.* block
├── services/
│   ├── googleIdentity.ts        # NEW: GIS wrapper, GIS_NOT_LOADED
│   ├── googleDrive.ts           # NEW: REST v3, multipart, error mapper
│   └── memoryValidator.ts       # REUSE: loadMemory, normalizeMemory
├── store/
│   ├── useSettingsStore.ts      # NEW: persisted settings
│   ├── memoryCache.ts           # NEW: compai_cache_<lang>.json port
│   └── useMemoryStore.ts        # NEW: memory state machine
├── types/
│   ├── drive.ts                 # NEW: DriveResult, DriveError, tokens
│   └── i18n.ts                  # EDIT: 12 new keys
└── test/
    ├── fixtures/storeHarness.ts # NEW: reset helpers + fake Drive port
    ├── googleIdentity.test.ts   # NEW
    ├── googleDrive.test.ts      # NEW
    ├── useSettingsStore.test.ts # NEW
    ├── memoryCache.test.ts      # NEW
    ├── useMemoryStore.test.ts   # NEW
    ├── driveI18n.test.ts        # NEW
    └── i18n-types.test.ts       # EDIT: union + length 16 → 28
```

**Structure Decision**: single-project SPA. GIS and Drive REST are split into two service modules because they have different failure modes (script availability versus HTTP), different test seams (`globalThis.google` versus `fetch`), and no shared helper beyond error construction. Both stores live under `src/store/` per the constitution; the cache is a store-layer adapter so `src/services/` stays transport-only.

## Phase 0: Research

Output: [research.md](./research.md). Decisions resolved there:

| ID | Unknown | Decision |
| --- | --- | --- |
| R1 | GIS integration shape | No script injection. Read `globalThis.google?.accounts?.oauth2`; absent means `GIS_NOT_LOADED`. The app ships the `<script>` tag. |
| R2 | Token client lifetime | One `initTokenClient` per request, resolved by the callback. No module-level client, no refresh, no timer. |
| R3 | Multipart body construction | Hand-built `multipart/related` with an injectable boundary; exactly two parts, CRLF line endings, metadata part never carries `name` on update. |
| R4 | Deterministic duplicate selection | Server `orderBy=modifiedTime desc` plus a client-side sort on `(modifiedTime desc, id asc)`; server order is never trusted. |
| R5 | Validation reuse | `loadMemory(raw, ctx)` for downloads and for the exact bytes about to be uploaded; `origin` is overridden to `factory` only on the create path. |
| R6 | Error taxonomy | Five codes; `GIS_NOT_LOADED` added; `DriveError.message === i18nKey`; provider bodies are never read. |
| R7 | Store concurrency | Monotonic `activeRequestId` plus a language comparison; both must match on resolve. |
| R8 | Write serialization | One in-flight write, one trailing flag; `flushPendingSync` awaits the in-flight promise, then drains the pending snapshot. |
| R9 | Cache policy | Read-through fallback on `NETWORK_ERROR` and `QUOTA_OR_RATE_429` only; written on every effective change and after a successful load or save; never the write target. |
| R10 | Persist shape | Zustand `persist` with `partialize` for the allow-list and `merge` for per-field sanitization; no `onRehydrateStorage` writes. |
| R11 | Store test isolation | `createMemoryStore(deps)` per test; module-singleton reset helper only for `useSettingsStore`. |
| R12 | Merge determinism | Group suggestions by normalized key, sort the key groups, count within group; identifiers are slug plus collision suffix in sorted order. |
| R13 | i18n scope | 12 keys, both dictionaries, `LOCALE_KEYS` extended; no copy in code. |
| R14 | Cache staleness | Cache is tagged `{ version, savedAt, memory }` and re-validated through `loadMemory`; a foreign-language or corrupt cache is treated as absent. |

## Phase 1: Design

Outputs: [data-model.md](./data-model.md), [contracts/drive-contract.md](./contracts/drive-contract.md), [contracts/stores-contract.md](./contracts/stores-contract.md), [contracts/i18n-contract.md](./contracts/i18n-contract.md), [quickstart.md](./quickstart.md).

### 7.0 Type contracts — `src/types/drive.ts`

One file, imports only from `./memory`. Real implementations, no ambient `declare`, all fields `readonly`.

```ts
import type { CompAIMemory, LanguageRef, LoadResult, UILocale } from './memory'

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file' as const
export const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files' as const
export const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files' as const

export type DriveErrorCode =
  | 'TOKEN_EXPIRED_401'
  | 'QUOTA_OR_RATE_429'
  | 'NETWORK_ERROR'
  | 'DRIVE_API_ERROR'
  | 'GIS_NOT_LOADED'

export type DriveErrorI18nKey =
  | 'drive.errors.tokenExpired'
  | 'drive.errors.quota'
  | 'drive.errors.network'
  | 'drive.errors.api'
  | 'drive.errors.gisNotLoaded'

export interface DriveErrorInfo {
  readonly code: DriveErrorCode
  readonly i18nKey: DriveErrorI18nKey
  readonly httpStatus?: number
}

export class DriveError extends Error implements DriveErrorInfo {
  readonly code: DriveErrorCode
  readonly i18nKey: DriveErrorI18nKey
  readonly httpStatus?: number

  constructor(info: DriveErrorInfo) {
    super(info.i18nKey)
    this.name = 'DriveError'
    this.code = info.code
    this.i18nKey = info.i18nKey
    this.httpStatus = info.httpStatus
  }
}

export type DriveResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: DriveError }

export interface DriveTokenInfo {
  readonly accessToken: string
  readonly expiresAt: number
  readonly scope: string
}

export interface GoogleTokenRequest {
  readonly clientId: string
  readonly scope: string
}

export interface GoogleTokenResponse {
  readonly access_token: string
  readonly expires_in: number
  readonly scope: string
}

export interface GoogleIdentityBoundary {
  requestAccessToken(request: GoogleTokenRequest): Promise<GoogleTokenResponse>
}

export interface DriveDeps {
  readonly fetchImpl?: typeof fetch
  readonly googleIdentity?: GoogleIdentityBoundary
  readonly now?: () => Date
  readonly newBoundary?: () => string
}

export interface DriveMemoryOptions {
  readonly uiLocale?: UILocale
  readonly nativeLanguage?: LanguageRef
  readonly folderId?: string
  readonly today?: string
}

export interface DriveMemoryFile extends LoadResult {
  readonly fileId: string
  readonly modifiedTime: string
}

export interface SaveMemoryResult {
  readonly fileId: string
  readonly modifiedTime: string
}

export type MemoryFactory = (
  langCode: string,
  options?: { readonly uiLocale?: UILocale; readonly nativeLanguage?: LanguageRef },
) => CompAIMemory
```

Deliberate differences from the spec's Type Contracts block, all recorded in section 12:
- Fifth code `GIS_NOT_LOADED` (brief).
- `DriveMemoryFile extends LoadResult`, so `memory`, `origin`, and `diagnostics` are not restated and cannot drift.
- `DriveDeps.now` returns `Date` and is used only to derive `today`; `expiresAt` is recorded but never compared (FR-005).
- `MemoryFactory` takes the same options as `createDefaultMemory`, so a factory cannot silently lose `uiLocale`.
- `scope` is `string`, not the literal type: the granted scope is data from Google, and narrowing it would force a cast at the boundary.

### 7.1 Identity wrapper — `src/services/googleIdentity.ts`

```ts
import {
  DRIVE_SCOPE,
  DriveError,
  type DriveDeps,
  type DriveResult,
  type DriveTokenInfo,
} from '../types/drive'

export interface GisTokenResponse {
  readonly access_token?: string
  readonly expires_in?: number | string
  readonly scope?: string
  readonly error?: string
}

export interface GisTokenClient { requestAccessToken(): void }

export interface GisTokenClientConfig {
  readonly client_id: string
  readonly scope: string
  readonly callback: (response: GisTokenResponse) => void
}

export interface GisOAuth2 { initTokenClient(config: GisTokenClientConfig): GisTokenClient }

export interface GoogleGlobal {
  readonly accounts?: { readonly oauth2?: GisOAuth2 }
}

export function readGoogleGlobal(): GoogleGlobal | null

export async function requestDriveAccessToken(
  clientId: string,
  deps?: Pick<DriveDeps, 'googleIdentity' | 'now'>,
): Promise<DriveResult<DriveTokenInfo>>
```

Behaviour, in order:

1. `clientId` must be a string with a non-empty trimmed value, else throw `TypeError('invalid_google_client_id: expected a non-empty client id')`. This happens before any global read. Because the function is `async`, the throw surfaces as a rejection, which is what FR-002 means by "throw".
2. If `deps.googleIdentity` exists, use it verbatim (test seam and third-party adapter seam).
3. Otherwise read `readGoogleGlobal()`. If `accounts.oauth2` is absent → resolve `{ ok: false, error: new DriveError({ code: 'GIS_NOT_LOADED', i18nKey: 'drive.errors.gisNotLoaded' }) }`.
4. Wrap the callback in one promise. Call `initTokenClient({ client_id, scope: DRIVE_SCOPE, callback })` then `requestAccessToken()`. A synchronous throw from either call resolves as `DRIVE_API_ERROR`.
5. Callback with `error` or a blank/missing `access_token` → `DRIVE_API_ERROR`. Otherwise resolve `{ accessToken, expiresAt: now().getTime() + expires_in * 1000, scope: response.scope ?? DRIVE_SCOPE }`.
6. Never reject for any of steps 3–5. No timer, no abort, no refresh.

`expiresAt` is informational. No code may branch on it. Documented in the module header so the next contributor does not "helpfully" add pre-emptive expiry checks.

### 7.2 Drive REST adapter — `src/services/googleDrive.ts`

Exports:

```ts
export const DRIVE_ERROR_I18N_KEYS: Readonly<Record<DriveErrorCode, DriveErrorI18nKey>>
export function createDriveError(code: DriveErrorCode, httpStatus?: number): DriveError
export function memoryFileName(langCode: string): string
export function serializeMemoryForDrive(memory: CompAIMemory): string
export function buildMultipartBody(
  metadata: Readonly<Record<string, unknown>>,
  content: string,
  boundary: string,
): { readonly body: string; readonly contentType: string }
export async function findOrCreateMemoryFile(
  token: string,
  langCode: string,
  options?: DriveMemoryOptions,
  deps?: DriveDeps,
): Promise<DriveResult<DriveMemoryFile>>
export async function saveMemoryFile(
  token: string,
  fileId: string,
  memory: CompAIMemory,
  deps?: DriveDeps,
): Promise<DriveResult<SaveMemoryResult>>
```

**Guards.** `assertLanguageCode` (`/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/`) → `TypeError('invalid_language_code: …')`; `assertToken` → `TypeError('invalid_token: …')`; `assertFileId` → `TypeError('invalid_file_id: …')`; `assertFolderId` (`/^[A-Za-z0-9_-]+$/`) → `TypeError('invalid_folder_id: …')`. All run before a URL is built. Programmer errors throw; expected transport outcomes resolve.

**Discovery.** One list request:

```text
GET https://www.googleapis.com/drive/v3/files
  ?q=name = '<exact name>' and trashed = false[ and '<folderId>' in parents]
  &fields=files(id,name,modifiedTime)
  &orderBy=modifiedTime desc
  &pageSize=100
  &spaces=drive
```

The name is embedded by interpolation of the already-validated code, so no quote can reach the query. The client then sorts the returned array by `modifiedTime` descending and `id` ascending, because the server `orderBy` is a hint, not a guarantee. No request is made for any other name.

**Download.** `GET {DRIVE_FILES_URL}/{id}?alt=media`, read as text, then `loadMemory(text, ctx)`. The `LoadResult` is returned unchanged, including `origin: 'factory'` and diagnostics when the content is corrupt.

**Create.** Build the memory with `createDefaultMemory(langCode, { uiLocale, nativeLanguage }).memory`, serialize it, then re-parse the exact bytes through `loadMemory` to prove the upload is loadable, and upload those same bytes:

```ts
const memory = createDefaultMemory(langCode, { uiLocale, nativeLanguage }).memory
const json = serializeMemoryForDrive(memory)
const validated = loadMemory(json, ctx)          // origin 'stored' here, by construction
const file = await uploadNew(token, langCode, json, ctx, deps)
return { ...validated, ...file, origin: 'factory' }
```

Multipart body, boundary from `deps.newBoundary?.() ?? crypto.randomUUID()`:

```text
--<boundary>\r\n
Content-Type: application/json; charset=UTF-8\r\n\r\n
{"name":"compai_memory_de-DE.json","mimeType":"application/json"[,"parents":["<folderId>"]]}\r\n
--<boundary>\r\n
Content-Type: application/json\r\n\r\n
<json>\r\n
--<boundary>--\r\n
```

`POST {DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,modifiedTime`, `Authorization: Bearer <token>`, `Content-Type: multipart/related; boundary=<boundary>`.

**Update.** `PATCH {DRIVE_UPLOAD_URL}/{fileId}?uploadType=multipart&fields=id,modifiedTime`. The metadata part is `{"mimeType":"application/json"}` and **never** contains `name`, so FR-015's "must not change the name" is structural rather than a promise. A 404 resolves `DRIVE_API_ERROR` with `httpStatus: 404`; the adapter never falls back to create.

**Error mapping.** `mapStatus(401) = TOKEN_EXPIRED_401`, `mapStatus(429) = QUOTA_OR_RATE_429`, every other `!ok` (including `403`, `404`, `500`) = `DRIVE_API_ERROR` with the status. A `fetch` rejection or `AbortError` = `NETWORK_ERROR` with no status. A success response whose JSON lacks string `id`/`modifiedTime` = `DRIVE_API_ERROR`. The error body is never read, not even for logging.

**Serialization.** `serializeMemoryForDrive` returns `JSON.stringify` of a freshly built literal with exactly `schema_version`, `language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, `collocations`. No spread of the input, so an extra runtime key cannot leak.

### 7.3 Settings store — `src/store/useSettingsStore.ts`

```ts
export const SETTINGS_STORAGE_KEY = 'compai_settings_v1'
export const SETTINGS_STORAGE_VERSION = 1
export const DEFAULT_LLM_TIMEOUT_MS = 30_000
```

State is `uiLocale`, `activeTargetLang` (`string | null`), `llmConfig` (`baseUrl`, `apiKey`, `model`, `timeoutMs`), `googleClientId`. Actions are `setUiLocale`, `setActiveTargetLang`, `setLlmConfig`, `setGoogleClientId`, `resetSettings`.

`persist` configuration:

```ts
persist(initializer, {
  name: SETTINGS_STORAGE_KEY,
  version: SETTINGS_STORAGE_VERSION,
  storage: createJSONStorage(() => localStorage),
  partialize: (state) => ({
    uiLocale: state.uiLocale,
    activeTargetLang: state.activeTargetLang,
    llmConfig: { baseUrl, model, timeoutMs },   // apiKey deliberately absent
    googleClientId: state.googleClientId,
  }),
  merge: (persisted, current) => sanitizeSettings(persisted, current),
})
```

- `sanitizeSettings` accepts `unknown`. A non-object payload returns `current`. Every field is validated independently: invalid `uiLocale` → resolver default; non-string or empty `activeTargetLang` → `null`; `baseUrl`/`model` must be strings; `timeoutMs` must be a finite positive number; `googleClientId` must be a string. Valid siblings survive an invalid neighbour.
- `llmConfig` updates merge: `setLlmConfig({model})` replaces one field and preserves `baseUrl`, `apiKey`, `timeoutMs`.
- `setUiLocale` accepts only `'es' | 'en'`; an unsupported value is ignored rather than coerced.
- Defaults are computed once at store creation: `resolveUiLocale({ cached: null, browser: navigator.languages, stored: null })`. This closes the circularity in FR-025: the store's own payload is not one of the resolver's inputs.
- No action issues a request. No action touches the memory store.
- `resetSettings` restores the defaults **including** clearing `apiKey` and `googleClientId` in memory.

### 7.4 Cache port — `src/store/memoryCache.ts`

```ts
export interface MemoryCachePort {
  read(langCode: string): unknown
  write(langCode: string, memory: CompAIMemory): void
  clear(langCode: string): void
}

export function createLocalStorageCache(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): MemoryCachePort
```

- Key: `compai_cache_${langCode}.json`. One key per language; no combined file, no cross-language read.
- Envelope: `{ version: 1, savedAt: string, memory: CompAIMemory }`.
- Every storage call is wrapped in `try/catch`. A quota error, a disabled storage, or a parse failure returns `null` / is ignored. The cache never throws and never blocks a save.
- `read` returns the parsed `memory` value only; the store re-validates it through `loadMemory`, so a foreign-language or corrupt cache degrades to "absent" with a diagnostic instead of a bad record.
- Writes are synchronous and only happen for an effective change or a successful load/save.

### 7.5 Memory store — `src/store/useMemoryStore.ts`

```ts
export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error' | 'offline'
export type DriveNoticeKey = 'drive.notices.localMode' | 'drive.notices.cacheFallback'

export interface DriveSession { readonly accessToken: string }

export interface PedagogyConfigPatch {
  readonly register?: Register
  readonly domain_context?: string
  readonly strictness?: Strictness
  readonly current_level?: CEFRLevel
  readonly target_level?: CEFRLevel
}

export interface MemoryStoreState {
  readonly memory: CompAIMemory | null
  readonly origin: MemoryOrigin | null
  readonly activeTargetLang: string | null
  readonly driveFileId: string | null
  readonly driveSession: DriveSession | null
  readonly syncStatus: SyncStatus
  readonly lastSyncedAt: string | null
  readonly errorKey: DriveErrorI18nKey | null
  readonly noticeKey: DriveNoticeKey | null
  readonly diagnostics: readonly Diagnostic[]
  readonly activeRequestId: number
  readonly isDirty: boolean
}

export interface MemoryDrivePort {
  findOrCreateMemoryFile(
    token: string,
    langCode: string,
    options?: DriveMemoryOptions,
  ): Promise<DriveResult<DriveMemoryFile>>
  saveMemoryFile(
    token: string,
    fileId: string,
    memory: CompAIMemory,
  ): Promise<DriveResult<SaveMemoryResult>>
}

export interface MemoryStoreDeps {
  readonly drive: MemoryDrivePort
  readonly createMemory?: MemoryFactory
  readonly now?: () => string
  readonly debounceMs?: number
  readonly cache?: MemoryCachePort
  readonly onLanguageLoaded?: (langCode: string) => void
}

export type MemoryStore = MemoryStoreState & MemoryStoreActions

export function createMemoryStore(
  deps: MemoryStoreDeps,
): UseBoundStore<StoreApi<MemoryStore>>
```

Two ownership decisions that remove the duplicated-state defect found in review:
- `DriveSession` carries **only** the token. `driveFileId` is the single file identity, owned by the memory store.
- `loadLanguageMemory` publishes the chosen language through `deps.onLanguageLoaded`. The app wires it to `useSettingsStore.getState().setActiveTargetLang`. The factory never imports the settings singleton, so tests never mutate global state.

**Closure state** (not part of the exported state): `pending: PendingSnapshot | null`, `timer`, `inFlight: boolean`, `trailing: boolean`, `writePromise`.

```ts
interface PendingSnapshot {
  readonly language: string
  readonly fileId: string | null
  readonly memory: CompAIMemory
}
```

**Load sequence.**

```text
loadLanguageMemory(langCode, { force }):
  validate langCode                     -> TypeError invalid_target_language_code
  if memory && activeTargetLang === langCode && !force -> return
  await flushPendingSync()              // previous language's snapshot goes out first
  requestId = activeRequestId + 1; generation += 1
  set({ activeRequestId, activeTargetLang: langCode, memory: null, origin: null,
        driveFileId: null, lastSyncedAt: null, errorKey: null, noticeKey: null,
        diagnostics: [], syncStatus: 'syncing' })
  if (!driveSession) -> local path      // cache read, then factory; status 'offline'
  result = await drive.findOrCreateMemoryFile(token, langCode, options)
  if (activeRequestId !== requestId || activeTargetLang !== langCode) -> return   // stale
  success: set memory/origin/diagnostics/driveFileId/lastSyncedAt=modifiedTime,
           syncStatus 'idle', noticeKey null; cache.write(langCode, memory)
  failure: cache fallback for NETWORK_ERROR and QUOTA_OR_RATE_429 only,
           else memory stays null; syncStatus 'error'; errorKey = error.i18nKey
```

`activeRequestId` is the exported generation token the brief names; it is the same counter FR-032 calls the "load sequence". Both the id **and** the language must match, so a same-language force reload cannot accept a stale response either.

**Local path.** With no session: attempt `cache.read(langCode)`; if it validates through `loadMemory`, adopt it with `syncStatus: 'offline'` and `noticeKey: 'drive.notices.cacheFallback'`; otherwise build `createMemory(langCode, options)` with `origin: 'factory'`, `syncStatus: 'offline'`, `noticeKey: 'drive.notices.localMode'`. Zero requests in both branches.

**Write path.**

```text
scheduleSync():
  pending = snapshot of (activeTargetLang, driveFileId, memory)
  isDirty = true; clearTimeout(timer)
  timer = setTimeout(() => { timer = null; void runWrite() }, debounceMs)

runWrite():
  if (inFlight) { trailing = true; return }
  if (!pending) return
  if (!driveSession || !driveFileId) return        // local mode: keep pending
  snap = pending; pending = null; inFlight = true
  set({ syncStatus: 'syncing', errorKey: null })
  writePromise = drive.saveMemoryFile(token, snap.fileId ?? driveFileId, snap.memory)
  result = await writePromise
  inFlight = false
  if (activeTargetLang === snap.language) {
    ok  -> set({ syncStatus: 'saved', lastSyncedAt: laterOf(current, modifiedTime), errorKey: null })
    err -> pending = pending ?? snap; set({ syncStatus: 'error', errorKey })
  }
  if (trailing) { trailing = false; void runWrite() }   // at most one trailing write
```

`laterOf` compares ISO-8601 strings and keeps the maximum, so `lastSyncedAt` never moves backwards and never depends on the local clock.

**Other actions.**
- `applyTurnUpdates(updates)`: pure merge (7.6). If nothing changed → no state write, no sync, no cache write. If something changed → set the new memory, `isDirty`, cache write, schedule.
- `updatePedagogyConfig(patch)`: validate every present key against the literal tuples already in `memoryValidator.ts` semantics; invalid key or value → `TypeError('invalid_pedagogy_patch: …')` with no state change. Valid → immutable patch, cache write, schedule.
- `flushPendingSync()`: clear the timer; if a write is in flight, await `writePromise`; then if `pending` exists and a session plus file id exist, run one write and await it. Local mode keeps the snapshot and returns.
- `retrySync()`: re-issue `pending` exactly once, update status and `errorKey` from the outcome; a no-op when nothing is pending.
- `connectDrive(session)`: validate a non-empty token, store it, then — this is the fix for the review's Blocker — `await` a `findOrCreateMemoryFile` for the active language when one is loaded. An existing file adopts its id and marks the local memory dirty so it is flushed under last-write-wins; a new file adopts its id and uploads the local memory. Returns `Promise<void>`.
- `disconnectDrive()`: drop the token, clear `driveFileId`, set `'offline'`; memory and pending snapshot survive.
- `reset()`: clear the timer, drop the token, clear the active language's cache key, restore the documented defaults.

### 7.6 Turn merge

Normalization: `normalize(value) = value.trim().toLowerCase()`. Simple case folding only; `ß` is not folded to `ss`, and this is asserted by a test so nobody "fixes" it later.

```text
merge(memory, updates, today):
  error groups  = groupBy(new_errors, e => e.category + '\u0000' + normalize(e.pattern))
  kept groups   = entries whose normalized pattern is non-empty; others dropped
  for key of sorted(keys(error groups)):
    count = groups[key].length
    existing = find entry where category === category && normalize(pattern) === normalized
    match    -> { ...existing, occurrences: existing.occurrences + count,
                  last_seen: today, status: 'active',
                  correction: lastNonEmptyCorrection(groups[key]) ?? existing.correction }
    no match -> append { id: uniqueId('err', key, taken), category, pattern, correction,
                         occurrences: count, status: 'active', last_seen: today }
  collocations = same shape, keyed on normalize(expression), status 'learning',
                 duplicate keys inside a batch collapse to one entry (earliest meaning wins)
```

- Sorting the key groups makes counts and identifiers independent of suggestion order (FR-040). `lastNonEmptyCorrection` reads the batch in its given order, which is the model's listing order; this is documented because FR-040 scopes order-independence to counts and identifiers.
- `uniqueId(prefix, key, taken)` is `prefix + '_' + slug(key)` truncated to 40 characters, with `_2`, `_3`, … while the id is taken. `slug` maps runs of `[^a-z0-9]+` to `_`.
- The merge builds new arrays and new entry objects; unchanged entries are reused by reference. Nothing is written in place, so the input record is untouched.
- A dropped suggestion is counted and surfaced through the existing `dropped_entries` diagnostic code **only when a sink is added**; see section 12 A3. Until then the plan does not invent a channel, and no test asserts a report that does not ship.

### 7.7 i18n additions

`src/locales/es.json` and `src/locales/en.json` gain one `drive` block with 12 leaves; `src/types/i18n.ts` gains the same 12 in `LOCALE_KEYS` (16 → 28). Exact keys and draft copy: [contracts/i18n-contract.md](./contracts/i18n-contract.md).

Parity is already enforced by `diffDictionaries` and by `i18n.test.ts`-style leaves checks; this feature adds `driveI18n.test.ts` that walks the 12 keys in both dictionaries and asserts non-empty strings, mirroring the existing LLM error test. No second parity mechanism is introduced.

### 7.8 Data flow and composition

```text
UI (future) ──> useSettingsStore      (persisted prefs, secrets in memory only)
   │
   └──────────> useMemoryStore.loadLanguageMemory(lang)
                    │
                    ├─ no session ──> memoryCache.read ──> loadMemory ──> status 'offline'
                    │                └─ miss ──> createDefaultMemory
                    └─ session ─────> MemoryDrivePort.findOrCreateMemoryFile
                                          └─ googleDrive: list → download|create → loadMemory
                    │
                    └─ applyTurnUpdates ──> merge ──> cache.write ──> debounce ──> saveMemoryFile
```

`src/services/` never imports `src/store/`. `src/store/` imports types and Feature 001 services, never React. The app wires `onLanguageLoaded` to the settings store, keeping the dependency direction one-way.

## 8. TDD Task Map

| Task | RED test file | Subject | Spec clauses |
| --- | --- | --- | --- |
| T1 | `src/test/driveTypes.test.ts` | `DriveError` shape, key mapping, `message === i18nKey`, five codes | FR-019–FR-022 |
| T2 | `src/test/googleDrive.test.ts` | `memoryFileName`, language-code guards, `serializeMemoryForDrive` six fields, password-shaped extras dropped | FR-006, FR-008, FR-016 |
| T3 | `src/test/googleDrive.test.ts` | discovery: exact-name query, no other name, deterministic duplicate pick, folder id branch | FR-009–FR-011 |
| T4 | `src/test/googleDrive.test.ts` | download + `loadMemory`: valid, corrupt, empty, foreign language, future version, zero writes on any found file | FR-013, FR-014, US1 |
| T5 | `src/test/googleDrive.test.ts` | create: multipart body shape, exact name, metadata parents, factory origin, diagnostics | FR-013.4 |
| T6 | `src/test/googleDrive.test.ts` | update: PATCH, no `name` in metadata, no create fallback on 404, `invalid_file_id` guard | FR-015, FR-018 |
| T7 | `src/test/googleDrive.test.ts` | error mapping: 401, 429, transport rejection, 404/500, malformed body, no leakage | FR-020, FR-021 |
| T8 | `src/test/googleIdentity.test.ts` | success, `google` absent → `GIS_NOT_LOADED`, callback error, blank client id, sync throw | FR-002, FR-003, brief |
| T9 | `src/test/useSettingsStore.test.ts` | defaults, merge semantics, persisted allow-list, corrupted payload, rehydrate | FR-024–FR-029 |
| T10 | `src/test/memoryCache.test.ts` | envelope, per-language keys, storage throw, corrupt payload | R9, R14 |
| T11 | `src/test/useMemoryStore.test.ts` | load paths: session, local, cache hit, force, same-language no-op, typed failure | FR-032, FR-033 |
| T12 | `src/test/useMemoryStore.test.ts` | merge: increment, reactivate, batch count, duplicate collocation, empty batch, order independence | FR-036–FR-041 |
| T13 | `src/test/useMemoryStore.test.ts` | debounce, serialization, trailing write, `lastSyncedAt` monotonicity, flush, retry, local no-op | FR-044, FR-045 |
| T14 | `src/test/useMemoryStore.test.ts` | race: late load for the previous language, late save isolation, connect/disconnect/reset | FR-032.7, US5, brief |
| T15 | `src/test/useMemoryStore.test.ts` | `updatePedagogyConfig` valid/invalid, no state change on throw | FR-042 |
| T16 | `src/test/driveI18n.test.ts` | 12 keys in both dictionaries, non-empty, `LOCALE_KEYS` union, parity | FR-046–FR-049 |

## 9. Testing Strategy

### 9.1 Store reset between tests

`src/test/fixtures/storeHarness.ts` exports:

```ts
export function resetSettingsStore(): void      // setState(defaults, true) + localStorage.clear()
export function createFakeDrivePort(): FakeDrivePort   // records calls, resolves scripted results
```

- `useSettingsStore` is a module singleton, so it is reset in `beforeEach`. Order matters: reset first, then seed `localStorage` with a payload, then `await useSettingsStore.persist.rehydrate()`. Seeding before reset would be erased.
- The memory store is **not** reset: every test calls `createMemoryStore({ drive: fakePort, debounceMs: 0, now: () => '2026-12-11' })` and gets an isolated closure. This removes the shared-state coupling the review flagged.
- `localStorage.clear()` does not touch module state, so both steps are required for settings tests.

### 9.2 Mocking `globalThis.google?.accounts?.oauth2`

```ts
const requestAccessToken = vi.fn()
let captured: GisTokenClientConfig | undefined
const initTokenClient = vi.fn((config: GisTokenClientConfig) => {
  captured = config
  return { requestAccessToken }
})
vi.stubGlobal('google', { accounts: { oauth2: { initTokenClient } } })
```

- Success: await a deferred promise, assert `requestAccessToken` was called once, then invoke `captured?.callback({ access_token: 'token', expires_in: 3599, scope: DRIVE_SCOPE })` and await the result.
- `GIS_NOT_LOADED`: `vi.stubGlobal('google', undefined)`.
- Consent denial: `callback({ error: 'access_denied' })` → `DRIVE_API_ERROR`.
- `vi.unstubAllGlobals()` in `afterEach`.

### 9.3 Mocking `globalThis.fetch` for multipart uploads

```ts
const calls: Array<{ url: string; init: RequestInit }> = []
vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
  calls.push({ url, init })
  return new Response(JSON.stringify({ id: 'file-1', modifiedTime: '2026-12-11T10:00:00.000Z' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})
```

Assertions are made on the recorded `init.body` string: it starts and ends with the boundary, contains exactly two `--boundary` part separators, the metadata part parses to the expected object, and the media part parses to exactly six keys. `deps.newBoundary: () => 'test-boundary'` makes the string deterministic without parsing.

### 9.4 Race-condition discard

One deferred helper, two languages:

```ts
const de = deferred<DriveResult<DriveMemoryFile>>()
const fr = deferred<DriveResult<DriveMemoryFile>>()
port.findOrCreateMemoryFile.mockImplementation((_t, lang) => (lang === 'de-DE' ? de.promise : fr.promise))
store.getState().loadLanguageMemory('de-DE')       // not awaited
store.getState().loadLanguageMemory('fr-FR')       // not awaited
fr.resolve(loadResult('fr-FR')); de.resolve(loadResult('de-DE'))
await Promise.allSettled([...])
expect(store.getState().activeTargetLang).toBe('fr-FR')
expect(store.getState().memory?.language_config.target_language.code).toBe('fr-FR')
```

The symmetric case for saves: connect, mutate, switch language while the write is in flight, resolve late, then assert `syncStatus`, `lastSyncedAt`, `driveFileId`, and `errorKey` still describe the French session while the fake port received exactly one German write.

### 9.5 Determinism rules

- Fake timers for debounce: `vi.useFakeTimers()` + `await vi.advanceTimersByTimeAsync(debounceMs)`. No injected timer primitives.
- `now` is always injected; `new Date()` is not called in store or service logic except inside the default `now`.
- No test asserts wall-clock text, locale formatting, or `Intl` output.

## 10. Verification Plan

Run from the repository root, in this order:

1. `pnpm test:run`
2. `pnpm tsc`
3. `pnpm oxlint`

Additional checks before declaring the feature complete:
- `pnpm test:run -- src/test/noLiteralAudit.test.ts` passes with the new `src/store/` and `src/services/` files present.
- Grep audit for secrets: no occurrence of `apiKey` inside `partialize`, no `localStorage` usage outside `memoryCache.ts` and the settings store, no `accessToken` in any persisted payload.
- `pnpm test:run -- src/test/driveI18n.test.ts` proves 12 keys × 2 dictionaries.

## 11. Risks and Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Spec still says four error codes when the code ships five | Parity and US4 AS6 contradict the implementation | Section 12 A1 must land before T1's RED step |
| Cache resurrects stale data after a Drive edit on another device | Learner sees old ledger under a French header | Write cache only after a successful load or save; re-validate on read; never fall back for `TOKEN_EXPIRED_401` or `DRIVE_API_ERROR` |
| `connectDrive` overwrites a remote file with local memory | Data loss on the other device | Explicit last-write-wins documentation, dirty flag, and a `saved`/`error` badge the UI can surface; recommended follow-up is an etag precondition |
| GIS callback never fires (window blocked or dismissed) | `requestDriveAccessToken` hangs | Documented limitation: no timeout, no abort. The UI must keep its own "connecting" affordance cancellable |
| `localStorage` disabled or full | Cache silently absent | Every access wrapped; cache is optional by contract; saves still work |
| `crypto.randomUUID` missing in an old runtime | Upload fails before the request | Guarded fallback to a timestamp-plus-counter boundary; boundary format is not security-sensitive |
| 12 new keys push `LOCALE_KEYS` past a pinned assertion | `tsc` and the test suite fail | R0.1 names the exact edit and T16 owns it |
| UTF-8 payload with non-ASCII learner content | Byte-length or encoding bugs in multipart | The body is a JS string passed to `fetch`; assertions parse the JSON part rather than comparing byte offsets |

## 12. Specification Conflicts and Required Amendments

These are recorded, not silently reinterpreted. **A1–A4 come from the requester brief; A5–A9 come from the Stage 5 cold audit (`zoom_out_report.md`).** Each must be written into `spec.md` before the named task's RED step, or the tests will encode a contradiction.

| ID | Spec text today | Amendment required | Owner task |
| --- | --- | --- | --- |
| A1 | FR-019 "exactly four error codes"; FR-022 mapping table; FR-046 key block; FR-047 key list; US4 AS6; edge case line 148 collapses identity-script failure into `DRIVE_API_ERROR` | Add `GIS_NOT_LOADED` as a fifth code with key `drive.errors.gisNotLoaded`; keep consent denial and post-load failures as `DRIVE_API_ERROR` | T1, T8, T16 |
| A2 | `SETTINGS_STORAGE_KEY = 'compai.settings.v1'` | Rename to `compai_settings_v1` (brief). No migration is needed because no shipped build reads the old key | T9 |
| A3 | Out of Scope line 562 "durable local persistence of learning data"; line 137 local flush is a no-op; Assumption line 590 | Add the `compai_cache_<langCode>.json` read-through cache with the exact fallback policy in R9; local mode remains read-only with respect to Drive | T10, T11 |
| A4 | FR-026 excludes `googleClientId` from every persisted payload; US3 AS2 and AS5 assert it is absent | Persist `googleClientId`; keep `apiKey` excluded. Note that an OAuth client id is public by design, so this is a spec-strictness change, not a privacy regression | T9 |
| A5 | FR-013 signature takes `defaultFactory`; `MemoryFactory` is `(langCode) => CompAIMemory` | Drop the factory parameter; the adapter calls `createDefaultMemory` and validates the exact bytes it uploads. `MemoryFactory` gains the options bag | T2, T5 |
| A6 | `DriveSession` carries `fileId`; `driveFileId` also holds it | Session carries only `accessToken`; `driveFileId` is the single file identity | T11 |
| A7 | `connectDrive(session): void` "MUST NOT itself change the active memory" | `connectDrive(session): Promise<void>` materialises the file and marks the local snapshot dirty. Without this, every post-connect save hits `invalid_file_id` (review Blocker) | T14 |
| A8 | `MemoryStoreState` lacks `origin`; edge case line 133 requires the store to report it. `lastSyncedAt` is null after a successful load | Add `origin: MemoryOrigin | null` and `noticeKey`; seed `lastSyncedAt` from the load's `modifiedTime` | T11 |
| A9 | FR-038/FR-039 "reported as a dropped update"; `applyTurnUpdates` returns `void` and no sink exists | Either add a sink (typed return or a `droppedUpdates` field) or delete the reporting wording. Interim: delete the wording; no test asserts an unshipped report | T12 |
| A10 | FR-031 injects `setTimeoutImpl`/`clearTimeoutImpl` | Remove both; use Vitest fake timers. `now` and `debounceMs` stay injectable | T13 |
| A11 | FR-033 writes directly into the settings singleton from the store factory | Add `deps.onLanguageLoaded`; the app wires it. Keeps `createMemoryStore` pure | T11 |
| A12 | FR-032.4 says the previous language's pending save is flushed before the switch clears state, which would block the switch on a slow Drive response | Start the write without awaiting it; its completion is already guarded by the snapshot's language, so the switch proceeds and the late result touches nothing | T026 |

Items deliberately **not** amended, with reasons:
- Folder scoping (`folderId`): kept. It is one validated optional query clause, and removing it would change a public option the brief did not ask to drop.
- Deterministic identifiers: kept. They make cache and Drive diffs readable, and the collision rule is already deterministic once the batch is sorted.
- `expiresAt`: kept and documented as informational; the forbidden behaviour is pre-emptive rejection, not recording.

## Complexity Tracking

No constitution violations. The five modules are the minimum that keeps transport, identity, persistence, and state separable; merging any two would put `fetch` or `localStorage` inside a store, which the directory-boundaries rule forbids.
