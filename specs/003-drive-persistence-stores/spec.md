# Feature Specification: Google Drive Isolated Persistence & Zustand State Stores

**Feature Branch**: `003-drive-persistence-stores`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Feature 003: Google Drive Isolated Persistence & Zustand State Stores. Especifica tres módulos desacoplados sobre la base de Features 001 y 002: (1) Google Drive Client Adapter (src/services/googleDrive.ts) con OAuth2 client-side vía GIS, scope drive.file, aislamiento estricto por idioma, operaciones atómicas tipadas findOrCreateMemoryFile/saveMemoryFile y errores tipados mapeados a i18n; (2) Settings Store (src/store/useSettingsStore.ts) con Zustand v5 + persist en localStorage, que nunca serializa apiKey ni googleClientId; (3) Second Brain Memory Store (src/store/useMemoryStore.ts) con loadLanguageMemory, applyTurnUpdates fusionando ledger y collocations de forma inmutable con sync debounced, y updatePedagogyConfig; (4) paridad i18n de los nuevos estados de sincronización. Incluye contratos TypeScript exactos, criterios Given/When/Then y casos límite negativos."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un archivo de memoria por idioma, encontrado o creado en Drive (Priority: P1)

A learner connects their own Google Drive and starts studying a target language. CompAI looks for exactly one file named for that language, reuses it when present, and creates it with a complete default memory when absent. No other language file is read, written, or renamed.

**Why this priority**: Drive is the only durable store in a zero-backend product. If discovery is ambiguous or if one language's file can be overwritten by another language's session, the learner loses their error history permanently. This story is the foundation the other three modules depend on.

**Independent Test**: With a stubbed Drive boundary, run discovery for `de-DE` against an empty corpus, then for `en-US` against a corpus that already contains `compai_memory_de-DE.json`; verify exactly one create for the new language, one read of the exact-name file for the existing language, and zero operations on any other filename.

**Acceptance Scenarios**:

1. **Given** a connected Drive session and no file named `compai_memory_de-DE.json`, **When** the learner starts a `de-DE` session with a default memory factory, **Then** exactly one file is created with that exact name, its content is the factory memory validated against the current schema, and the result carries the new file id and creation timestamp.
2. **Given** an existing `compai_memory_de-DE.json` whose content is valid and current, **When** the learner starts a `de-DE` session, **Then** the file is downloaded, passed through the Feature 001 defensive validation and migration, and returned unchanged with origin `stored` and zero diagnostics.
3. **Given** an existing `compai_memory_fr-FR.json` and a request for `de-DE`, **When** discovery runs, **Then** the French file is never downloaded, modified, or named in any request, and only the exact `de-DE` name is searched.
4. **Given** two non-trashed files whose names both equal `compai_memory_en-US.json`, **When** discovery runs, **Then** exactly one is selected deterministically (most recent modification time first, then file id ascending), and the outcome is repeatable across runs.
5. **Given** a connected session that has been idle longer than its access token lifetime, **When** discovery runs, **Then** the adapter returns `TOKEN_EXPIRED_401` with `drive.errors.tokenExpired` and performs no file creation.
6. **Given** no Drive session at all, **When** the learner starts a language session, **Then** no Drive request is attempted, the memory is built from the factory in memory, the sync status is `offline`, and no error key is set.

---

### User Story 2 - Guardado automático de lo aprendido en cada turno (Priority: P1)

After each study turn, CompAI records the newly observed errors and collocations into the language's memory. A repeating pattern increases its frequency instead of duplicating, a known collocation is not added twice, and the update reaches Drive automatically without the learner pressing save.

**Why this priority**: The error ledger is the product's entire pedagogical value. Without deterministic merging and reliable autosave, recurrence counts are wrong and progress silently disappears.

**Independent Test**: Apply two turns that contain an overlapping error pattern and a duplicate collocation to a frozen memory record; verify frequency increments once per occurrence, `last_seen` advances deterministically, no duplicate entries appear, the original record is not mutated, and exactly one save is issued per debounce window.

**Acceptance Scenarios**:

1. **Given** an active ledger entry for category `grammar` and pattern `"ich habe gegangen"`, **When** a turn reports the same category and pattern in a different case with extra surrounding whitespace, **Then** the entry's `occurrences` increases by one, `last_seen` becomes the current date, its `correction` is replaced by the latest non-empty correction, and no second entry is created.
2. **Given** a resolved ledger entry whose pattern reappears, **When** the turn is applied, **Then** the same entry returns to status `active`, keeps its original `id`, and increments its frequency.
3. **Given** an empty ledger, **When** a turn reports an error with category `lexis`, pattern `"make a photo"`, and correction `"take a photo"`, **Then** one entry is appended with `occurrences` = 1, status `active`, a deterministic identifier, and `last_seen` equal to the injected current date.
4. **Given** a turn that reports the same new pattern twice in one batch, **When** the batch is applied, **Then** exactly one entry is created whose `occurrences` equals 2.
5. **Given** an existing collocation whose expression matches a suggestion after trimming and case folding, **When** the suggestion is applied, **Then** the collocations array is unchanged in length and the existing entry is preserved.
6. **Given** a new collocation suggestion, **When** it is applied, **Then** one entry is appended with status `learning`, a deterministic identifier, the suggested expression, and the suggested meaning.
7. **Given** three applied turns within one debounce window, **When** the window elapses or the flush action is called, **Then** exactly one write is sent to Drive containing the merged result of all three turns.
8. **Given** a turn with empty `new_errors` and empty `suggested_collocations`, **When** it is applied, **Then** the memory record is unchanged (deep equality), no sync is scheduled, and no Drive request occurs.

