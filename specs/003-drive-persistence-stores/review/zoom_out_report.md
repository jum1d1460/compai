# Zoom-Out Review — `specs/003-drive-persistence-stores/spec.md`

**Stage**: 5 (Initial Zoom Out) | **Reviewer**: `egm-zoom-out` (fresh context) | **Range**: full file (600 lines)
**Standard**: Zoom-Out Standard | **Status**: findings delivered, not yet resolved

Context note from the reviewer: no `src/store/` directory and no `src/services/googleDrive.ts` exist yet, so 003 genuinely owns new modules. `src/types/memory.ts`, `src/types/llm.ts`, `src/config/defaultMemory.ts`, `src/config/languagePresets.ts`, `src/services/memoryValidator.ts`, `src/services/uiLocale.ts`, and `src/services/llmClient.ts` already own the reused contracts.

## Findings

### 1. Local mode → "connect Drive" is an undefined, unrecoverable transition
**Severity**: Blocker
**Affected Scope**: US1 AS6 (line 28), FR-032.6 (line 218), FR-034 (line 222), FR-018 (line 189), Out of Scope (line 562), Assumptions (line 590)

**Simplicity Rationale**: The spec creates three states — connected/persisted, connected/failed (retained snapshot), and local in-memory — but never defines the move from local to connected. `connectDrive(session)` is explicitly forbidden from changing the active memory, `driveFileId` stays null, and every subsequent debounced save reaches `saveMemoryFile` with an empty id, which FR-018 says throws `TypeError invalid_file_id`. That throw is not a `DriveResult`, so it contradicts FR-012's "no operation may reject with an untyped error" and the store has no defined handling. Practically: a learner's first session (no Drive configured, per US1 AS6) produces ledger entries that can never be persisted, including after they connect Drive in the same session. This is the central product promise ("the error ledger is the product's entire pedagogical value … progress silently disappears", line 36) failing at the most common entry point. Either `connectDrive` must materialise the file and flush the pending snapshot, or local-first must be declared a read-only sandbox in the user stories, not just in Assumptions.

### 2. "Learner never loses progress" is narrower than the scenario text claims
**Severity**: Major
**Affected Scope**: US1/US2 "Why this priority" (lines 17, 36), US4 (lines 72-88), Assumptions (lines 590-591), Out of Scope (lines 561-563)

**Simplicity Rationale**: The durable promise actually delivered is: *no loss while the tab stays open, Drive is connected, and only one tab is active*. After a failed save the snapshot lives only in memory (line 145, US4), so reload or tab close discards it. Local mode discards the session by design (line 590), and last-write-wins discards concurrent tab edits (line 591). The disclaimer exists in Assumptions but the user stories assert the stronger claim. At high altitude the spec should state the guarantee once, in behavioural terms ("progress is durable iff the file write succeeded; but the pending snapshot survives retries within the tab"), and make the user stories reference it. Two "Why" paragraphs currently promise durability the design's own Out of Scope denies.

### 3. Store state cannot report `origin`, yet an edge case requires it
**Severity**: Major
**Affected Scope**: Edge case "Corrupt remote JSON" (line 133) vs FR-030 (line 210) and `MemoryStoreState` (lines 477-486)

**Simplicity Rationale**: Line 133 requires "the store reports origin `factory`, status `idle`, and zero error key", but `MemoryStoreState` has no `origin` field, and FR-030's field list omits it. The store flattens Feature 001's `LoadResult` — it keeps `diagnostics` but drops `origin`, which is the one field that says whether the record came from Drive or from the preset factory. This is not a documentation nit: it is a contract that cannot be satisfied, and it also loses information a UI needs (distinguish "your file was repaired" from "this is a new file"). Either carry `origin` (or the whole `LoadResult`) or delete the edge-case sentence.

### 4. "Dropped update reporting" has no sink
**Severity**: Major
**Affected Scope**: FR-038/FR-039 (lines 229-230), edge case (line 144), `applyTurnUpdates` signature (line 519), `MemoryStoreState` (lines 477-486)

**Simplicity Rationale**: The spec twice requires that a dropped suggestion be "reported as a dropped update", but `applyTurnUpdates(updates): void` returns nothing and the store exposes no field for dropped suggestions — only "the last load diagnostics" (FR-030). So either the report goes into the load-diagnostics channel (semantic pollution: those are Feature 001 reason codes tied to a read) or nowhere. Feature 001 already owns a `dropped_entries` `ReasonCode` in `src/types/memory.ts:86`, so a sink exists conceptually but the 003 contract does not use it. This is speculative plumbing added without a consumer; delete the "reported" wording until a defined channel exists, or make `applyTurnUpdates` return a typed outcome.

