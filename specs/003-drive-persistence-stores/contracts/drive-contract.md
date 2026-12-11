# Contract: Google Identity & Drive REST v3

Two modules, one boundary each. `src/services/googleIdentity.ts` owns script availability and token acquisition. `src/services/googleDrive.ts` owns HTTP and file bytes. Neither imports React, a store, or the other's internals.

## A. Identity — `requestDriveAccessToken(clientId, deps?)`

```ts
requestDriveAccessToken(
  clientId: string,
  deps?: { googleIdentity?: GoogleIdentityBoundary; now?: () => Date },
): Promise<DriveResult<DriveTokenInfo>>
```

| Step | Input | Outcome |
| --- | --- | --- |
| 1 | `clientId` not a string, or empty after trim | rejects `TypeError` containing `invalid_google_client_id`; no global read, no request |
| 2 | `deps.googleIdentity` present | delegates; its rejection or blank token maps to `DRIVE_API_ERROR` |
| 3 | `globalThis.google?.accounts?.oauth2` absent | resolves `{ ok: false, error: DriveError(GIS_NOT_LOADED) }` |
| 4 | `initTokenClient` or `requestAccessToken` throws synchronously | resolves `DRIVE_API_ERROR` |
| 5 | callback `{ error }` or missing/blank `access_token` | resolves `DRIVE_API_ERROR` |
| 6 | callback `{ access_token, expires_in, scope }` | resolves `{ ok: true, data: { accessToken, expiresAt, scope } }` |

GIS client configuration:

```ts
initTokenClient({
  client_id: clientId,
  scope: 'https://www.googleapis.com/auth/drive.file',
  callback: (response) => { /* resolve once */ },
})
```

The promise settles exactly once. No timer, no abort, no refresh, no retry. `expiresAt` is stored for diagnostics and never compared against the clock (FR-005).

## B. File naming

```ts
memoryFileName(langCode) // => `compai_memory_${langCode}.json`
```

Validation before any URL is built: `/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/`. Rejects empty, non-string, leading/trailing hyphen, `..`, `/`, quotes, whitespace, and control characters with `TypeError` containing `invalid_language_code`. Because the code is validated first, interpolating it into the Drive `q` parameter cannot inject a quote.

## C. Discovery

```http
GET https://www.googleapis.com/drive/v3/files
    ?q=name = 'compai_memory_de-DE.json' and trashed = false
    &fields=files(id,name,modifiedTime)
    &orderBy=modifiedTime desc
    &pageSize=100
    &spaces=drive
Authorization: Bearer <token>
Accept: application/json
```

With a folder id, the query gains `and '<folderId>' in parents`; `folderId` is validated against `/^[A-Za-z0-9_-]+$/`.

Response handling:
1. Non-success → mapped error (table in §E).
2. Body must be an object with a `files` array; anything else is `DRIVE_API_ERROR`.
3. Entries missing string `id` or `modifiedTime` are discarded; all discarded means "not found".
4. Sort client-side: `modifiedTime` descending, then `id` ascending. Take the first.
5. Zero surviving entries → create path.

Discovery never writes. A found file's bytes are downloaded, never repaired in place.

## D. Download, create, update

### Download

```http
GET https://www.googleapis.com/drive/v3/files/<fileId>?alt=media
Authorization: Bearer <token>
```

Body read as text → `loadMemory(text, ctx)` → `DriveMemoryFile` with `origin` and `diagnostics` exactly as Feature 001 produced them.

### Create (multipart)

```http
POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime
Authorization: Bearer <token>
Content-Type: multipart/related; boundary=<boundary>
```

```text
--<boundary>\r\n
Content-Type: application/json; charset=UTF-8\r\n
\r\n
{"name":"compai_memory_de-DE.json","mimeType":"application/json"}\r\n
--<boundary>\r\n
Content-Type: application/json\r\n
\r\n
{"schema_version":1,...}\r\n
--<boundary>--\r\n
```

With a folder id, the metadata part gains `"parents":["<folderId>"]`. The media part is exactly the six-field serialization.

Create-path sequence: `createDefaultMemory` → `serializeMemoryForDrive` → `loadMemory(json, ctx)` on those exact bytes → upload the same `json` → return `{ ...loadResult, fileId, modifiedTime, origin: 'factory' }`.

### Update (multipart)

```http
PATCH https://www.googleapis.com/upload/drive/v3/files/<fileId>?uploadType=multipart&fields=id,modifiedTime
Authorization: Bearer <token>
Content-Type: multipart/related; boundary=<boundary>
```

Metadata part is `{"mimeType":"application/json"}` and **never** contains `name`. A 404 or any other non-success resolves a mapped error; there is no create fallback and no retry.

## E. Error mapping

| Condition | `code` | `httpStatus` |
| --- | --- | --- |
| 401 | `TOKEN_EXPIRED_401` | 401 |
| 429 | `QUOTA_OR_RATE_429` | 429 |
| fetch rejects / abort before response | `NETWORK_ERROR` | absent |
| 400, 403, 404, 500, any other non-success | `DRIVE_API_ERROR` | the status |
| success body not JSON | `DRIVE_API_ERROR` | absent |
| success body missing string `id` or `modifiedTime` | `DRIVE_API_ERROR` | absent |

The response body is never read on a non-success path. No message, test snapshot, or log may contain provider text, a token, an API key, a client id, or a non-active language file name.

## F. Serialization

```ts
serializeMemoryForDrive(memory) // exact six keys, no spread
```

`schema_version`, `language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, `collocations`. An extra runtime property on the input never reaches the output because the object is rebuilt key by key. The output is the same string that is uploaded and the same string that is validated.

## G. Public shapes

```ts
findOrCreateMemoryFile(token, langCode, options?, deps?): Promise<DriveResult<DriveMemoryFile>>
saveMemoryFile(token, fileId, memory, deps?): Promise<DriveResult<SaveMemoryResult>>
```

`options`: `uiLocale?`, `nativeLanguage?`, `folderId?`, `today?`. Missing `today` derives `YYYY-MM-DD` from `deps.now` or the host clock.

`deps`: `fetchImpl?`, `googleIdentity?`, `now?`, `newBoundary?`.

Guards: `invalid_token`, `invalid_file_id`, `invalid_language_code`, `invalid_folder_id` — each a `TypeError` thrown before any request and before any state change.