---

### User Story 3 - Preferencias locales sin filtrar secretos (Priority: P2)

A learner configures the interface language, target language, model endpoint, API key, and Google client id. Preferences survive a reload. The API key and the Google client id never leave the browser, are never written to disk-backed storage, and are never included in any Drive request.

**Why this priority**: Local configuration is required before any session can start, and a leak of the API key or client id would violate the product's privacy guarantee. It is P2 because a session can be inspected without it, but it must ship before real use.

**Independent Test**: Set every settings field, force persistence, read the raw persisted payload, and inspect every Drive request body; verify the preferences are restored after a simulated reload while the API key and Google client id appear in neither location.

**Acceptance Scenarios**:

1. **Given** default settings, **When** the learner sets `uiLocale` to `en` and `activeTargetLang` to `fr-FR`, **Then** both values are readable immediately and survive a simulated page reload.
2. **Given** an API key and a Google client id are set, **When** the persisted payload is serialized, **Then** it contains the Google client id but neither the key value nor any authorisation token.
3. **Given** an API key is set and a memory save is issued, **When** the request body is inspected, **Then** the body contains exactly the six memory fields and zero configuration or credential fields.
4. **Given** `llmConfig` is partially updated with only `model`, **When** the update is applied, **Then** `baseUrl`, `apiKey`, and `timeoutMs` keep their previous values.
5. **Given** the persisted payload is loaded into a fresh process, **When** the store rehydrates, **Then** `uiLocale`, `activeTargetLang`, `baseUrl`, `model`, `timeoutMs`, and `googleClientId` are restored while `apiKey` is empty and must be re-entered.
6. **Given** a corrupted or non-object persisted payload, **When** the store hydrates, **Then** it falls back to the documented defaults without throwing and does not overwrite the payload until the next explicit settings change.

---

### User Story 4 - Sincronización resistente y recuperable (Priority: P2)

The learner's token expires mid-save, Drive throttles the app, the network drops, or the remote file was deleted. CompAI keeps the learner's latest work, shows one localized status, and offers a retry that succeeds once the condition clears.

**Why this priority**: A Drive boundary that fails silently or loses the pending write turns a transient network error into permanent data loss. Typed, localizable failures are required before any UI can react.

**Independent Test**: Drive a save through 401, 429, transport rejection, and a 404 response in sequence; verify each produces the exact typed code and i18n key, that the pending memory is retained, and that a subsequent successful retry persists the same snapshot.

**Acceptance Scenarios**:

1. **Given** a save in flight, **When** Drive responds with status `401`, **Then** the result is `TOKEN_EXPIRED_401` with key `drive.errors.tokenExpired`, the sync status becomes `error`, and the pending memory snapshot is retained.
2. **Given** a save in flight, **When** Drive responds with status `429`, **Then** the result is `QUOTA_OR_RATE_429` with key `drive.errors.quota` and the pending snapshot is retained.
3. **Given** a save in flight, **When** the transport rejects before any response, **Then** the result is `NETWORK_ERROR` with key `drive.errors.network` and no raw transport text is exposed.
4. **Given** a save of an existing file, **When** Drive responds with status `404` or another unexpected non-success status, **Then** the result is `DRIVE_API_ERROR` with key `drive.errors.api` and the HTTP status recorded.
5. **Given** a retained pending snapshot after a failure, **When** the learner retries and Drive succeeds, **Then** exactly one write is issued, the sync status becomes `saved`, and `lastSyncedAt` is the new modification time.
6. **Given** a typed Drive failure, **When** the error is inspected, **Then** its message equals its i18n key and contains no provider body, no access token, no API key, and no file name from another language.

---

### User Story 5 - Cambio de idioma sin fugas ni carreras (Priority: P3)

The learner switches from German to French while a load or a save is still in flight. The screen ends on French, French data only, and the German update is neither applied to the French record nor lost.

**Why this priority**: Instant language switching is a normal interaction. Without explicit request isolation, a late response can show German memory under a French header or overwrite French data with German data.

**Independent Test**: Start a load for `de-DE` with a controllable delayed boundary, switch to `fr-FR`, resolve the German load afterwards, and verify the store state remains French; repeat with a delayed German save and verify the French record is untouched while the German snapshot is still written.

**Acceptance Scenarios**:

1. **Given** an in-flight load for `de-DE`, **When** the learner switches to `fr-FR` before the German response resolves, **Then** the German response is discarded, the active language is `fr-FR`, and `memory` contains only the French record.
2. **Given** a pending debounced save for `de-DE`, **When** the learner switches to `fr-FR`, **Then** the German snapshot is flushed immediately as one write, and its completion does not change `syncStatus`, `lastSyncedAt`, `driveFileId`, or `errorKey` of the French session.
3. **Given** the same language is already loaded, **When** `loadLanguageMemory` is called again without a force option, **Then** no network request is issued and the record is unchanged; with the force option, exactly one request is issued and the previous state is cleared first.
4. **Given** two loads for different languages are started in quick succession, **When** the earlier one resolves last, **Then** only the response matching the current sequence and language is applied.
5. **Given** a switch to a language whose request fails, **When** the failure resolves, **Then** the previous language's memory is not restored as a fallback, the new language starts empty, and the typed error key is surfaced.

