# Stage 7 — Design Critic Report

**Target**: `specs/004-bilingual-ui/spec.md`
**Range**: Full file, lines 1–682
**Reviewer**: `egm-design`
**Standard**: Feature Specification Standard
**Date**: 2026-12-11

## Findings

### Blocker — Mandatory sections missing: Problem Statement, Goals/Non-Goals, Alternatives Considered, Risks & Mitigations
**Affected scope:** `/home/jumidi/Code/compai/specs/004-bilingual-ui/spec.md` entire file (structure jumps from `Input` at line 9 to `User Scenarios` at line 11; `Out of Scope` at 627–642; `Success Criteria` at 644).
**Finding & Recommendation:** The document contains no Problem Statement, no Goals section, no Alternatives Considered, and no Risks & Mitigations section. The Target Standard makes alternatives and risks non-negotiable, and this spec proposes several consequential design choices with zero recorded comparison: a fourth prompt builder instead of reusing the Written Studio `completeJSON` path, model-assisted debrief extraction vs. manual entry, JSON import/export vs. relying on Drive + the existing `memoryCache`, "mastered" vs. a new status, keyless-send advisory vs. hard block, and restore-to-composer vs. retry-last-failed. Each has at least one credible alternative that was silently rejected. The spec also never states the business problem it solves beyond per-story "Why this priority" lines. Add a Problem Statement, explicit Goals/Non-Goals, an Alternatives table with rejection rationale per alternative, and a Risks section covering data loss, credential exposure, cost, and browser-storage limits. Note the checklist at `checklists/requirements.md:12` already asserts "All mandatory sections completed," which is false and will mislead the next gate.

---

### Blocker — Import accepts "repaired" files that contain nothing, silently wiping the only durable learning record
**Affected scope:** FR-075–FR-079 (lines 266–270), Backup adapter diagnostic mapping (lines 397–409), `src/services/memoryValidator.ts:66–94, 96–118`.
**Finding & Recommendation:** `normalizeMemory` treats a missing/zero `schema_version` as a repairable field and always returns origin `stored` with a fully default memory; `loadMemory` never returns null. The spec maps `repaired_field` and `dropped_entries` to outcome `repaired` (line 409) and FR-079 explicitly permits importing repaired backups. Consequence: a JSON file such as `{}` or `{"foo":1}` — or any backup that lost `language_config` and `error_ledger` to truncation-adjacent corruption — is classified `repaired`, accepted after one confirmation, and replaces the active record with factory defaults. FR-076 only rejects empty/non-JSON/non-object/invalid-version inputs, so this data-loss path is unmitigated. Worse, it breaches the strict per-language isolation invariant of Features 001/003: `normalizeMemory:87` only rejects a mismatch when `target_language.code` is a non-empty string, so a German backup with a missing/empty target code is repaired to the *active* language and its ledger entries are imported into the wrong language's file. Recommendation: `validateBackup` must require structural presence of `schema_version`, `language_config.target_language.code`, and the six top-level fields before accepting; treat wholesale absence as `invalid_shape`; reject (not repair) any backup whose target code cannot be positively matched to the active language; and cap "repairable" to the documented field-level repairs.

---

### Blocker — Import after a failed load can never be persisted, contradicting FR-080
**Affected scope:** FR-074 (line 265), FR-080 (line 271); `src/store/useMemoryStore.ts:395–397, 431–443`.
**Finding & Recommendation:** FR-074 deliberately allows import "even if the current memory is null due to a failed load." But a failed load leaves `driveFileId = null` (`useMemoryStore.ts:481`), and `runWrite` returns silently before setting `syncStatus` when `fileId === null` (lines 395–397). So `replaceMemory` → `scheduleSync` → `runWrite` executes zero network writes, leaves `pending` stranded, leaves `isDirty: true`, and leaves the badge at its previous state (usually `error`). FR-080's guarantees ("exactly one debounced save," "exactly one trailing write MUST carry the imported record") are therefore unsatisfiable in the exact scenario the spec calls out. There is no error, notice, or recovery requirement for this state; only an unmentioned `connectDrive` would fix it. Recommendation: either disable import while `driveFileId` is null and state that, or make `replaceMemory` re-run discovery/create before scheduling the write, and add a requirement/edge case for "import while the Drive file identity is unknown."

