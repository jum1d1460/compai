---

description: "Task list for Feature 003 — Google Drive isolated persistence & Zustand stores"
---

# Tasks: Google Drive Isolated Persistence & Zustand State Stores

**Input**: Design documents from `/specs/003-drive-persistence-stores/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: MANDATORY. Every task is a RED → GREEN → REFACTOR slice; no implementation line is written before a failing Vitest file exists.

**Organization**: Tasks are grouped by user story so each story can be implemented, tested, and delivered independently.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: `US1`…`US6`, mapped to `spec.md`
- Every task carries exactly three verifiable sub-steps:

```text
- **[RED]**: write the named test file, run `pnpm test:run -- <file>`, confirm it fails for the expected missing behaviour
- **[GREEN]**: write the minimum code in the named `src/` path that makes it pass
- **[REFACTOR]**: remove duplication, zero `any`, zero hardcoded copy, then `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint` exits 0
```

**Path Conventions**: single-project SPA — `src/` and `src/test/` at the repository root. No `tests/` directory is introduced.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Reconcile the spec with the plan's amendments, unlock the shared default, and build the test scaffolding every story needs.

- [X] T001 Apply plan §12 amendments A1–A4 to `specs/003-drive-persistence-stores/spec.md`
  - **[RED]**: grep `spec.md` for the contradicting lines (FR-019 "exactly four", `compai.settings.v1`, Out of Scope "durable local persistence", FR-026 excludes `googleClientId`) and record them in the task note; no test can encode these until the text changes.
  - **[GREEN]**: edit `spec.md` to add the fifth code `GIS_NOT_LOADED` (FR-019, FR-022, FR-046, FR-047, US4 AS6, edge cases), rename the storage key to `compai_settings_v1`, move the cache from Out of Scope into FR-030 ("`localStorage` read-through cache `compai_cache_<langCode>.json`"), and change FR-026 to persist `googleClientId` while keeping `apiKey` excluded. Also record A5–A11 as accepted with their target task IDs.
  - **[REFACTOR]**: re-read the four edited blocks against `plan.md` §12; `rg -c "exactly four" spec.md` returns zero; `pnpm test:run` still exits 0.

- [X] T002 Export the shared native-language default from `src/config/defaultMemory.ts`
  - **[RED]**: add to `src/test/defaultMemory.test.ts` an assertion that `DEFAULT_NATIVE_LANGUAGE` is exported, deep-equals `{ code: 'es', label: 'Español', direction: 'ltr' }`, and is frozen — it fails because the symbol is module-private (`data-model.md` §3 has no field for it; this is config, not state).
  - **[GREEN]**: add `export` to the existing `DEFAULT_NATIVE_LANGUAGE` constant in `src/config/defaultMemory.ts`; introduce no new literal.
  - **[REFACTOR]**: confirm `rg "Español" src/services` is empty; gate exits 0.

- [X] T003 Create the shared test harness in `src/test/fixtures/storeHarness.ts`
  - **[RED]**: create `src/test/storeHarness.test.ts` asserting that `resetSettingsStore()` clears `localStorage` and restores defaults, that `createFakeDrivePort()` records `(method, token, langCode, payload)` calls and resolves scripted `DriveResult`s in order, and that `deferred<T>()` exposes `resolve`/`reject`/`promise`; all three imports fail.
  - **[GREEN]**: implement `resetSettingsStore()`, `createFakeDrivePort()`, `deferred<T>()`, and `makeLoadResult(langCode)` in `src/test/fixtures/storeHarness.ts` per `contracts/stores-contract.md` §D.
  - **[REFACTOR]**: no test helper may import a real service; gate exits 0.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Types, dictionary keys, and the cache port. Every story imports at least one of these.

**⚠️ CRITICAL**: no user story work can begin until this phase is complete.

- [X] T004 [P] Create the Drive type module `src/types/drive.ts`
  - **[RED]**: `src/test/driveTypes.test.ts` asserts the five `DriveErrorCode` values, the five-key `DriveErrorI18nKey` map (`data-model.md` §1 DriveErrorInfo.code / DriveErrorInfo.i18nKey), that `new DriveError({ code: 'TOKEN_EXPIRED_401', i18nKey: 'drive.errors.tokenExpired', httpStatus: 401 })` has `name === 'DriveError'` and `message === 'drive.errors.tokenExpired'`, that `httpStatus` is absent when not supplied, and that `DRIVE_SCOPE` equals the exact least-privilege URL.
  - **[GREEN]**: implement `src/types/drive.ts` exactly as `plan.md` §7.0 — `DRIVE_SCOPE`, `DRIVE_FILES_URL`, `DRIVE_UPLOAD_URL`, `DriveErrorCode`, `DriveErrorI18nKey`, `DriveErrorInfo`, `DriveError`, `DriveResult<T>`, `DriveTokenInfo` (`data-model.md` §1 DriveTokenInfo.accessToken / expiresAt / scope), `GoogleTokenRequest`, `GoogleTokenResponse`, `GoogleIdentityBoundary`, `DriveDeps`, `DriveMemoryOptions`, `DriveMemoryFile extends LoadResult` (`data-model.md` §1 DriveMemoryFile.fileId / modifiedTime), `SaveMemoryResult`, `MemoryFactory`. No `export declare`, no `any`, all fields `readonly`.
  - **[REFACTOR]**: confirm `src/types/drive.ts` imports only from `./memory`; gate exits 0.

- [X] T005 [P] Add the 12 synchronization keys to both dictionaries and the key union
  - **[RED]**: edit `src/test/i18n-types.test.ts` first — extend the `expectTypeOf<LocaleKey>` union with the 12 literals from `contracts/i18n-contract.md` §A and change the length assertion to `28`. Run it: it fails on both counts, which is the expected RED.
  - **[GREEN]**: add the `drive.status.*`, `drive.errors.*`, and `drive.notices.*` blocks to `src/locales/es.json` and `src/locales/en.json` using the exact copy in `contracts/i18n-contract.md` §B and §C; append the 12 keys to `LOCALE_KEYS` in `src/types/i18n.ts` in the same order.
  - **[REFACTOR]**: `diffDictionaries(es, en)` returns zero issues; no copy appears outside the two JSON files; gate exits 0.

- [X] T006 [P] Implement the language-isolated cache port in `src/store/memoryCache.ts`
  - **[RED]**: `src/test/memoryCache.test.ts` covers `write` then `read` round-trip of the envelope (`data-model.md` §4 version / savedAt / memory), per-language key isolation (`compai_cache_de-DE.json` versus `compai_cache_fr-FR.json`), `read` returning `null` for a missing key, invalid JSON, a non-object, and a missing `memory` field, `clear` removing only the active language key, and a storage whose `getItem`/`setItem` throws producing `null` / a silent no-op.
  - **[GREEN]**: implement `MemoryCachePort` and `createLocalStorageCache(storage?)` per `contracts/stores-contract.md` §B; wrap every storage call in `try/catch`.
  - **[REFACTOR]**: cache never validates content (the store does) and never throws; gate exits 0.

**Checkpoint**: types, dictionaries, and cache are ready. US1, US3, and US6 can now start in parallel.

---

## Phase 3: User Story 1 — One memory file per language, found or created (P1) 🎯 MVP

**Goal**: `findOrCreateMemoryFile` discovers the exact-name file, validates the payload through Feature 001, or creates it with a factory record — never touching another language.

**Independent Test**: with a stubbed Drive boundary, `de-DE` against an empty corpus creates exactly one file; `en-US` against a corpus containing `compai_memory_de-DE.json` reads only the exact-name file; the French file is never named in any request.

- [X] T007 [US1] Implement file naming, input guards, and six-field serialization in `src/services/googleDrive.ts`
  - **[RED]**: `src/test/googleDrive.test.ts` asserts `memoryFileName('de-DE') === 'compai_memory_de-DE.json'`; that `''`, `'-de'`, `'de-'`, `'de..DE'`, `'de/DE'`, `"de'DE"`, `'de DE'`, `'de\nDE'`, and a non-string each throw `TypeError` matching `/invalid_language_code/` with zero `fetch` calls; that `serializeMemoryForDrive` emits exactly the six keys of `data-model.md` §1 DriveMemoryFile.memory and drops an injected `apiKey` / `syncStatus` / `diagnostics` property; and that `saveMemoryFile('t', '', memory)` throws `/invalid_file_id/`.
  - **[GREEN]**: implement `memoryFileName`, `assertLanguageCode`, `assertToken`, `assertFileId`, `assertFolderId`, and `serializeMemoryForDrive` per `contracts/drive-contract.md` §B and §F.
  - **[REFACTOR]**: guards run before any URL construction; gate exits 0.

- [X] T008 [US1] Implement the GIS token wrapper in `src/services/googleIdentity.ts`
  - **[RED]**: `src/test/googleIdentity.test.ts` covers success (`requestAccessToken` called once, callback resolves `{ accessToken, expiresAt, scope }`), `globalThis.google` absent → `GIS_NOT_LOADED`, callback `{ error: 'access_denied' }` → `DRIVE_API_ERROR`, blank/missing `access_token` → `DRIVE_API_ERROR`, a synchronous throw from `initTokenClient` → `DRIVE_API_ERROR`, and `''`/`'   '`/non-string client id rejecting `/invalid_google_client_id/` with the global never read.
  - **[GREEN]**: implement `readGoogleGlobal`, `requestDriveAccessToken`, and the `GisTokenResponse` / `GisTokenClient` / `GisOAuth2` / `GoogleGlobal` interfaces per `contracts/drive-contract.md` §A. No script injection, no timer, no refresh.
  - **[REFACTOR]**: `expiresAt` is recorded but never compared to the clock; `rg "expiresAt.*<|Date.now.*expires" src/services` is empty; gate exits 0.

- [X] T009 [US1] Implement exact-name discovery with deterministic duplicate selection
  - **[RED]**: `src/test/googleDrive.test.ts` asserts the list URL contains `q` naming only `compai_memory_de-DE.json`, `fields=files(id,name,modifiedTime)`, and `trashed = false`; that a folder option adds `'<folderId>' in parents`; that an invalid folder id throws `/invalid_folder_id/`; that two files with equal `modifiedTime` select the lower `id`; that a newer `modifiedTime` wins regardless of array order; and that zero matches proceed to create.
  - **[GREEN]**: implement the list request, response parsing, client-side sort (`modifiedTime` desc then `id` asc) per `contracts/drive-contract.md` §C.
  - **[REFACTOR]**: server order is never trusted; no other file name can be constructed; gate exits 0.

- [X] T010 [US1] Implement download through `loadMemory`
  - **[RED]**: `src/test/googleDrive.test.ts` covers a valid payload returning `origin: 'stored'` with zero diagnostics and exactly one media request; corrupt JSON → `origin: 'factory'` with `invalid_json` and zero writes; an empty body → `empty_file`; a foreign `target_language.code` → `language_mismatch`; `schema_version: 99` → `unsupported_future_version`; and every one of these cases issuing no write (`data-model.md` §1 DriveMemoryFile.memory / DriveMemoryFile.origin / DriveMemoryFile.diagnostics).
  - **[GREEN]**: implement the media request plus `loadMemory(text, ctx)` with a `LoadContext` built from `resolvePreset`, the exported `DEFAULT_NATIVE_LANGUAGE`, `options.uiLocale`, `options.today`, and `memoryFileName(langCode)`.
  - **[REFACTOR]**: no parallel validator, no repair policy, no second locale resolver; gate exits 0.

- [X] T011 [US1] Implement multipart creation of a missing file
  - **[RED]**: `src/test/googleDrive.test.ts` asserts exactly two calls (list then create); the create body starts and ends with `--boundary`, has two parts, the metadata part names `compai_memory_de-DE.json` with `mimeType: application/json`, the media part parses to six keys, the URL carries `uploadType=multipart&fields=id,modifiedTime`, the request method is `POST`, and the result is `origin: 'factory'` with the created `fileId` and `modifiedTime`.
  - **[GREEN]**: implement `buildMultipartBody` and the create request per `contracts/drive-contract.md` §D; build the record with `createDefaultMemory`, serialize it, re-parse those exact bytes through `loadMemory`, then upload the same string.
  - **[REFACTOR]**: boundary comes from `deps.newBoundary` or a guarded `crypto.randomUUID`; gate exits 0.

- [X] T012 [US1] Implement the memory-store load path for a session and for local mode
  - **[RED]**: `src/test/useMemoryStore.test.ts` covers: a connected load adopting `memory`, `origin`, `diagnostics`, `driveFileId`, `lastSyncedAt` (`data-model.md` §3 MemoryStoreState.lastSyncedAt / origin / driveFileId), status `idle`; a local load producing a factory record with status `offline`, `noticeKey: 'drive.notices.localMode'`, and zero port calls; and an empty/non-string code throwing `/invalid_target_language_code/` with no state change and no request (`data-model.md` §3 MemoryStoreState.memory / MemoryStoreState.activeTargetLang / MemoryStoreState.driveSession / MemoryStoreState.syncStatus / MemoryStoreState.noticeKey / MemoryStoreState.diagnostics).
  - **[GREEN]**: implement `createMemoryStore(deps)` with the exported state shape (`data-model.md` §3), `createMemory`, `now`, `debounceMs` validation (`invalid_memory_store_config`), `cache`, `onLanguageLoaded`, plus `loadLanguageMemory` for the session and local branches.
  - **[REFACTOR]**: the store imports no React and no service singleton; `onLanguageLoaded` is the only publication channel; gate exits 0.

**Checkpoint**: US1 is independently testable — `pnpm test:run -- src/test/googleDrive.test.ts src/test/useMemoryStore.test.ts`.

---

## Phase 4: User Story 2 — Autosave of what each turn taught (P1)

**Goal**: merge new errors and collocations immutably, then reach Drive once per debounce window without a manual save.

**Independent Test**: apply two turns with an overlapping pattern and a duplicate collocation, resolve the debounce timer, and assert one increment per occurrence, one collocation, one write, and an unmutated input record.

- [X] T013 [US2] Implement `saveMemoryFile` as a multipart `PATCH`
  - **[RED]**: `src/test/googleDrive.test.ts` asserts the update URL contains the file id and `uploadType=multipart`, the method is `PATCH`, the metadata part never contains `name`, a `404` resolves `DRIVE_API_ERROR` with `httpStatus: 404` and triggers no create, and a request URL that would rename the file never exists (`data-model.md` §1 SaveMemoryResult.fileId / SaveMemoryResult.modifiedTime).
  - **[GREEN]**: implement the update request per `contracts/drive-contract.md` §D, reusing `buildMultipartBody` with a `{"mimeType":"application/json"}` metadata part.
  - **[REFACTOR]**: no create fallback exists on any path; gate exits 0.

- [X] T014 [US2] Implement immutable `error_ledger` merging
  - **[RED]**: `src/test/useMemoryStore.test.ts` covers case-insensitive trimmed matching, `occurrences += batch count`, `last_seen = now()`, latest non-empty correction, `resolved` → `active` with the same `id`, a new entry with `occurrences: 1` and a deterministic id (`data-model.md` §3 has no field for the algorithm; identifiers are covered by `data-model.md` §5 I8), `"Straße"` versus `"STRASSE"` staying distinct, `"  Make a photo  "` matching `"Make a photo"`, an empty normalized pattern being dropped, and a batch of two identical suggestions producing one entry with `occurrences: 2`.
  - **[GREEN]**: implement the pure merge function used by `applyTurnUpdates` per `contracts/stores-contract.md` §C, group-then-sort, building new arrays and new entry objects only.
  - **[REFACTOR]**: the input `CompAIMemory` is deeply equal before and after; gate exits 0.

- [X] T015 [US2] Implement immutable `collocations` merging
  - **[RED]**: `src/test/useMemoryStore.test.ts` covers trimmed case-folded expression matching leaving the existing entry byte-identical, a new suggestion appending `status: 'learning'` with a deterministic id, a duplicate suggestion inside one batch collapsing to one entry, an empty expression or empty meaning being dropped, and permutation of the same batch producing identical entries and ids.
  - **[GREEN]**: extend the merge to collocations per `contracts/stores-contract.md` §C.
  - **[REFACTOR]**: ids stay stable across runs; gate exits 0.

- [X] T016 [US2] Wire `applyTurnUpdates` and the pedagogy patch
  - **[RED]**: `src/test/useMemoryStore.test.ts` covers an effective batch writing the new memory, setting `isDirty` (`data-model.md` §3 MemoryStoreState.isDirty), writing the cache, and scheduling one sync; an empty batch leaving the record deeply equal with no cache write and no schedule; `updatePedagogyConfig` applying a valid partial patch immutably and, for an invalid `register`, `strictness`, `current_level`, `target_level`, or a non-string `domain_context`, throwing `/invalid_pedagogy_patch/` with no state change and no request.
  - **[GREEN]**: implement both actions per `contracts/stores-contract.md` §C, reusing the enum tuples already present in `src/services/memoryValidator.ts` semantics.
  - **[REFACTOR]**: no hardcoded enum arrays duplicated from Feature 001; gate exits 0.

- [X] T017 [US2] Implement debounce, write serialization, and the trailing write
  - **[RED]**: `src/test/useMemoryStore.test.ts` with `vi.useFakeTimers()` covers three changes inside one window producing exactly one write containing the merged result; a change during an in-flight write producing exactly one trailing write after completion; `lastSyncedAt` keeping the maximum `modifiedTime` (`data-model.md` §3 MemoryStoreState.lastSyncedAt); `flushPendingSync` cancelling the timer and writing once; and `flushPendingSync` in local mode issuing nothing while keeping the snapshot (`data-model.md` §1 PendingSnapshot.language / PendingSnapshot.fileId / PendingSnapshot.memory).
  - **[GREEN]**: implement `scheduleSync`, `runWrite`, `flushPendingSync` with `inFlight` and `trailing` per `plan.md` §7.5.
  - **[REFACTOR]**: `lastSyncedAt` never derives from the local clock; gate exits 0.

**Checkpoint**: US1 and US2 both work — a session creates a file and a saved turn needs no manual action.

---

## Phase 5: User Story 3 — Local preferences without leaking secrets (P2)

**Goal**: persist interface language, target language, endpoint, model, timeout, and client id; never persist the API key or any token.

**Independent Test**: set every field, read the raw `localStorage` payload, rehydrate, and assert preferences return while `apiKey` is empty and absent from the payload.

- [X] T018 [US3] Implement the settings store state, defaults, and actions
  - **[RED]**: `src/test/useSettingsStore.test.ts` asserts defaults (`uiLocale` from the resolver with `cached: null, stored: null`, `activeTargetLang: null`, empty `baseUrl`/`model`, `DEFAULT_LLM_TIMEOUT_MS`, empty `googleClientId`) per `data-model.md` §2 SettingsState (SettingsState.uiLocale / SettingsState.activeTargetLang / SettingsState.googleClientId / SettingsState.llmConfig.baseUrl / SettingsState.llmConfig.model), and that `setUiLocale('fr')` is ignored rather than coerced.
  - **[GREEN]**: implement `SettingsState`, `SettingsActions`, and the store in `src/store/useSettingsStore.ts` per `contracts/stores-contract.md` §A.
  - **[REFACTOR]**: no literal locale list duplicated beyond the `UILocale` union; gate exits 0.

- [X] T019 [US3] Implement the persisted allow-list and rehydration sanitization
  - **[RED]**: `src/test/useSettingsStore.test.ts` asserts the raw payload under `compai_settings_v1` contains `uiLocale`, `activeTargetLang`, `baseUrl`, `model`, `timeoutMs`, and `googleClientId`, and contains neither the API key value nor any token; that a corrupted payload (string, array, `null`, `{}`) hydrates to defaults without throwing and without rewriting the key; that `timeoutMs: -1` is replaced while `model` survives (`data-model.md` §2 PersistedSettings, §2 SettingsState.llmConfig.timeoutMs, §2 SettingsState.llmConfig.apiKey).
  - **[GREEN]**: implement `partialize` and `sanitizeSettings` via the `persist` `merge` option per `contracts/stores-contract.md` §A.
  - **[REFACTOR]**: `apiKey` is absent by construction, not by redaction; gate exits 0.

- [X] T020 [US3] Implement partial merge, reset, and the no-Drive assertion
  - **[RED]**: `src/test/useSettingsStore.test.ts` asserts `setLlmConfig({ model })` preserves `baseUrl`, `apiKey`, and `timeoutMs`; `resetSettings()` clears both secrets in memory and rewrites defaults; and that no settings action calls `fetch` (spy asserts zero calls).
  - **[GREEN]**: implement the shallow merge and reset per `contracts/stores-contract.md` §A.
  - **[REFACTOR]**: gate exits 0.

**Checkpoint**: US3 is independently testable without US1 or US2.

---

## Phase 6: User Story 4 — Resilient, recoverable synchronization (P2)

**Goal**: every failure becomes one of five typed codes with a localized key, the pending snapshot survives, and a retry succeeds once the condition clears.

**Independent Test**: drive a save through 401, 429, a transport rejection, and a 404; assert the exact codes, keys, retained snapshot, and a single successful retry.

- [X] T021 [US4] Complete the error mapping table in `src/services/googleDrive.ts`
  - **[RED]**: `src/test/googleDrive.test.ts` asserts `429 → QUOTA_OR_RATE_429` with `httpStatus: 429`, a `TypeError` from `fetch` mapped to `NETWORK_ERROR` with no status, an `AbortError` mapped to `NETWORK_ERROR`, `403`/`404`/`500` mapped to `DRIVE_API_ERROR` with the status, and a `200` with a non-JSON body or a body missing `id`/`modifiedTime` mapped to `DRIVE_API_ERROR` with no status (`data-model.md` §1 DriveErrorInfo.httpStatus / DriveErrorInfo.code / DriveErrorInfo.i18nKey).
  - **[GREEN]**: implement `DRIVE_ERROR_I18N_KEYS`, `createDriveError`, and `mapStatus` per `contracts/drive-contract.md` §E, shared by every request.
  - **[REFACTOR]**: no provider body is read on any non-success path; gate exits 0.

- [X] T022 [US4] Prove no error can leak a secret or a foreign file name
  - **[RED]**: `src/test/googleDrive.test.ts` serializes every produced `DriveError` (each code, with and without `httpStatus`) and asserts the JSON contains none of: the access token, the API key, the client id, a provider error body, `compai_memory_fr-FR.json`, or the word `Bearer`; and that `error.message === error.i18nKey`.
  - **[GREEN]**: no new code if T021 is correct — remove any accidental inclusion found by the assertion (for example a `cause` or a URL in a message).
  - **[REFACTOR]**: the assertion is a permanent regression guard; gate exits 0.

- [X] T023 [US4] Implement snapshot retention, `retrySync`, and error state in the memory store
  - **[RED]**: `src/test/useMemoryStore.test.ts` covers a failed write setting `syncStatus: 'error'` and `errorKey` (`data-model.md` §3 MemoryStoreState.errorKey) while retaining the snapshot; `retrySync()` issuing exactly one write with the retained snapshot and setting `saved` plus the new `lastSyncedAt`; `retrySync()` being a no-op when nothing is pending; and a `TOKEN_EXPIRED_401` load leaving `memory: null` with no cache fallback.
  - **[GREEN]**: implement retention and `retrySync` per `contracts/stores-contract.md` §C.
  - **[REFACTOR]**: no automatic retry loop, no backoff, no timer survives a failure; gate exits 0.

- [X] T024 [US4] Map `TOKEN_EXPIRED_401` on discovery and download
  - **[RED]**: `src/test/googleDrive.test.ts` asserts a `401` on the list call and on the media call each resolves `TOKEN_EXPIRED_401` with key `drive.errors.tokenExpired`, performs no create, and makes exactly one request.
  - **[GREEN]**: route both requests through the shared mapper.
  - **[REFACTOR]**: gate exits 0.

**Checkpoint**: every failure path is typed, localized, and recoverable.

---

## Phase 7: User Story 5 — Language switch without leaks or races (P3)

**Goal**: a late response can never apply one language's data to another, and the German snapshot is neither applied to French nor lost.

**Independent Test**: start a `de-DE` load with a deferred boundary, switch to `fr-FR`, resolve German last, and assert the store stays French; repeat with a delayed German save.

- [X] T025 [US5] Implement the `activeRequestId` generation guard on loads
  - **[RED]**: `src/test/useMemoryStore.test.ts` starts a load for `de-DE`, starts one for `fr-FR`, resolves French then German, and asserts `activeTargetLang`, `memory.language_config.target_language.code`, `syncStatus`, and `errorKey` all describe French (`data-model.md` §3 MemoryStoreState.activeRequestId); plus two loads of the same language in quick succession applying only the latest.
  - **[GREEN]**: increment `activeRequestId` before each request and compare both the id and the language before applying a response per `plan.md` §7.5.
  - **[REFACTOR]**: a discarded response changes no field; gate exits 0.

- [X] T026 [US5] Flush the previous language on switch and isolate a late save
  - **[RED]**: `src/test/useMemoryStore.test.ts` asserts a pending `de-DE` snapshot is flushed as exactly one write when switching to `fr-FR`, and that resolving that write late changes none of the French `syncStatus`, `lastSyncedAt`, `driveFileId`, or `errorKey`.
  - **[GREEN]**: await `flushPendingSync()` before clearing state, and gate every write completion on the snapshot language per `contracts/stores-contract.md` §C.
  - **[REFACTOR]**: one pending slot, no cross-language write; gate exits 0.

- [X] T027 [US5] Implement the same-language short-circuit and force reload
  - **[RED]**: `src/test/useMemoryStore.test.ts` asserts a repeated `loadLanguageMemory('de-DE')` issues zero port calls and leaves the record deeply equal, while `{ force: true }` issues exactly one call and clears the previous state first.
  - **[GREEN]**: implement both branches.
  - **[REFACTOR]**: gate exits 0.

- [X] T028 [US5] Implement `connectDrive` materialisation, `disconnectDrive`, and `reset`
  - **[RED]**: `src/test/useMemoryStore.test.ts` asserts `connectDrive` with a loaded language finds-or-creates the file, adopts `driveFileId`, marks the snapshot dirty, and flushes it; that a connected save therefore never receives an empty file id; that `disconnectDrive` clears the token and `driveFileId`, sets `offline`, and keeps memory; that `reset` clears the timer, the token, and only the active language cache key; and that a blank token throws `/invalid_token/` (`data-model.md` §1 DriveSession.accessToken, §5 I1, I5).
  - **[GREEN]**: implement the three lifecycle actions per `contracts/stores-contract.md` §C, including the A7 materialisation.
  - **[REFACTOR]**: no timer survives reset (`rg "setTimeout" src/store/useMemoryStore.ts` shows only the debounce assignment); gate exits 0.

**Checkpoint**: rapid switching is safe in both directions.

---

## Phase 8: User Story 6 — Fully translatable synchronization states (P3)

**Goal**: every sync state renders in the active locale, with no raw key and no untranslated sentence.

**Independent Test**: load both dictionaries, assert the 12 keys exist with non-empty leaves, delete one key in a temporary copy, and confirm the existing parity check names it.

- [X] T029 [US6] Add the dictionary-coverage test
  - **[RED]**: `src/test/driveI18n.test.ts` walks the 12 dotted paths from `contracts/i18n-contract.md` §A in `es.json` and `en.json` and asserts each leaf is a non-empty trimmed string; it fails until T005's keys are complete (it passes as soon as they are — the RED proof is a temporary deletion in this task's note).
  - **[GREEN]**: no production code; if a leaf is missing, complete T005's dictionaries.
  - **[REFACTOR]**: mirrors the existing `llm.errors.*` test style; gate exits 0.

- [X] T030 [US6] Prove the existing parity check covers the new keys
  - **[RED]**: `src/test/driveI18n.test.ts` builds an in-memory copy of `es` without `drive.errors.quota` and asserts `diffDictionaries` reports exactly one `missing` issue naming that key and `en`, then repeats with a placeholder on one side and a numeric leaf, asserting `placeholder` and `type`.
  - **[GREEN]**: no production code; reuse `diffDictionaries` from `src/services/localeParity.ts`.
  - **[REFACTOR]**: no second parity mechanism is introduced; gate exits 0.

- [X] T031 [US6] Extend the no-hardcoded-copy audit to the new modules
  - **[RED]**: `src/test/noLiteralAudit.test.ts` gains an assertion that none of the 12 shipped strings appears in any file matched by the existing `src/{components,services,store}/**/*.{ts,tsx}` glob, and that `drive.errors.` literals appear only as key constants.
  - **[GREEN]**: replace any accidental inline sentence found with a key reference.
  - **[REFACTOR]**: gate exits 0.

**Checkpoint**: all six stories are independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T032 [P] Run the quickstart slices end to end
  - **[RED]**: execute the seven slices in `quickstart.md` manually and record any expected outcome that does not hold.
  - **[GREEN]**: close each gap in the owning test file, not in the guide.
  - **[REFACTOR]**: `quickstart.md` and the suite agree; gate exits 0.

- [X] T033 [P] Audit secrets and storage boundaries
  - **[RED]**: add a static assertion in `src/test/useSettingsStore.test.ts` that `rg -n "apiKey" src/store/useSettingsStore.ts` occurrences sit only inside state and actions, never inside `partialize`, and that `rg -n "localStorage" src` resolves to `memoryCache.ts` and `useSettingsStore.ts` only.
  - **[GREEN]**: fix any stray storage access.
  - **[REFACTOR]**: `data-model.md` §5 I6 holds; gate exits 0.

- [X] T034 Run the full gate and close the feature
  - **[RED]**: run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint` and confirm the current exit codes.
  - **[GREEN]**: fix every non-zero exit; `rg -n ": any\b|<any>" src` returns nothing.
  - **[REFACTOR]**: all three commands exit 0; the feature is done only then.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: starts immediately. T001 gates the RED step of T004 and T005, because the spec text must stop saying "exactly four".