---

### User Story 6 - Estados de sincronización completamente traducibles (Priority: P3)

A learner using the interface in Spanish or English sees every sync state — idle, syncing, saved, offline, error, token expired, throttled, network failure, and general API failure — in the selected language, with no raw key and no untranslated text.

**Why this priority**: The sync layer is the first place where asynchronous failure becomes visible. Missing keys would leak raw key paths precisely when the learner needs reassurance.

**Independent Test**: Load both dictionaries, assert the exact new key set exists in both with non-empty leaves, delete one key from one dictionary in a temporary copy, and verify the existing parity check fails and names the key and file.

**Acceptance Scenarios**:

1. **Given** both dictionaries contain `drive.status.syncing` and `drive.errors.network`, **When** the existing parity check runs, **Then** it passes with zero differences.
2. **Given** `drive.errors.quota` exists only in the Spanish dictionary, **When** the parity check runs, **Then** it fails and names the key and `en`.
3. **Given** a sync failure returns `drive.errors.tokenExpired`, **When** the interface resolves that key in the active locale, **Then** a non-empty localized message is rendered and no literal English or Spanish sentence is embedded in a store or service.
4. **Given** the compiled key list of supported locale keys, **When** the type-level audit runs, **Then** every new Drive key is included and a missing key fails type-checking.

---

### Edge Cases

Negative and boundary cases that MUST be absorbed by a typed result or a documented fallback, never by an unhandled rejection or by a destructive write:

- **Token expires mid-save**: the write fails as `TOKEN_EXPIRED_401`, the pending snapshot stays in memory, the remote file is not partially written, and a retry after re-authentication issues exactly one new write.
- **Token expires mid-load**: the load fails as `TOKEN_EXPIRED_401`; the store clears the in-flight state, leaves `memory` empty for the new language, sets `errorKey` to `drive.errors.tokenExpired`, and never fabricates a factory record that could later overwrite the real file.
- **Rapid language switch mid-request**: stale responses are discarded by sequence and language comparison; no German entry may appear in the French ledger and no French entry may appear in the German ledger.
- **Corrupt remote JSON** (truncated, invalid, trailing comma): the defensive loader returns the factory memory with diagnostic `invalid_json`; the remote file is left byte-identical; the store reports origin `factory`, status `idle`, and zero error key; the existing `memory.notices.*` keys explain that defaults were applied.
- **Empty remote file (0 bytes)**: same as corrupt JSON with diagnostic `empty_file`; no write.
- **Future `schema_version`**: factory memory with `unsupported_future_version`; zero writes to the remote file.
- **Remote content belongs to another language**: factory memory with `language_mismatch`; the file is left untouched and the active language's identity is preserved.
- **Local mode without a Drive session**: load reads the language's cache key when present and otherwise creates an in-memory factory record, merges turns normally, reports status `offline`, issues zero network requests, and never throws; every effective change is mirrored to the language's cache key, and a flush in local mode is a no-op that keeps the pending state and issues no request.
- **Drive throttling (429) repeated across retries**: each attempt returns `QUOTA_OR_RATE_429`; the snapshot is retained; no exponential backoff or automatic retry is invented.
- **Save with no active memory**: the action is a no-op; status stays `idle`; zero requests.
- **Save after the remote file was deleted (404)**: `DRIVE_API_ERROR` with the status recorded; the file id is retained; no silent recreation with a new file id.
- **Multiple files sharing the exact language name**: deterministic newest-first selection; the losing duplicates are never deleted or modified.
- **Duplicate or conflicting updates in one batch**: existing pattern increments by the number of occurrences in the batch; duplicate collocations collapse to one entry; the result is independent of suggestion order.
- **Unicode and case variants of a pattern or expression**: comparison uses trimming plus case folding; `"Straße"` and `"STRASSE"` are not required to match (no locale-specific folding beyond simple case folding), while `"Make a photo"` and `"  make a photo  "` MUST match.
- **Pattern that normalizes to an empty string**: the suggestion is dropped, reported as a dropped update, and no entry is created.
- **Concurrent turn applications while a save is in flight**: writes are serialized; after the in-flight write completes, at most one trailing write is issued for the latest snapshot; `lastSyncedAt` is never set to an older modification time than the current one.
- **Invalid or hostile language code** (empty, non-string, containing quotes, slashes, `..`, control characters, or characters outside `A-Z a-z 0-9 -`): rejected with a `TypeError` whose message contains `invalid_language_code` before any request is built; no request leaves the client.
- **Empty Google client id**: token request throws a `TypeError` whose message contains `invalid_google_client_id`; no script is loaded and no network call is made.
- **User denies Drive consent**: a `DRIVE_API_ERROR` with `drive.errors.api`; no partial session is stored.
- **The identity script fails to load or is blocked**: a `GIS_NOT_LOADED` with `drive.errors.gisNotLoaded`; no request is made and no partial session is stored.
- **Settings payload corrupted or not an object**: documented defaults are used; no throw; the payload is not rewritten until the next explicit change.
- **Unsupported `uiLocale` written into settings**: the Feature 001 locale resolver governs the rendered locale; the store does not invent a parallel resolver.
- **Persisted settings from an older version**: rehydration keeps known valid fields, replaces invalid ones with defaults, and never restores absent secrets.
- **Clock moves backwards between saves**: `lastSyncedAt` is taken from the Drive modification time, not the local clock, so it remains monotonic with the remote file.
- **Sign out or reset while a debounced save is pending**: the pending timer is cancelled without issuing a write; no timer survives the reset.