---

### Major — The five-code model error taxonomy is too coarse for the specified retry table; unrecoverable failures will be retried forever
**Affected scope:** FR-045 (line 230), Error-to-action mapping table (lines 414–427), Edge Cases (line 140); `src/services/llmClient.ts:78–82`.
**Finding & Recommendation:** `mapHttpStatus` maps 401/403 → `AUTH_ERROR`, 429 → `RATE_LIMIT`, 408/504 → `TIMEOUT_ERROR`, and **every other non-2xx status → `NETWORK_ERROR`**. A 400 from a bad model name, a malformed request, or a context-length overflow, and a 404 from a wrong endpoint path, all surface as `NETWORK_ERROR`, which FR-045/the table says must offer Retry. The spec's own "very long transcript / very long conversation … truncation policy out of scope" edge case (line 169) guarantees that users will hit context-length 400s. Retry can never succeed and the translated copy ("check your connection") is wrong. Recommendation: add a non-retryable `BAD_REQUEST`/`INVALID_CONFIG` code to the mapping (or forbid retry for `NETWORK_ERROR` with `httpStatus` 400/404), and add an edge case for context-length overflow. This is a cross-feature contract change (Feature 002), so record it as an explicit amendment, not an assumption.

---

### Major — No transport-security requirement for the user-supplied `baseUrl`; API key and learner content can be sent in cleartext
**Affected scope:** FR-022/FR-026 (lines 204, 208), FR-037/FR-038 (lines 222–223), Out of Scope (line 639).
**Finding & Recommendation:** Settings validation is only "non-empty" for `baseUrl`, `model`, and `googleClientId`. Nothing requires `https:`, rejects `http:`, or warns for non-localhost plaintext. The API key is sent as a `Bearer` header and every learner turn plus the compiled system prompt is sent to that endpoint. A hostile or typo'd `http://` endpoint leaks both the credential and the learner's personal writing, which directly contradicts the product's privacy framing (User Story 2's rationale at line 37). There is also no disclosure/consent requirement that learner text is transmitted to a third-party endpoint, and no requirement to trim/normalize the entered URL. Recommendation: require `https:` (allow `http://localhost` explicitly), reject other schemes with a translated inline error, state that the endpoint receives learner content and the key, and require trimming on save (a trailing space in `model` also produces a 400 that is mislabeled as a network error, see the prior finding).

---

### Major — The sync badge cannot represent "changes pending" and will display stale success during the debounce window
**Affected scope:** FR-013 (line 192), FR-021 (line 200); `src/store/useMemoryStore.ts:431–443`, `src/locales/en.json:37` ("Saved to Drive").
**Finding & Recommendation:** `scheduleSync` sets only `isDirty: true`; `syncStatus` is not touched until the timer fires and `runWrite` sets `syncing`. After a successful save the status is `saved`; the learner sends another turn, and for the full 1.5 s debounce (default at `useMemoryStore.ts:111`) the badge still says "Saved to Drive" while unsaved content exists. FR-021 defines `idle` as "no changes are pending," but the store's actual `idle` does not mean that, and `isDirty` — the only truthful signal — is never named in the badge contract. Recommendation: define the badge derivation explicitly (e.g., `isDirty && !inFlight → syncing`, or add a sixth `pending` presentation state) and stop describing `idle` as "no pending changes." Also note that `error` conflates load failures and save failures, so the "We couldn't save" copy is shown after a failed *load* with nothing being saved.

---