- **Foundational (Phase 2)**: T004, T005, and T006 are mutually independent and block every story.
- **US1 (Phase 3)**: after Phase 2. Blocks US2, US4, US5.
- **US2 (Phase 4)**: after US1 (needs the store and the adapter).
- **US3 (Phase 5)**: after Phase 2 only — parallel with US1 and US2.
- **US4 (Phase 6)**: after US1 and US2.
- **US5 (Phase 7)**: after US4 (uses the retry and error state).
- **US6 (Phase 8)**: after T005; otherwise independent.
- **Polish (Phase 9)**: after the stories you intend to ship.

### Task-level edges

```text
T001 -> T004, T005
T002 -> T010 (LoadContext native language)
T003 -> T012, T018
T004 -> T007 -> T009 -> T010 -> T011 -> T012
T005 -> T029, T030, T031
T006 -> T012, T016
T012 -> T014 -> T015 -> T016 -> T017
T012 -> T013 -> T017
T011 -> T013
T017 -> T023 -> T026
T018 -> T019 -> T020
T021 -> T022, T024
T012 -> T025 -> T026 -> T027 -> T028
```

### Parallel Opportunities

- **Foundational**: `T004`, `T005`, `T006` run in parallel (three different files).
- **After Phase 2**: `T007` (adapter) and `T018` (settings) start in parallel; `T029` depends only on `T005`.
- **Within US2**: `T014` and `T015` touch the same merge module, so they run sequentially; `T013` (adapter) is parallel with both.
- **Polish**: `T032` and `T033` run in parallel.