## Requirements *(mandatory)*

### Functional Requirements

#### A. Google identity, scope, and token acquisition

- **FR-001**: The system MUST define a single client-side authorization flow using Google Identity Services that requests exactly the scope `https://www.googleapis.com/auth/drive.file`. No broader Drive scope, no `drive.readonly`, no `drive` scope, and no server-side exchange may be used.
- **FR-002**: The authorization flow MUST accept the user-supplied Google client id and MUST return a typed result carrying an access token, its absolute expiry instant, and the granted scope. An empty, non-string, or whitespace-only client id MUST throw a `TypeError` whose message contains `invalid_google_client_id` before loading any identity script or issuing any request.
- **FR-003**: The identity boundary MUST be injectable and stubbed in tests; no test may load a real Google script, open a consent window, or contact Google.
- **FR-004**: Access tokens MUST be held only in memory for the lifetime of a session. They MUST NOT be persisted in browser storage, written to Drive, embedded in a memory file, logged, or included in any error message.
- **FR-005**: The adapter MUST treat token validity as unknown until a Drive response proves otherwise; it MUST NOT pre-emptively reject a request by comparing the local clock with the token expiry, and it MUST map an HTTP `401` to `TOKEN_EXPIRED_401`.

#### B. Strict per-language file isolation

- **FR-006**: The system MUST derive the remote file name as exactly `compai_memory_<langCode>.json`, where `<langCode>` is the active target language code verbatim and case-preserving (`en-US`, `de-DE`, `fr-FR`, `zh-CN`).
- **FR-007**: The system MUST embed the active language file name in every discovery and creation request. It MUST NOT enumerate, download, cache, or write any other language's file.
- **FR-008**: A language code MUST be validated before any request is constructed. Valid codes contain only ASCII letters, digits, and hyphens, are non-empty, and do not start or end with a hyphen. Any other value MUST throw a `TypeError` whose message contains `invalid_language_code` and MUST issue zero requests.
- **FR-009**: Discovery MUST search only non-trashed files whose name equals the exact expected name, optionally constrained to a configured folder id when one is provided; when no folder id is configured the search MUST be unscoped.
- **FR-010**: When several matching files exist, the adapter MUST select deterministically: most recent modification time first, then file id ascending. The selection MUST NOT depend on the order returned by the remote service.
- **FR-011**: Discovery MUST NOT modify, rename, trash, or write any file. A discovery that returns an existing file is a read-only operation.

#### C. Atomic typed operations

- **FR-012**: The system MUST expose `DriveResult<T>`, a discriminated result whose success branch carries `data` and whose failure branch carries a typed `DriveError`. No operation may reject with an untyped error for an expected Drive or network condition.
- **FR-013**: `findOrCreateMemoryFile(token, langCode, options?, deps?)` MUST:
  1. validate the language code and build the exact file name;
  2. search for the exact name;
  3. if found, download the raw content and pass it through the Feature 001 defensive validation and migration before returning the memory, origin, diagnostics, file id, and modification time;
  4. if absent, build the default memory with Feature 001's `createDefaultMemory`, serialize it, validate those exact serialized bytes with the same defensive validator using the active language context, create it through a multipart upload as a new `application/json` file named exactly `compai_memory_<langCode>.json`, and return the created file id, creation modification time, origin `factory`, and the validation diagnostics;
  5. never write when a file was found, regardless of how malformed its content is.
- **FR-014**: `findOrCreateMemoryFile` MUST return the Feature 001 `LoadResult` fields unchanged and MUST NOT build a parallel validator, locale resolver, preset table, or repair policy. Where the user-facing name `validateAndMigrateMemory` is used, it MUST delegate to the existing Feature 001 defensive load function and its normalization step, extended only with the active-language context required by that function.
- **FR-015**: `saveMemoryFile(token, fileId, memory, deps?)` MUST update the existing file's JSON content through a `PATCH` multipart request (`uploadType=multipart`) and return the new file id and modification time. It MUST NOT create a second file, MUST NOT change the file's name, and MUST NOT fall back to a create when the target file is missing.
- **FR-016**: The memory payload written to Drive MUST be produced by a strict serialization function that emits exactly the six `CompAIMemory` top-level fields. Unknown extra keys, store state, settings, credentials, diagnostics, and sync metadata MUST NOT be serialized.
- **FR-017**: Both operations MUST be atomic from the caller's perspective: they either return a success result with complete metadata or a failure result, and they MUST NOT leave the caller with a partially applied mutation. The store, not the adapter, decides whether a failed save is retried.
- **FR-018**: A save whose `fileId` is empty or non-string MUST throw a `TypeError` whose message contains `invalid_file_id` and MUST issue zero requests.

#### D. Typed Drive errors and localization

