# Phase 0 Research — Feature 003

Decisions that close every unknown in the plan's Technical Context. Each entry states what was chosen, why, and what was rejected.

## R1 — GIS integration shape

**Decision**: Do not inject the GIS `<script>` tag. Read `globalThis.google?.accounts?.oauth2`; if it is absent, resolve `GIS_NOT_LOADED`. The application shell ships `<script src="https://accounts.google.com/gsi/client" async defer>`.

**Rationale**: Script injection would add a second network surface, a second failure mode (load timeout), and a DOM dependency inside `src/services/`. The brief's `GIS_NOT_LOADED` code already names the exact condition the script tag creates, and reading a global is trivially stubbable in jsdom.

**Alternatives rejected**: dynamic `document.createElement('script')` inside the service (needs DOM in a service, hard to test deterministically); importing the GIS npm package (a new dependency, forbidden by the stack constraint).

## R2 — Token client lifetime

**Decision**: One `initTokenClient` per `requestDriveAccessToken` call. The returned token client is not cached. No refresh timer, no silent re-auth.

**Rationale**: GIS tokens are short-lived and the product re-authorises explicitly (spec Assumptions). A cached client would need invalidation rules the spec does not define. One client per request keeps the mapping from promise to callback unambiguous.

**Alternatives rejected**: a module-level singleton client (leaks state between tests and between languages); proactive refresh (out of scope, and would require the expiry comparison FR-005 forbids).

## R3 — Multipart body construction

**Decision**: Hand-build `multipart/related` with exactly two parts and CRLF line endings. The boundary comes from `deps.newBoundary?.()` or `crypto.randomUUID()`. Metadata part first, media part second.

**Rationale**: The Drive multipart contract requires exactly two parts; building it by hand is ~15 lines with no dependency. An injectable boundary makes the request body a deterministic string that tests can parse without byte-offset arithmetic.

**Alternatives rejected**: `FormData` (the browser picks its own boundary and can omit the required `Content-Type` on the media part); a multipart library (new dependency).

## R4 — Deterministic duplicate selection

**Decision**: Send `orderBy=modifiedTime desc` **and** sort the returned array client-side by `modifiedTime` descending, then `id` ascending.

**Rationale**: FR-010 requires selection independent of service order. Trusting `orderBy` alone would let a Drive change in ordering behaviour silently change which file the learner gets. Two files with identical timestamps are broken by `id`, which is stable.

**Alternatives rejected**: relying on `orderBy` only; selecting by `createdTime` (a later re-upload would win, which is not what "most recent" means to a learner).

## R5 — Validation reuse

**Decision**: `findOrCreateMemoryFile` calls `loadMemory(raw, ctx)` for every download, and for the create path it serializes the factory memory and re-parses those exact bytes through `loadMemory` before uploading them.

**Rationale**: FR-014 forbids a parallel validator. Validating the exact bytes that will be uploaded means the file on Drive is provably loadable by the same code path that will read it later. `LoadResult` already carries `memory`, `origin`, and `diagnostics`, so `DriveMemoryFile` extends it instead of restating the fields.