### 5. `activeTargetLang` and the Drive file identity are duplicated across both stores
**Severity**: Major
**Affected Scope**: FR-024 (line 201), FR-030 (line 210), FR-033 (line 221), FR-034 (line 222), `DriveSession` (lines 464-467), entities (lines 546, 552), Assumption (line 596)

**Simplicity Rationale**: Two duplications, one invariant each, both manually enforced:

- `activeTargetLang` lives in the settings store (persisted preference) and in the memory store (loaded record). FR-033 requires the memory store to write into the settings store, and line 596 asserts this "is not a second source of truth" — an invariant the type system cannot express. The failure case is undefined: if `loadLanguageMemory('fr-FR')` fails, the memory store's `activeTargetLang` is `fr-FR` while settings still says `de-DE`, and nothing in the spec says which wins or which the UI reads.
- `driveFileId` (state, line 480) and `DriveSession.fileId` (line 465) are the same value with two owners. `connectDrive` sets one, load adoption (FR-032.5) sets the other, and no rule states precedence when they disagree.

The minimal design is one owner per value: the settings store owns the preference, the memory store *reads* it (or the caller resolves it before calling), and the session carries only the token so `driveFileId` remains the single file identity.

### 6. The memory-store factory writes to a module-level singleton, defeating the injectable-deps contract
**Severity**: Major
**Affected Scope**: FR-031 (line 211), FR-033 (line 221), `MemoryStoreDeps` (lines 502-512)

**Simplicity Rationale**: `createMemoryStore(deps)` is specified as fully injectable so "tests MUST be able to drive every path", yet `loadLanguageMemory` must publish into `useSettingsStore` — a module singleton that is not part of `deps` and cannot be substituted. Every test of a successful load mutates shared process state, and the "no second source of truth" rule becomes an ordering dependency between two singletons. The publish should be an injected port (or, simpler, done by the caller that owns both stores), otherwise the factory signature is decoration.

### 7. The Drive adapter takes a memory factory that Feature 001's loader already owns internally
**Severity**: Major
**Affected Scope**: FR-013.4 (line 183), FR-014 (line 185), `MemoryFactory` (line 369), `MemoryStoreDeps.createMemory` (lines 504-507)

**Simplicity Rationale**: `src/config/defaultMemory.ts:33` already exposes `createDefaultMemory(code, options): FactoryResult` — note it returns `FactoryResult` (`memory` + `preset_source`), while the spec's `MemoryFactory` is `(langCode) => CompAIMemory` and silently drops `preset_source`. Worse, `src/services/memoryValidator.ts:341` (`loadMemory`) already builds factory records internally through `factoryRecord` (line 51) whenever content is absent or malformed. So `findOrCreateMemoryFile(..., defaultFactory, ...)` has two possible factory sources of truth: the injected one and the validator's internal one. On the create path the spec says to build with `defaultFactory` then "validate it with the same defensive validator" — passing a parsed object into `normalizeMemory` returns `origin: 'stored'`, not the `origin: 'factory'` FR-013 demands; passing `null` instead makes `defaultFactory` dead. The adapter should take no factory and delegate entirely to `loadMemory` + `resolvePreset`, or take Feature 001's `FactoryResult`-returning factory unchanged. As written, this is a third factory signature in the codebase.

### 8. `DriveResult`/`DriveError` duplicate the existing result/error pattern from Feature 002
**Severity**: Major
**Affected Scope**: Type Contracts `src/types/drive.ts` (lines 286-320), FR-012 (line 178), FR-019 to FR-021 (lines 193-195); compared with `src/types/llm.ts:62-78` and `src/services/llmClient.ts:15,209`

**Simplicity Rationale**: `LLMClientResult<T>` is already `{ ok: true, data } | { ok: false, error }`, `LLMError` is already an `Error` carrying `code` + `i18nKey` + optional `httpStatus` with `message === i18nKey`, `settle()` (llmClient.ts:209) is already the wrapper that converts throws into that union, and `ERROR_I18N_KEYS` is already the mapping table. The spec reproduces all four shapes with `Drive`-prefixed names and then explicitly forbids "a second copy of any Feature 001 or Feature 002 type" (line 537) — while copying the 002 *pattern* wholesale. The reuse opportunity is one shared `Result<T, E>` plus one `AppError` base in `src/types/`, adopted by both boundaries; two structurally identical wrappers force every future consumer (and every future boundary: GIS, Drive, LLM) to branch on which flavour it received.