- **FR-019**: The system MUST define exactly five error codes: `TOKEN_EXPIRED_401`, `QUOTA_OR_RATE_429`, `NETWORK_ERROR`, `DRIVE_API_ERROR`, and `GIS_NOT_LOADED`. Every failure MUST use one of these codes; no untyped rejection may escape the adapter.
- **FR-020**: HTTP `401` MUST map to `TOKEN_EXPIRED_401`; HTTP `429` MUST map to `QUOTA_OR_RATE_429`; a transport rejection or an aborted request MUST map to `NETWORK_ERROR`; any other non-success status, including `403`, `404`, `500`, and malformed success bodies, MUST map to `DRIVE_API_ERROR` with the HTTP status recorded when one exists.
- **FR-021**: Each typed error MUST expose `code`, `i18nKey`, optional `httpStatus`, and a `message` equal to the `i18nKey`. It MUST NOT contain a provider response body, request headers, the access token, the API key, the Google client id, or the name of a non-active language file.
- **FR-022**: The error-to-key mapping MUST be exactly: `TOKEN_EXPIRED_401` → `drive.errors.tokenExpired`, `QUOTA_OR_RATE_429` → `drive.errors.quota`, `NETWORK_ERROR` → `drive.errors.network`, `DRIVE_API_ERROR` → `drive.errors.api`, `GIS_NOT_LOADED` → `drive.errors.gisNotLoaded`.
- **FR-023**: The adapter MUST NOT display, log, or return raw provider error text. User-facing text MUST resolve through the i18n key.

#### E. Local settings store

- **FR-024**: The settings store MUST manage exactly four state groups: `uiLocale`, `activeTargetLang`, `llmConfig` (`baseUrl`, `apiKey`, `model`, `timeoutMs`), and `googleClientId`. It MUST NOT hold memory records, error ledgers, collocations, access tokens, or sync status.
- **FR-025**: Defaults MUST be: `uiLocale` resolved through the Feature 001 locale resolver, `activeTargetLang` null, `llmConfig` with empty `baseUrl`, empty `apiKey`, empty `model`, and a finite positive default timeout, and `googleClientId` empty.
- **FR-026**: The store MUST persist `uiLocale`, `activeTargetLang`, `baseUrl`, `model`, `timeoutMs`, and `googleClientId` under one stable versioned storage key, `compai_settings_v1`. `apiKey` MUST be excluded from every persisted payload and MUST be in-memory only for the lifetime of the page. The Google client id is public by design and MAY be persisted.
- **FR-027**: Partial updates MUST merge, not replace: updating one `llmConfig` field MUST preserve the others. Updating `uiLocale` MUST accept only the supported locales and MUST NOT alter the memory record.
- **FR-028**: Rehydration MUST validate the persisted shape. A missing, corrupted, or non-object payload MUST fall back to defaults without throwing; invalid individual fields MUST be replaced by their defaults while valid siblings are preserved.
- **FR-029**: No settings value other than the six serialized memory fields may ever be included in a Drive request. A settings update MUST NOT trigger a Drive request by itself.

#### F. Memory store state and lifecycle

- **FR-030**: The memory store MUST expose `memory` (`CompAIMemory | null`), `origin` (`stored | factory | null`), `activeTargetLang` (string or null), `driveFileId` (string or null), `syncStatus` (`idle`, `syncing`, `saved`, `error`, `offline`), `lastSyncedAt` (ISO-8601 string or null), `errorKey` (a Drive i18n key or null), `noticeKey` (a Drive notice key or null), `activeRequestId` (a monotonically increasing integer), `isDirty` (boolean), plus the last load diagnostics.
- **FR-031**: The store MUST be created through a factory that accepts an injectable Drive port, memory factory, clock, debounce duration, cache port, and language-publication callback. Tests MUST be able to drive every path without a real Drive account, wall-clock dependence, or module-level singleton state; the debounce window is advanced with the test runner's fake timers.
- **FR-032**: `loadLanguageMemory(langCode, options?)` MUST:
  1. throw a `TypeError` containing `invalid_target_language_code` for an empty or non-string code, making no state change and no request;
  2. resolve without any request when the same language is already loaded and the force option is not set;
  3. increment the monotonic `activeRequestId`, clear `memory`, `origin`, `driveFileId`, `lastSyncedAt`, `errorKey`, `noticeKey`, and `diagnostics`, and set `syncStatus` to `syncing` before starting the request;
  4. start the pending debounced write for the previous language before clearing its state, without blocking the switch on its completion; that write's completion MUST be ignored when its snapshot language no longer matches the active language;
  5. with an active Drive session, call `findOrCreateMemoryFile` for the exact language, adopt the returned memory, file id, origin, and diagnostics, seed `lastSyncedAt` from the returned modification time, and mirror the record to the language's cache key;
  6. without an active Drive session, read the language's cache key and adopt it when it validates, otherwise build an in-memory factory record; set `syncStatus` to `offline` and issue zero requests in both cases;
  7. apply a response only when its `activeRequestId` still matches the current value and its language still equals the active language, discarding every stale response without changing any observable field;
  8. set `syncStatus` to `idle` after a successful load; on a typed failure set `syncStatus` to `error` and `errorKey` from the failure, and adopt the cached record only for `NETWORK_ERROR` or `QUOTA_OR_RATE_429`, leaving `memory` empty for every other code and never restoring the previous language's record.
- **FR-033**: A successful load MUST publish the loaded language through the injected `onLanguageLoaded` callback so the application can persist it in the settings store's `activeTargetLang`. The store factory MUST NOT import or mutate any other store.
- **FR-034**: `connectDrive(session)` MUST accept an access token, mark the session active, find or create the active language's file, adopt its id, and flush the in-memory record to it under last-write-wins; it MUST NOT discard the in-memory memory. `disconnectDrive()` MUST discard the token, clear the Drive-derived file id, and set `syncStatus` to `offline` while preserving the in-memory memory and any pending snapshot. `reset()` MUST cancel pending timers, drop the token, clear the active language's cache key, clear all state, and restore the documented defaults.
- **FR-035**: The access token MUST NOT be serialized by either store and MUST be dropped on reset or disconnect.