**Alternatives rejected**: a separate `validateAndMigrateMemory` wrapper (a third name for the same call, and the brief's name does not exist in the repo); validating the created memory object in memory only (proves less: serialization is the step that can lose fields or emit invalid JSON).

## R6 — Error taxonomy

**Decision**: Five codes. `401` → `TOKEN_EXPIRED_401`, `429` → `QUOTA_OR_RATE_429`, transport rejection or abort → `NETWORK_ERROR`, everything else including a malformed success body → `DRIVE_API_ERROR` with the status when one exists, and a missing GIS global → `GIS_NOT_LOADED`. `DriveError.message` is the i18n key. Provider bodies are never read.

**Rationale**: Mirrors the Feature 002 `LLMError` shape so consumers learn one pattern. Not reading the error body is the only structural guarantee that no provider text can leak into a message, a log, or a test snapshot.

**Alternatives rejected**: including the provider's `error.message` (leaks text, violates FR-023); a boolean `retryable` flag (a second axis nothing consumes yet).

## R7 — Store concurrency

**Decision**: A monotonic `activeRequestId` in state plus a comparison of the response's language against `activeTargetLang`. Both must match before a load response is applied.

**Rationale**: The id alone is insufficient for a force reload of the same language whose response arrives after a different request; the language comparison alone is insufficient for two loads of the same language. Together they close both windows. The counter is exported because the brief names it and a UI may want to show "loading" against a specific request.

**Alternatives rejected**: `AbortController` per load (the Drive port has no abort parameter and the spec does not require cancellation, only discarding); a timestamp comparison (clock-dependent).

## R8 — Write serialization

**Decision**: One in-flight write, one `trailing` boolean. `flushPendingSync` awaits the in-flight promise and then drains the pending snapshot. At most one trailing write is issued per in-flight completion.

**Rationale**: Drive writes are last-write-wins; two concurrent PATCHes can land out of order and leave the older snapshot on the server. The flag guarantees the *latest* snapshot wins and caps the write count, which SC-005 measures.

**Alternatives rejected**: a promise queue (unbounded growth if turns arrive faster than writes); dropping trailing changes (loses the last turn, which is exactly the product's failure mode).

## R9 — Cache policy

**Decision**: Read-through fallback only for `NETWORK_ERROR` and `QUOTA_OR_RATE_429`. Written after every effective turn/pedagogy change and after a successful load or save. Never the target of a write. `TOKEN_EXPIRED_401` and `DRIVE_API_ERROR` do **not** fall back.

**Rationale**: The two transport-class errors mean "your data is fine, we cannot reach it right now" — a cached copy is strictly better than an empty screen. A 401 means the learner can re-authorise in one click and get the real file; showing a possibly stale cache would hide the actionable step. A `DRIVE_API_ERROR` usually means the file itself is wrong (404, malformed), and masking it with a cache would hide a real problem.

**Alternatives rejected**: fallback on every failure (hides re-auth and file corruption); no cache at all (rejected by the brief); writing the cache to Drive (nonsensical).

## R10 — Persist shape

**Decision**: `partialize` for the persisted allow-list, `merge` for per-field sanitization, `version: 1`. No `onRehydrateStorage` writes.

**Rationale**: `partialize` makes it structurally impossible to persist `apiKey`, because the key never appears in the returned object. `merge` receives `unknown`, which is the only place a corrupted payload can be neutralised without throwing. Not writing during hydration preserves FR-028's "do not overwrite the payload until the next explicit change".

**Alternatives rejected**: a custom `storage` wrapper that redacts (harder to reason about, and a redaction failure is silent); `skipHydration` plus a manual rehydrate in the app (moves the concern to callers).

## R11 — Store test isolation

**Decision**: `createMemoryStore(deps)` per test; a single `resetSettingsStore()` helper for the settings singleton.

**Rationale**: The memory store's timer, in-flight flag, and pending snapshot are closure state. A per-test factory makes them automatically fresh, which removes the ordering bugs that a shared singleton reset would produce. The settings store must be a singleton because it backs a React hook, so a reset helper is unavoidable there.

**Alternatives rejected**: resetting a memory singleton in `beforeEach` (leaves timers alive and races between tests); mocking the settings module (breaks the hook under test).

## R12 — Merge determinism

**Decision**: Group suggestions by normalized key, sort the group keys, count within each group, then materialise entries in sorted order. Identifiers are a fixed prefix plus a slug of the normalized key, with a numeric suffix while taken.

**Rationale**: Sorting before counting makes `occurrences` and identifiers independent of the model's listing order, which is what FR-040 and SC-004 assert. Working from groups is O(n log n) rather than the O(n·m) of scanning the ledger per suggestion.

**Alternatives rejected**: hashing the key (opaque ids, unreadable Drive diffs, and a hash collision still needs a suffix); random UUIDs (breaks the reproducibility SC-004 asks for).

## R13 — i18n scope

**Decision**: 12 keys — 5 status, 5 errors, 2 notices. Both dictionaries, `LOCALE_KEYS` extended to 28.

**Rationale**: One key per renderable state the store can hold. `noticeKey` carries the two explanatory notices (`localMode`, `cacheFallback`) that the offline paths need and that no status badge can express.

**Alternatives rejected**: a single generic `drive.error` key (loses the actionable distinction between re-auth, throttle, and network); adding a key for each `DriveErrorCode` *and* a duplicate per status (double surface, parity noise).

## R14 — Cache staleness

**Decision**: Envelope `{ version, savedAt, memory }`, re-validated through `loadMemory` on read. A non-object, a missing `memory`, a foreign language code, or a future schema version is treated as "no cache".

**Rationale**: `loadMemory` already implements the language-mismatch and version checks, so a cache from another language or a newer schema cannot leak into the session. Treating invalid cache as absent keeps a single fallback ladder.

**Alternatives rejected**: comparing `savedAt` against Drive's `modifiedTime` before use (requires a Drive request, which is exactly what is failing); a schema of its own (duplicate validation).