### Parallel Example

```bash
# Phase 2, three independent files
Task: "T004 Create src/types/drive.ts"
Task: "T005 Add drive.* keys and LOCALE_KEYS"
Task: "T006 Implement src/store/memoryCache.ts"

# After US1 lands, two workstreams
Stream A: T013 → T017 (save path and debounce)
Stream B: T018 → T019 → T020 (settings)
```

---

## Implementation Strategy

### MVP first

1. T001–T003 (setup), then T004–T006 (foundational).
2. T007–T012 (US1). **Stop and validate** with `src/test/googleDrive.test.ts` and the US1 slice of `src/test/useMemoryStore.test.ts`.
3. That is the shippable MVP: one language file found or created, validated through Feature 001.

### Incremental delivery

1. Foundation ready.
2. US1 → demo: a session with a real file.
3. US2 → demo: a turn saved without a button.
4. US3 → demo: settings survive a reload with no secret on disk.
5. US4 → demo: a throttled save recovers on retry.
6. US5 → demo: switching mid-request shows only the new language.
7. US6 → demo: every badge renders in both locales.

### Notes

- `pnpm tsc` is `tsc -b --noEmit`; `pnpm tsc --noEmit` appends a duplicate flag and is harmless.
- `src/test/i18n-types.test.ts` and `src/config/defaultMemory.ts` are edited by this feature on purpose; the edits are listed in `plan.md` §R0 and are extensions, not weakened assertions.
- A test may never be loosened to make an implementation pass. If a criterion is wrong, amend `spec.md` first.
- Commit after each task; each task ends with the full gate green.