#### G. Turn merging and pedagogy updates

- **FR-036**: `applyTurnUpdates(updates)` MUST merge `new_errors` into `error_ledger` and `suggested_collocations` into `collocations` as a pure, immutable transformation: every affected array and entry is replaced, the input memory object is never mutated, and no other field changes.
- **FR-037**: Error matching MUST compare the category exactly and the pattern after trimming and simple case folding. On a match, the existing entry keeps its `id`, increments `occurrences` by the number of matching suggestions in the batch, sets `last_seen` to the current date, adopts the latest non-empty correction, and changes `status` to `active`. A resolved entry that reappears is reactivated, not duplicated.
- **FR-038**: A new error entry MUST use `occurrences` equal to its batch count, status `active`, the suggestion's category, pattern, and correction, and a deterministic identifier derived from the category and normalized pattern with a numeric suffix on collision. A suggestion whose normalized pattern is empty MUST be dropped without creating an entry and without issuing a request.
- **FR-039**: Collocation matching MUST compare the expression after trimming and simple case folding. A matching suggestion MUST leave the existing entry unchanged. A new entry MUST use status `learning`, the suggested expression and meaning, and a deterministic identifier with a numeric suffix on collision. A suggestion with an empty normalized expression or empty meaning MUST be dropped without creating an entry and without issuing a request.
- **FR-040**: The merge MUST be order-independent for the purpose of counts: applying a batch in any order yields the same entries, frequencies, and identifiers.
- **FR-041**: A batch with no effective changes MUST leave the memory deeply equal, schedule no sync, and issue no request. A batch with effective changes MUST schedule exactly one debounced write per window, retaining the latest snapshot.
- **FR-042**: `updatePedagogyConfig(patch)` MUST accept a partial patch over `register`, `domain_context`, `strictness`, `current_level`, and `target_level`. Enum values MUST be strictly validated without coercion; an invalid value MUST throw a `TypeError` whose message contains `invalid_pedagogy_patch`, make no state change, and issue no request. A valid patch MUST apply immutably and schedule the same debounced write as a turn update.
- **FR-043**: The debounce duration MUST default to a finite positive value and MUST be configurable for tests, including zero for immediate scheduling. A non-finite, negative, or non-number duration MUST throw a `TypeError` whose message contains `invalid_memory_store_config` at store creation.
- **FR-044**: Writes MUST be serialized. While a write is in flight, further changes MUST NOT start a second concurrent write; after completion, at most one trailing write MUST be issued with the latest snapshot. `lastSyncedAt` MUST only ever be set from a successful save's modification time and MUST never move backwards.
- **FR-045**: `flushPendingSync()` MUST cancel the pending timer and, when a pending snapshot exists and a Drive session is active, issue exactly one write and await its result. In local mode it MUST be a no-op that retains the snapshot. `retrySync()` MUST re-issue the retained pending snapshot exactly once and update status and error key from the outcome.

#### H. Synchronization localization and parity

- **FR-046**: `src/locales/es.json` and `src/locales/en.json` MUST both contain this exact structure, with non-empty, user-facing translations of comparable meaning:

  ```json
  {
    "drive": {
      "status": {
        "idle": "…",
        "syncing": "…",
        "saved": "…",
        "error": "…",
        "offline": "…"
      },
      "errors": {
        "tokenExpired": "…",
        "quota": "…",
        "network": "…",
        "api": "…",
        "gisNotLoaded": "…"
      },
      "notices": {
        "localMode": "…",
        "cacheFallback": "…"
      }
    }
  }
  ```

  The `…` leaves are placeholders for the localized copy authored during implementation; they MUST be replaced by non-empty strings in both locales.
- **FR-047**: The new keys `drive.status.idle`, `drive.status.syncing`, `drive.status.saved`, `drive.status.error`, `drive.status.offline`, `drive.errors.tokenExpired`, `drive.errors.quota`, `drive.errors.network`, `drive.errors.api`, `drive.errors.gisNotLoaded`, `drive.notices.localMode`, and `drive.notices.cacheFallback` MUST be added to the compile-time locale key list in `src/types/i18n.ts`.
- **FR-048**: The existing dictionary parity check MUST cover every new key and MUST fail when a key or placeholder exists in only one file, when a leaf is not a string, or when a leaf is empty. No second parity mechanism may be introduced.
- **FR-049**: No store, service, or component may contain a literal user-facing synchronization sentence. Every status, notice, and error MUST resolve from these keys.

### Type Contracts

The following contracts are normative. They import the Feature 001 memory types and the Feature 002 model-update types without redefining them. File placement follows the fixed directory boundaries in the constitution.

```ts
// src/types/drive.ts
import type {
  CompAIMemory,
  Diagnostic,
  LanguageRef,
  LoadResult,
  MemoryOrigin,
  UILocale,
} from './memory'

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file' as const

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
  readonly scope: typeof DRIVE_SCOPE
}

export interface GoogleTokenRequest {
  readonly clientId: string
  readonly scope: typeof DRIVE_SCOPE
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

export declare function memoryFileName(langCode: string): string

export declare function requestDriveToken(
  clientId: string,
  deps?: DriveDeps,
): Promise<DriveResult<DriveTokenInfo>>

export declare function findOrCreateMemoryFile(
  token: string,
  langCode: string,
  options?: DriveMemoryOptions,
  deps?: DriveDeps,
): Promise<DriveResult<DriveMemoryFile>>

export declare function saveMemoryFile(
  token: string,
  fileId: string,
  memory: CompAIMemory,
  deps?: DriveDeps,
): Promise<DriveResult<SaveMemoryResult>>

export declare function serializeMemoryForDrive(memory: CompAIMemory): string
```