### Major — Model client is snapshot-frozen at construction; "use the configured `llmConfig`" silently breaks after a Settings save
**Affected scope:** FR-038 (line 223), `AppShellProps.createClient` (line 314); `src/services/llmClient.ts:141–143`.
**Finding & Recommendation:** `createLLMClient` validates and `Object.freeze`s the config at creation. If the shell memoizes a client (the natural reading of `createClient: (config) => LLMClient`), then changing `baseUrl`, `model`, `apiKey`, or `timeoutMs` in Settings and returning to the still-mounted Written Studio keeps sending to the old endpoint with the old credentials. The spec never states the client lifecycle or that it must be rebuilt from the current store state per request/after settings change. Recommendation: require that each send reads the current `llmConfig` and constructs (or refreshes) the client, and add an acceptance scenario: "save a new model, send again, the request body contains the new model."

---

### Major — Retry state machine is self-contradictory and the declared state type cannot express it
**Affected scope:** FR-040 (225), FR-046 (231), FR-047 (232), `StudioRequestState` (339–342), Scenario US3.12 (74), SC-004 (651).
**Finding & Recommendation:** FR-040 appends the learner turn only on success; FR-046 restores the failed text to the composer; FR-047 also offers a retry that "re-sends the last failed message without duplicating the learner turn." If the text is back in the composer, a retry action is redundant and pressing both produces a duplicate turn — exactly what SC-004 forbids. Additionally, `StudioRequestState.failed` carries only `errorKey` and `requestId`; no field holds the failed message, so the normative type cannot implement FR-047. Recommendation: choose one recovery model (composer restore **or** threaded failed turn + retry), state exactly when the composer is cleared, and add the failed payload to the state type if retry is kept.

---

### Major — "Exactly one call" guarantees are unenforceable as written (StrictMode, render-phase builders)
**Affected scope:** Scenarios lines 19, 23–27, FR-004 (180), FR-007 (183), FR-036 (221), FR-051 (239), FR-058 (246), SC-006/SC-007 (653–654).
**Finding & Recommendation:** The spec asserts "exactly one memory load," "`buildWrittenStudioPrompt` called once," "exactly one chat request," "`buildVoiceDebriefPrompt` called once," etc., without defining "call" vs. "request that reaches the port." In React 19 dev builds under `StrictMode` (`src/main.tsx:7`), mount effects run twice; the store dedupes same-language loads (`useMemoryStore.ts:459–465`) but a duplicate service call still occurs unless the shell has an explicit one-shot guard, which the spec does not require. Builders invoked during render are called on every render, so the test can only pass by construction at send time — which the spec never says. Recommendation: state idempotency at the behavior level ("at most one load reaches the Drive boundary per resolved language; at most one network request per send") and define the shell's startup guard; avoid constraining render-phase builder calls.

---

### Major — Startup deterministic-locale scenario contradicts the shipped locale resolver
**Affected scope:** US1 Scenario 1 (line 23), Assumptions (line 666); `src/store/useSettingsStore.ts:49–61`, `src/services/uiLocale.ts:24–33`.
**Finding & Recommendation:** Scenario 1 asserts that with no saved preferences the interface locale is `es`. `createInitialSettingsState` seeds the locale through `resolveUiLocale` with `browser: navigator.languages`, so a browser set to English produces `en`, not `es`. Under jsdom the default is typically `en-US`, so the scenario fails deterministically in the very test harness the spec relies on. Recommendation: either remove the browser input from the default (and record that decision as an alternative) or rewrite the scenario to "no saved preferences and a stub browser list yielding no supported locale → `es`." As written it is neither deterministic nor true.

---