### 9. `folderId` and folder-scoped discovery are speculative
**Severity**: Major
**Affected Scope**: FR-009 (line 172), `DriveMemoryOptions.folderId` (line 352), Out of Scope (line 558), Assumptions (line 589)

**Simplicity Rationale**: No user story, success criterion, or requirement names a learner who wants folder scoping, and the spec simultaneously declares folder discovery/creation external and unscoped-by-default behaviour. What it does add is real: a query branch, a configured-vs-unconfigured isolation distinction, and test surface for "folder missing / folder contains duplicates". It also slightly weakens the isolation story ("when no folder id is configured the search MUST be unscoped", line 172). Deleting the option costs nothing today: the exact-name search already satisfies US1. If folder support is ever wanted, it is one optional query parameter — the interface permits it without pre-building it. This is the clearest YAGNI item in the document.

### 10. Injected `setTimeoutImpl`/`clearTimeoutImpl` duplicate the test runner's fake timers
**Severity**: Major
**Affected Scope**: FR-031 (line 211), `MemoryStoreDeps` (lines 510-511), FR-043 (line 234)

**Simplicity Rationale**: The repo's test stack is Vitest (constitution §V), which provides `vi.useFakeTimers()`; the spec's own precedent — `src/services/llmClient.ts:149` — uses bare `setTimeout` with no injection. Pushing two timer functions through the store factory makes every consumer and every task in `tasks.md` thread a dependency that exists only to avoid an API the test runner already offers. The injectable **clock** (`now`) and **debounce duration** are justified (deterministic `last_seen`, zero-delay tests); the timer *primitives* are a seam with no second implementation.

### 11. Deterministic identifiers with collision suffixes solve a problem nothing consumes
**Severity**: Major
**Affected Scope**: FR-038 (line 229), FR-039 (line 230), SC-004 (line 575), Assumption (line 593), edge case (line 44)

**Simplicity Rationale**: Error and collocation matching is by `category` + normalized `pattern` / normalized `expression` (FR-037, FR-039), never by `id`; Feature 001 treats ids as unique by construction with first-occurrence-wins (`src/types/memory.ts:72` rule). So any unique id satisfies every named requirement, yet the spec mandates a slug/hash plus a numeric-suffix-on-collision algorithm, and then requires batch-order-independent reproducibility (SC-004). That property is self-imposed — the only thing that benefits is the test suite's assertion style. The simplest correct design is a monotonic or random id; if reproducibility is genuinely wanted for diffing Drive files, it belongs in `plan.md` as an implementation note, not as an FR with a collision algorithm.

### 12. `saveMemoryFile`'s contract forecloses multi-tab/multi-device conflict *detection* without acknowledging it
**Severity**: Major
**Affected Scope**: FR-015 (line 186), `SaveMemoryResult` (lines 364-367), `DriveMemoryFile` (lines 356-362), Assumptions (line 591)

**Simplicity Rationale**: The spec acknowledges that conflict *resolution* is out of scope and that last-write-wins is the policy. What it does not acknowledge is that the port itself carries no remote revision token: `DriveMemoryFile` returns `fileId` + `modifiedTime`, and `saveMemoryFile(token, fileId, memory)` sends an unconditional `PATCH`. Adding even detection later (an `If-Match`/etag precondition, or a "remote changed since you loaded" warning) changes the signature of a public port the store already depends on and the shape of the load result. That is a one-line acknowledgement plus one optional field now, versus a breaking port change later. Since US5 and US4 already accept a retained-snapshot/retry model, surfacing the revision the adapter already receives is nearly free.

### 13. Settings default for `uiLocale` is defined circularly
**Severity**: Nit
**Affected Scope**: FR-025 (line 202), FR-028 (line 205), Assumption (line 589)

**Simplicity Rationale**: `resolveUiLocale` (`src/services/uiLocale.ts:24`) takes `cached`, `browser`, and `stored`. The settings store's *default* is said to be "resolved through the Feature 001 locale resolver", but the store's `stored` source is the persisted payload it is about to rehydrate and its `cached` source is itself. The spec never states that defaults are computed with `cached: null, stored: <payload uiLocale>` and the resolver's `browser` input. This is the one place where delegation to Feature 001 is asserted but not resolvable from the text; one clause fixes it.

### 14. Same invalid-input condition gets two different policies across the codebase
**Severity**: Nit
**Affected Scope**: FR-032.1 (line 213), compared with `src/services/memoryValidator.ts:341-350`