```ts
// src/store/useSettingsStore.ts
import type { StoreApi, UseBoundStore } from 'zustand'
import type { LLMClientConfig } from '../types/llm'
import type { UILocale } from '../types/memory'

export const SETTINGS_STORAGE_KEY = 'compai_settings_v1'
export const SETTINGS_STORAGE_VERSION = 1
export const DEFAULT_LLM_TIMEOUT_MS = 30_000

export const DEFAULT_LLM_CONFIG: LLMClientConfig = {
  baseUrl: '',
  apiKey: '',
  model: '',
  timeoutMs: DEFAULT_LLM_TIMEOUT_MS,
}

export interface SettingsState {
  readonly uiLocale: UILocale
  readonly activeTargetLang: string | null
  readonly llmConfig: LLMClientConfig
  readonly googleClientId: string
}

export interface PersistedSettings {
  readonly uiLocale: UILocale
  readonly activeTargetLang: string | null
  readonly llmConfig: Omit<LLMClientConfig, 'apiKey'>
  readonly googleClientId: string
}

export interface SettingsActions {
  setUiLocale(locale: UILocale): void
  setActiveTargetLang(langCode: string): void
  setLlmConfig(patch: Partial<LLMClientConfig>): void
  setGoogleClientId(clientId: string): void
  resetSettings(): void
}

export type SettingsStore = SettingsState & SettingsActions

export declare const useSettingsStore: UseBoundStore<StoreApi<SettingsStore>>
```

```ts
// src/store/useMemoryStore.ts
import type { StoreApi, UseBoundStore } from 'zustand'
import type { MemoryUpdates } from '../types/llm'
import type {
  CEFRLevel,
  CompAIMemory,
  Diagnostic,
  LanguageRef,
  PedagogyConfig,
  Register,
  Strictness,
  UILocale,
} from '../types/memory'
import type {
  DriveErrorI18nKey,
  DriveMemoryFile,
  DriveMemoryOptions,
  DriveResult,
  MemoryFactory,
  SaveMemoryResult,
} from '../types/drive'

export type SyncStatus = 'idle' | 'syncing' | 'saved' | 'error' | 'offline'

export interface DriveSession {
  readonly accessToken: string
}

export type DriveNoticeKey = 'drive.notices.localMode' | 'drive.notices.cacheFallback'

export interface MemoryCachePort {
  read(langCode: string): unknown
  write(langCode: string, memory: CompAIMemory): void
  clear(langCode: string): void
}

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
  readonly createMemory?: (
    langCode: string,
    options?: { uiLocale?: UILocale; nativeLanguage?: LanguageRef },
  ) => CompAIMemory
  readonly now?: () => string
  readonly debounceMs?: number
  readonly cache?: MemoryCachePort
  readonly onLanguageLoaded?: (langCode: string) => void
}

export interface MemoryStoreActions {
  loadLanguageMemory(
    langCode: string,
    options?: { readonly force?: boolean },
  ): Promise<void>
  applyTurnUpdates(updates: MemoryUpdates): void
  updatePedagogyConfig(patch: PedagogyConfigPatch): Promise<void>
  flushPendingSync(): Promise<void>
  retrySync(): Promise<void>
  connectDrive(session: DriveSession): Promise<void>
  disconnectDrive(): void
  reset(): void
}

export type MemoryStore = MemoryStoreState & MemoryStoreActions

export declare function createMemoryStore(
  deps: MemoryStoreDeps,
): UseBoundStore<StoreApi<MemoryStore>>

export declare const useMemoryStore: UseBoundStore<StoreApi<MemoryStore>>
```

`PedagogyConfig` is imported from `src/types/memory.ts` and MUST NOT be redefined; `MemoryUpdates`, `NewErrorSuggestion`, and `CollocationSuggestion` come from `src/types/llm.ts` exactly as defined by Feature 002. No store may declare a second copy of any Feature 001 or Feature 002 type.

### Key Entities

- **DriveResult**: The discriminated outcome of every Drive operation: either typed data or one typed `DriveError`.
- **DriveError**: A failure with exactly one of four codes, a stable i18n key, an optional HTTP status, and a message equal to the key.
- **DriveTokenInfo**: An in-memory authorization grant: access token, absolute expiry, and the single granted scope.
- **DriveMemoryFile**: The result of discovery: file id, modification time, validated memory, origin (`stored` or `factory`), and the Feature 001 diagnostics.
- **MemoryFactory**: The function that builds a complete default memory for one target language.
- **DriveSession**: The memory store's ephemeral session: the access token only. The file id lives in `driveFileId`. Never persisted.
- **SyncStatus**: The five-state synchronization badge: `idle`, `syncing`, `saved`, `error`, `offline`.
- **SettingsState**: The browser-local configuration: interface locale, active target language, model connection parameters, and Google client id.
- **PersistedSettings**: The strict subset of settings written to browser storage; excludes the API key and the Google client id.
- **MemoryStoreState**: The active memory plus its Drive identity, synchronization status, last successful sync time, typed error key, and load diagnostics.
- **PedagogyConfigPatch**: A validated partial update to pedagogy values or CEFR levels.
- **PendingSnapshot**: The latest memory version awaiting a write, captured together with its language and file id so a late completion cannot touch another language.
- **LoadSequence**: A monotonically increasing counter used to discard stale load responses after a rapid language switch.