### Major — Target-language authority is duplicated across two stores with no sync contract
**Affected scope:** FR-004 (180), FR-007 (183), `AppShellProps.memoryStore` (309); `src/store/useMemoryStore.ts:475–488`; `specs/003-drive-persistence-stores/spec.md:222` (FR-033, `onLanguageLoaded`).
**Finding & Recommendation:** `useSettingsStore.activeTargetLang` is the persisted preference; `useMemoryStore.activeTargetLang` is the in-memory active record. Both are exposed and both are used in requirements (FR-004 reads settings, the Wiki/import and `replaceMemory` rely on the store's copy). Feature 003 provides an `onLanguageLoaded` callback precisely to publish one to the other, but `useMemoryStore` is exported as a singleton constructed with no callback (`useMemoryStore.ts:664–670`), and this spec never mentions the callback, the publish direction, or which store wins on divergence. On first run, settings stays `null` while the memory store becomes `en-US`. Recommendation: declare a single authoritative source, describe the publication mechanism (or require the shell to persist the resolved language), and add a scenario for the divergence case.

---

### Major — Invalid persisted target-language codes are not handled and can strand the app
**Affected scope:** FR-004 (180), FR-006 (182), FR-007 (183); `src/store/useMemoryStore.ts:452–457, 514`, `src/services/googleDrive.ts:42–44, 285–291`.
**Finding & Recommendation:** FR-006 validates only codes entered through the custom-language control. A code restored from `localStorage` (corrupt, hand-edited, or from an older app version) is passed straight to `loadLanguageMemory`, which only checks non-empty. With a Drive session, `findOrCreateMemoryFile` calls `assertLanguageCode` and **throws a `TypeError`** rather than returning a `DriveResult`; the store does not catch it, so the startup promise rejects, `memory` stays null at `syncStatus: 'syncing'`, and no view can recover. The edge-case list does not include "persisted target language invalid." Recommendation: validate the persisted code at startup with the same guard and fall back to `en-US` (with a translated notice), and require the shell to handle a rejected `loadLanguageMemory`.

---

### Major — The i18n instance lifecycle and provider are absent from the component contract
**Affected scope:** FR-008/FR-010 (184–186), Component boundaries (304–325); `src/config/i18n.ts:14–34`, `src/main.tsx`, `src/App.tsx`.
**Finding & Recommendation:** The spec requires `i18next.changeLanguage()` and "every string re-renders," but `AppShellProps` exposes no i18n instance/port, and nothing says who creates the instance, how it is provided, or that `react-i18next` is wired (`createI18n` builds a bare `createInstance()` without `initReactI18next`; `main.tsx` renders `App` with no `I18nextProvider`). Two consequences: (a) the shell will bind to a module singleton, so changing the language in one test leaks into the next — contradicting the "independently testable" claim at line 323 and making SC-002 unreliable; (b) whichever module owns the singleton is undeclared, so the language-switch path has no defined owner. Recommendation: add the i18n instance to the injected surface (or explicitly declare the module singleton + a test reset), and state the provider/initialization requirement, including `initReactI18next`.

---

### Major — Load diagnostics are never rendered, so repaired/dropped data is silently discarded
**Affected scope:** FR-011 (187), Edge cases (156), Locale Key Contract `memory.notices.*` (601–609); `src/store/useMemoryStore.ts:62, 520–529`.
**Finding & Recommendation:** The store exposes `diagnostics`, and Feature 001 User Story 2 requires a "clear, non-blocking notice that defaults were applied." This presentation-layer spec never requires any view to consume `diagnostics` or `memory.notices.repaired/dropped/genericPreset`; the only consumer of `memory.notices.*` is the import flow. So a Drive load that dropped ten ledger entries because they were malformed shows no notice. That is a behavior regression in the feature that owns the presentation layer. Recommendation: add a requirement that the shell or Wiki surfaces load diagnostics through `memory.notices.*` with interpolation, and add a scenario for "load returns repaired/dropped diagnostics."

---

### Major — Wiki ordering will duplicate the prompt compiler's comparator because it is not exported
**Affected scope:** FR-066 (257), FR-058/FR-059 (246–247); `src/services/promptBuilder.ts:23–30, 32–38`.
**Finding & Recommendation:** `compareActiveErrors` is module-private and `selectActiveErrors` filters to `active` and caps at five. FR-066 requires the Wiki to sort the *whole* ledger with "the same deterministic order as the prompt compiler." No shared export exists, so the Wiki must reimplement the comparator, and no test binds the two — exactly the drift the "same order" clause is meant to prevent. Recommendation: declare a shared exported comparator (or `sortLedger(entries)`), have both `selectActiveErrors` and the Wiki consume it, and state explicitly that the Wiki does not inherit the active-only filter or the cap.

---

### Major — `validateAndMigrateMemory` is a rejected alias and the backup adapter re-creates shipped helpers
**Affected scope:** FR-075 (266), contract additions (384–389), Backup adapter (391–410); `src/services/memoryValidator.ts:341`, `src/services/googleDrive.ts:58–72`, `specs/003-drive-persistence-stores/research.md:43`.
**Finding & Recommendation:** `validateAndMigrateMemory(raw: string | null, ctx: LoadContext): LoadResult` is byte-for-byte `loadMemory`; Feature 003's research explicitly rejected a wrapper as "a third name for the same call," and FR-075 nevertheless calls it "the existing `validateAndMigrateMemory` pipeline" when no such symbol exists. In parallel, `serializeMemoryBackup`/`backupFileName` duplicate the exported `serializeMemoryForDrive`/`memoryFileName`, including the language-code guard. The net-new behavior is zero and the drift risk is real (two serializers, two file-name rules). Recommendation: call `loadMemory`, `serializeMemoryForDrive`, and `memoryFileName` directly (or relocate the pure helpers to a neutral module) and delete the three new declarations. If a wrapper is genuinely wanted, record it as an explicit amendment to 003.

---

### Major — New store actions silently amend Feature 003's normative contract and are missing from the shell's typed props
**Affected scope:** Lines 302, 321–325, FR-082–FR-086 (276–280), `MemoryUiActions` (363–372), `AppShellProps.memoryStore` (309), `specs/003-drive-persistence-stores/spec.md:531–551`.
**Finding & Recommendation:** The spec says Features 001–003 "fix the data and service boundaries" and that the store lifecycle is "reused verbatim" (line 679), then adds `setErrorStatus`, `removeError`, and `replaceMemory` and forbids views from mutating store state directly. Meanwhile `AppShellProps.memoryStore` is typed as `MemoryStore`, whose normative definition in Feature 003 does not include those actions. The same unacknowledged-amendment pattern appears with `buildVoiceDebriefPrompt` vs. Feature 002 FR-001 ("exactly two pure prompt builders," `specs/002-prompt-compiler-llm-client/spec.md:154`). Recommendation: state the amendments explicitly, publish the updated `MemoryStoreActions` surface (or an intersection type), and add a cross-feature note so the implementation does not fork the store type.

---

### Major — Untestable success criteria and a hardcoded-copy audit that cannot prove the claim
**Affected scope:** SC-001 (648), SC-003 (650), SC-012 (659), closing statement (682); `src/test/noLiteralAudit.test.ts:36–108`, `package.json`.
**Finding & Recommendation:** SC-001 claims "a source audit finds zero shipped user-facing literals in `src/components/`," but the specified mechanism (`noLiteralAudit`) only searches for *known dictionary sentences*; a new hardcoded `"Send"`, `"Saved"`, or `"Try again"` passes. SC-003 ("at most three interactions") is a human metric that cannot be automated, yet line 682 claims all metrics are automated. SC-012 ("100% of interactive controls have a non-empty accessible name") requires an accessibility engine, and neither `jest-axe` nor `axe-core` is a dependency in `package.json`; no requirement adds one. FR-098's viewport widths are never defined. Recommendation: narrow SC-001 to the achievable guarantee ("no shipped dictionary sentence is duplicated in source") or specify a real literal detector (JSX text-node/attribute allowlist), replace SC-003 with an automated reachability check, name the a11y tooling and add it to the toolchain, and define the viewport breakpoints.

---

### Major — The locale-key audit does not actually read the dictionaries, and the contract it validates adds ~200 keys
**Affected scope:** FR-087–FR-089 (284–286), Locale Key Contract (429–611); `src/types/i18n.ts:1–32`, `src/test/i18n-types.test.ts:15–51`.
**Finding & Recommendation:** FR-088 claims a key present in a dictionary but absent from `LOCALE_KEYS` will "fail the type-level audit." The existing test does not read either dictionary; it asserts `LocaleKey` equals a hardcoded 28-member union and `expect(LOCALE_KEYS).toHaveLength(28)`. Adding the key tree in this spec requires editing both the union and the count, and a dictionary-only addition will not fail anything. The hand-maintained third copy of ~200 key strings is also a standing drift source. Recommendation: either extend the audit to compare flattened `en.json`/`es.json` leaves against `LOCALE_KEYS` (and remove the length pin), or derive the key union from the dictionaries and delete the manual list.

---

### Major — Cost/quota ceiling is unbounded by design, with no risk disclosure
**Affected scope:** FR-034–FR-036 (219–221), Edge case (169), Out of Scope (639); `src/services/llmClient.ts:163–168`.
**Finding & Recommendation:** Every Written Studio turn resends the full system prompt plus the entire growing transcript; every Voice debrief sends the entire pasted transcript as one user message; the spec explicitly puts truncation out of scope. On a BYO-key, zero-backend product the learner pays per turn and cost grows quadratically over a session, while a long transcript deterministically overflows the context window (and is then mislabeled as `NETWORK_ERROR` and offered Retry). Target-language switches also discard but do not abort in-flight fetches (FR-048 only discards results), so switched-away requests still consume quota. The Risks section that would have to own this is missing entirely. Recommendation: define a transcript/turn cap or a token-budget heuristic (e.g., keep the last N turns), abort in-flight requests on language switch, and add the cost ceiling plus the context-overflow failure mode to Risks & Mitigations.

---

### Nit — Custom-language validation restates the Drive adapter's private guard instead of reusing it
**Affected scope:** FR-006 (182), FR-093 (290); `src/services/googleDrive.ts:35, 42–44`, `src/store/memoryCache.ts:18–25`.
**Finding & Recommendation:** FR-006's character rule is exactly the `LANGUAGE_CODE` regex used by both `googleDrive` and `memoryCache`; a third copy is precisely how "the UI accepts a code the adapter throws on" happens when one copy changes. Export or share one validator and cite it. (In practice the two regexes already agree, so this is a maintenance defect, not a live bug.)

---

### Nit — Export failure feedback is not expressible through the declared download port
**Affected scope:** FR-072–FR-073 (263–264), `AppShellProps.downloadBackup` (316), backup adapter note (410).
**Finding & Recommendation:** `downloadBackup: (fileName, content) => void` has no failure channel (no `Promise`, no result type), yet FR-073 requires "translated success or failure feedback." Either make the port return a result/promise or state that only synchronous throws are treated as failure. Also specify `URL.revokeObjectURL` cleanup if a Blob URL is used, so repeated exports do not leak.

---

### Nit — Import diagnostic mapping misclassifies non-repair conditions
**Affected scope:** Line 409; `src/services/memoryValidator.ts:102–104, 255–260`.
**Finding & Recommendation:** `same_language_pair` is a non-blocking warning, not a repair, but the mapping sends it to outcome `repaired`, so FR-079 will tell the learner "repairs occurred" for a perfectly valid backup. `ui_locale_fallback` is also not a user-visible repair and, because `validateBackup`'s `ctx.uiLocale` will be whatever the Wiki fabricates, import can silently rewrite the record's `ui_locale` to `FALLBACK_LOCALE` (`'es'`) while the interface is English. Recommendation: map `same_language_pair` to `valid`; drop or explicitly handle `ui_locale_fallback`; and state which `ui_locale`/`native_language` values an import is allowed to change (the spec's own assumption at line 667 says it should not change interface locale).

---

### Nit — OAuth consent denial has no distinct error classification
**Affected scope:** FR-019 (198), scenario US2.6 (48), table (423–427); `src/services/googleIdentity.ts:118–120`.
**Finding & Recommendation:** A user closing or denying the Google consent popup is mapped to `DRIVE_API_ERROR` → `drive.errors.api` ("Drive rejected the operation. Retry or check the file."), which is misleading for an intentional cancel and offers no actionable guidance. The spec promises "the matching translated Drive error" but the taxonomy cannot distinguish denial. Either add a user-facing "connection cancelled" notice or document that denial is presented as the generic API error.