**Simplicity Rationale**: `loadLanguageMemory('')` must throw `TypeError invalid_target_language_code`, while Feature 001's `loadMemory` returns an `und` factory record and a diagnostic for exactly that input. Both are defensible at their own boundary (programmer error vs. untrusted file content), but the spec does not say which precedent it is following, so a reader cannot tell whether 003 is a stricter boundary by design or by accident. State it once.

### 15. Embedded constants and transport choices belong to `plan.md`
**Severity**: Nit
**Affected Scope**: FR-015 (line 186, `uploadType=multipart`), `SETTINGS_STORAGE_KEY`/`SETTINGS_STORAGE_VERSION` (lines 402-403), `DEFAULT_LLM_TIMEOUT_MS = 30_000` (line 404), Assumptions (lines 587, 595), Assumption (line 593)

**Simplicity Rationale**: The spec's house style (001 `data-model.md`, 002 Type Contracts) does put normative TS in the spec, so the declaration blocks themselves are consistent and the reviewer is not flagging them. What is not contract-level: the storage-key string *and* a separate version constant encoding the same `1` twice, the 30 000 ms literal, the 1.5 s debounce default, the multipart transport, and the hash choice. These are implementation decisions with no observable behaviour that a reader of the spec needs; they will drift from `plan.md` and the code because nothing tests them as behaviour. The debounce *injectability* is behavioural; the default value is not.

### 16. Two dead fields and one unearned key
**Severity**: Nit
**Affected Scope**: `DriveDeps.now` (line 346), `DriveTokenInfo.expiresAt` (line 324) vs FR-005 (line 165), `drive.notices.localMode` (lines 259, 266), FR-032 (line 215)

**Simplicity Rationale**: FR-005 forbids comparing the clock to token expiry, and the adapter produces no locally-derived timestamps (`modifiedTime` comes from responses), so `DriveDeps.now` and `expiresAt` are fields with no consumer — they exist for the deferred token-refresh feature. Likewise `drive.notices.localMode` is required in both dictionaries and in `LOCALE_KEYS`, but no requirement or scenario says when it renders (US3 never mentions local mode). Carrying unused surface is exactly what the standard's YAGNI clause targets; each of these is cheap to add when the requirement arrives.

### 17. `lastSyncedAt` is null after a successful load even though the remote modification time is known
**Severity**: Nit
**Affected Scope**: FR-032 (line 215), FR-044 (line 235), `DriveMemoryFile.modifiedTime` (line 358)

**Simplicity Rationale**: Load clears `lastSyncedAt` and never sets it; only a save sets it. A field named "last synced at" that is null until the first save, despite the load having just read `modifiedTime`, will force every UI consumer to special-case "loaded but never saved". Either rename it to `lastSavedAt` or seed it from the load result; the spec should pick one and say so.

### 18. The access token is placed in publicly subscribable store state
**Severity**: Nit
**Affected Scope**: `MemoryStoreState.driveSession` (lines 464-467, 481), FR-004 (line 164), SC-008 (line 579)

**Simplicity Rationale**: FR-004 forbids persisting, logging, and embedding the token; SC-008 audits persisted settings and request bodies. Neither covers the token being part of an exported Zustand state object that any component can subscribe to, and that a devtools integration would render. Keeping the token in a module-private closure and exposing only `isConnected` plus actions would satisfy the spec's own secrecy claims without a new requirement. This is a small design decision that becomes expensive to reverse once components read `driveSession`.

## What the spec gets right at high altitude

It fixes the durable boundary at one exact file name per language and requires deterministic duplicate selection, so cross-language overwrite is structurally impossible rather than discouraged. It delegates validation/migration, presets, the locale resolver, and model-update types to Features 001/002 by name and explicitly forbids parallel implementations (`FR-014`, `FR-025`, line 150, line 537), which is the correct anti-reinvention posture for the parts it does not own. The error surface is four codes, each with a fixed i18n key and `message === i18nKey`, carrying no provider text — the same shape 002 established. Sync is debounce-plus-single-pending-snapshot with stale-response discard by language and sequence, and `retrySync` re-issues the retained snapshot rather than re-merging, which keeps the failure path free of a second merge policy. The settings/memory split has a real boundary behind it (secret-free persisted preferences vs. learner data), and the Out of Scope list names the deferred features (refresh, offline queue, multi-device, folder management) instead of hiding them. The gaps above are concentrated in the local-to-connected transition, duplicated state across the two stores, and two optional surfaces (folder scoping, injected timers) that no requirement asks for.