### Out of Scope

- Rendering the settings, synchronization status, or memory screens; this feature exposes state and typed actions only.
- Creating, listing, renaming, or deleting Drive folders. A folder id may be supplied; its creation and management are external.
- Token refresh, silent re-authentication, background refresh timers, and server-side token exchange.
- Logout, account switching, or scope revocation UI.
- Conflict resolution across devices or tabs beyond last-write-wins; merge policies for concurrent edits from two devices.
- Multi-device or cross-tab merge policies beyond last-write-wins; the browser cache is a single-tab read-through fallback, not a synchronization channel.
- Offline queues that survive a reload, automatic retry loops, exponential backoff, and background synchronization.
- Prompt compilation, model calls, and turn orchestration; this feature consumes their typed update payloads.
- Drive change notifications, push channels, and real-time collaboration.
- Analytics, telemetry, or logging of secrets, tokens, or learner content.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every supported target language, 100% of first sessions create exactly one file with the exact expected name, and 100% of later sessions reuse that same file with zero creates.
- **SC-002**: 100% of loads return content that passed the defensive validation and migration, verified across valid, empty, corrupt, legacy, and future-version files; zero unvalidated memory reaches the store.
- **SC-003**: Every tested Drive failure yields exactly one of the four typed codes and its matching localized key, with zero untyped rejections and zero leaked tokens, keys, client ids, or provider bodies.
- **SC-004**: Repeating a batch of turn updates any number of times in any suggestion order produces identical identifiers, frequencies, and collocation sets; the original memory record is byte-identical after the merge.
- **SC-005**: N effective turns applied inside one debounce window produce exactly one write in 100% of tested windows; turns with no effective change produce zero writes.
- **SC-006**: In 100% of rapid-switch tests, the final active memory belongs only to the finally selected language and contains zero entries from any other language.
- **SC-007**: A late save completion for a previous language changes zero fields of the new language's session state, while the previous language's snapshot is still written exactly once.
- **SC-008**: A repository and payload audit finds zero occurrences of the API key or an access token in persisted settings, and zero occurrences of the Google client id in Drive request bodies, across 100% of audited save and settings paths.
- **SC-009**: A local session with no Drive connection completes loading, merging, and pedagogy updates in 100% of cases with zero network requests, zero thrown errors, and no loss of in-session changes.
- **SC-010**: The dictionary parity check covers 100% of the new synchronization keys and detects 100% of injected single-side additions, placeholder mismatches, non-string leaves, and empty leaves, with zero false positives on the shipped dictionaries.
- **SC-011**: Corrupt, empty, foreign-language, and future-version remote files yield a usable session in 100% of cases while leaving the remote bytes unchanged.
- **SC-012**: A learner can complete first connection, first language load, and a saved turn without manual save, in 100% of scripted end-to-end paths using a stubbed Drive boundary.

## Assumptions

- The Drive API version is v3, and the multipart upload mode is the fixed transport for both creation and update; the adapter's observable contract is what this spec fixes, not the exact endpoint strings.
- Google Identity Services issues short-lived implicit access tokens without refresh tokens in this product; when a token expires the learner re-authorizes, and the adapter never attempts a silent refresh.
- The folder constraint is optional: when no folder id is configured, files live in the app's default Drive space root. Creating or discovering a dedicated folder is external to this feature.
- Local mode keeps the active record in memory and mirrors each effective change to the language-scoped cache key `compai_cache_<langCode>.json`. The cache is a fallback copy, never canonical: Drive wins whenever it is reachable, and clearing browser storage discards the fallback.
- Last-write-wins is the conflict policy. Only one tab is assumed active; multi-device reconciliation is out of scope.
- `last_seen` is stored as `YYYY-MM-DD` derived from the injected clock, consistent with Feature 001's ISO-8601 date-string assumption; `lastSyncedAt` uses the Drive modification time.
- New ledger identifiers are deterministic: a readable prefix plus a slug of the normalized category and pattern or expression, with a numeric suffix on collision. Exact hashing is an implementation choice; stability across runs is the contract.
- Pattern and expression comparison uses trimming plus simple case folding only; locale-specific folding (for example German `ß` to `ss`) is not required.
- The debounce window defaults to 1.5 seconds, is coalescing, and is injectable so tests can use zero or fake timers.
- `activeTargetLang` in the settings store is the persisted user preference and is updated by a successful memory load; it is not a second source of truth for the loaded record.
- Only the four Drive error codes are in scope. Unexpected conditions, including consent denial and identity-script load failure, collapse into `DRIVE_API_ERROR`.
- The memory file naming convention `compai_memory_<lang_code>.json` and the schema, presets, defensive loader, locale resolver, and model-update types are fixed by Features 001 and 002 and are reused verbatim.
- The governing constitution is `.specify/memory/constitution.md`; this specification conforms to the zero-backend rule, the least-privilege Drive scope, the no-hardcoded-copy rule, and the language-isolation persistence rule.
- All metrics are evaluated by automated tests with injected boundaries, not by production telemetry, because the product ships with no backend.
