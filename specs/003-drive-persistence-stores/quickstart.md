# Quickstart — Validating Feature 003

A run guide, not an implementation guide. It proves the feature works end to end using the stubbed boundaries the constitution requires. Detailed shapes live in [contracts/drive-contract.md](./contracts/drive-contract.md), [contracts/stores-contract.md](./contracts/stores-contract.md), and [contracts/i18n-contract.md](./contracts/i18n-contract.md).

## Prerequisites

```bash
pnpm install
```

No environment variables, no Google Cloud project, no network access. Every boundary is injected.

## Slice 1 — Settings survive a reload without leaking secrets

1. Reset the store, set `uiLocale: 'en'`, `activeTargetLang: 'fr-FR'`, `llmConfig.model`, an `apiKey`, and a `googleClientId`.
2. Read `localStorage.getItem('compai_settings_v1')`.
3. Rehydrate a fresh store from that payload.

Expected:
- The raw payload contains `fr-FR`, the model, and the client id.
- The raw payload contains neither the API key value nor any token.
- After rehydration `uiLocale`, `activeTargetLang`, `baseUrl`, `model`, and `timeoutMs` are restored; `apiKey` is `''`.
- A corrupted payload (a string, an array, `null`) hydrates to defaults and does not throw.
- One invalid field (for example `timeoutMs: -1`) is replaced while `model` survives.

```bash
pnpm test:run -- src/test/useSettingsStore.test.ts
```

## Slice 2 — Discovery finds or creates exactly one language file

1. Stub `fetch` to return an empty `files` array on the list call.
2. Call `findOrCreateMemoryFile('token', 'de-DE', { today: '2026-12-11' })`.

Expected:
- Exactly two calls: one list, one multipart create.
- The list `q` names `compai_memory_de-DE.json` and nothing else.
- The create body's metadata names the same file; the media part parses to six fields.
- The result is `ok: true` with `origin: 'factory'`, a `fileId`, and a `modifiedTime`.

Then stub a list response with `compai_memory_fr-FR.json` only and request `fr-FR`:
- The French file is downloaded and passed through `loadMemory`.
- A corrupt body yields `origin: 'factory'` with `invalid_json`, and **zero** write calls.
- A body whose `target_language.code` is `de-DE` while `fr-FR` was requested yields `language_mismatch`, and zero writes.

```bash
pnpm test:run -- src/test/googleDrive.test.ts
```

## Slice 3 — Token acquisition and the GIS failure mode

1. Stub `globalThis.google` with `accounts.oauth2.initTokenClient` capturing its config.
2. Call `requestDriveAccessToken('client-id')`, then invoke the captured `callback` with a token.
3. Repeat with `globalThis.google` set to `undefined`.

Expected:
- The success branch resolves `ok: true` with the token, an `expiresAt` in the future, and the Drive scope.
- The absent-global branch resolves `ok: false` with `code: 'GIS_NOT_LOADED'` and key `drive.errors.gisNotLoaded`.
- An empty client id rejects with `TypeError` containing `invalid_google_client_id` and never reads the global.
- A callback carrying `error: 'access_denied'` resolves `DRIVE_API_ERROR`.

```bash
pnpm test:run -- src/test/googleIdentity.test.ts
```

## Slice 4 — A turn updates the ledger once and schedules one write

1. Build a store with `debounceMs: 0`, an injected clock, and a recording fake Drive port.
2. Connect a session with `fileId: 'file-1'`.
3. Apply three turns containing an overlapping pattern and a duplicate collocation.

Expected:
- The overlapping pattern has `occurrences` equal to its total count and one `id`.
- The duplicate collocation produces one entry.
- The input memory object is unchanged (deep equality against a pre-merge copy).
- One write per debounce window, carrying the merged record.
- A turn with empty `new_errors` and `suggested_collocations` produces no write and leaves the record deeply equal.

```bash
pnpm test:run -- src/test/useMemoryStore.test.ts -t "merge"
```

## Slice 5 — Race conditions on a language switch

1. Use two deferred Drive results, one per language.
2. Start a load for `de-DE`, switch to `fr-FR`, resolve French first, then German.
3. Repeat symmetrically with a save in flight during the switch.

Expected:
- The final `activeTargetLang` is `fr-FR` and the record's `target_language.code` is `fr-FR`.
- The German ledger contributes zero entries to the French record.
- The late German save produced exactly one write and changed none of the French session's `syncStatus`, `lastSyncedAt`, `driveFileId`, or `errorKey`.

```bash
pnpm test:run -- src/test/useMemoryStore.test.ts -t "stale"
```

## Slice 6 — Local mode and cache fallback

1. With no session, load a language and apply a turn.
2. Reload the same language with no session.
3. With a session, force a `NETWORK_ERROR`, then a `TOKEN_EXPIRED_401`.

Expected:
- Zero `fetch` calls in every local-mode path.
- The second local load shows the cached record, `syncStatus: 'offline'`, `noticeKey: 'drive.notices.cacheFallback'`.
- The network failure shows the cached record with `syncStatus: 'error'` and `errorKey: 'drive.errors.network'`.
- The 401 shows no fallback: `memory` is `null`, `syncStatus: 'error'`, `errorKey: 'drive.errors.tokenExpired'`.

```bash
pnpm test:run -- src/test/useMemoryStore.test.ts -t "offline"
```

## Slice 7 — i18n parity

```bash
pnpm test:run -- src/test/driveI18n.test.ts src/test/i18n-types.test.ts src/test/localeParity.test.ts
```

Expected:
- All 12 keys exist in both dictionaries with non-empty leaves.
- `LOCALE_KEYS` has 28 entries and `LocaleKey` includes all 12 new literals.
- `diffDictionaries(es, en)` returns zero issues.
- Deleting one key from a temporary copy produces exactly one `missing` issue naming the key and the deficient file.

## Verification gate

```bash
pnpm test:run
pnpm tsc
pnpm oxlint
```

All three must exit `0`. Additional audits:

```bash
# no user-facing sentence inside services or stores
pnpm test:run -- src/test/noLiteralAudit.test.ts

# no secret in the persisted allow-list
rg -n "apiKey|accessToken" src/store
```

`apiKey` may appear only as an in-memory settings field; `accessToken` only inside `DriveSession` and the write path. Neither may appear in a `partialize` return value or in a cache envelope.

## Manual browser smoke (optional)

Add `<script src="https://accounts.google.com/gsi/client" async defer>` to `index.html`, supply a real client id, and connect a test Drive account. Without the script tag the app must show the `drive.errors.gisNotLoaded` message, not a blank screen — that is the intended `GIS_NOT_LOADED` path and it is the only manual case worth checking.
