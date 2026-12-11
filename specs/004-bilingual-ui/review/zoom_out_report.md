# Stage 5 — Initial Zoom Out Review

**Target**: `specs/004-bilingual-ui/spec.md`
**Range**: Full file, lines 1–682
**Standard**: Zoom-Out Standard
**Reviewer**: `egm-zoom-out`
**Date**: 2026-12-11

> Reviewer note: external reads of the persona and standard under `/home/jumidi/.cache/...` were denied (`permission.rejected: external_directory`). The audit used the target document, the listed context files, and the Zoom-Out criteria. Findings are preserved as returned.

## Findings

### Blocker 1 — `validateAndMigrateMemory` is a third name for `loadMemory`
**Scope:** Lines 266 (FR-075), 384, 389; `src/services/memoryValidator.ts:341`
**Rationale:** The spec declares `validateAndMigrateMemory(raw: string | null, ctx: LoadContext): LoadResult` and then states it "delegates to the existing `loadMemory` and normalization path." That is a byte-for-byte alias of `loadMemory` (memoryValidator.ts:341, already exported with the identical signature). Feature 003 already settled this exact question and rejected the wrapper explicitly: `specs/003-drive-persistence-stores/research.md:43` — *"a separate `validateAndMigrateMemory` wrapper (a third name for the same call...)"*. FR-075 additionally calls it "the existing `validateAndMigrateMemory` pipeline," but no such symbol exists in the repo (grep confirms zero hits in `src/`). The spec is manufacturing an API surface and a new public name for a function that ships. Call `loadMemory` directly; keep the FR-075 prohibition on parallel validators and delete line 384.

### Blocker 2 — `memoryBackup.ts` reinvents two existing pure helpers
**Scope:** Lines 391–410 (Backup adapter contract), 263 (FR-072), 395–396; `src/services/googleDrive.ts:58,63`
**Rationale:** `serializeMemoryBackup(memory)` is the same six-field serializer as `serializeMemoryForDrive(memory)` — the spec even says it "reuses the strict six-field serialization already used for Drive" while declaring a *second* exported function in a *new* module. `backupFileName(langCode)` is `memoryFileName(langCode)`, including the identical `assertLanguageCode` guard (`src/services/googleDrive.ts:35,58`). The net new code is zero and the divergence risk is real: two serializers can drift apart from `CompAIMemory` (e.g., when `schema_version` handling changes) and the exact-six-fields guarantee (SC-009) would be enforced twice. Import the existing two functions. If importing `googleDrive.ts` from a UI module is undesirable coupling, relocate those two pure helpers to a neutral module — but do not create parallels. This is the single largest YAGNI/reinvention item in the document.

### Blocker 3 — Two authoritative sources for `ui_locale`, contradicting an already-implemented contract
**Scope:** Line 667 (assumptions), 184–185 (FR-008/FR-009), 409, 620
**Rationale:** The assumption states "the authoritative interface locale is the settings store; this feature does not rewrite the memory record's stored `ui_locale` field." Feature 001 FR-031/FR-033 says the opposite: *"After the active memory loads, a supported stored `ui_locale` wins and updates the cached value; if it differs… the UI switches without a reload."* `normalizeMemory` implements that precedence today (`memoryValidator.ts:255–279`, `repairLanguageConfig`), and `useSettingsStore` persists `uiLocale`. Under this spec, `language_config.ui_locale` becomes write-only dead data that 001's loader still trusts, and `validateBackup`/`replaceMemory` will import a backup's `ui_locale` into the record while the settings store ignores it. Worse, import is allowed to replace the whole `CompAIMemory` including `native_language`, silently changing the language of correction explanations (FR-042) with no story or scenario covering it. This is an architectural dead-end inherited from a real conflict, not a UI decision. Reconcile with 001 explicitly (either settings wins *and* 001's precedence is amended, or the record wins *and* FR-008 writes it back), and constrain what import may replace.

### Blocker 4 — A "presentation layer" feature that ships two new domain capabilities
**Scope:** US4 (lines 80–103), US5 (105–129), FR-058–064, FR-074–080, 374–410
**Rationale:** The stated input is the *presentation layer* connected to existing stores/services/prompts. But the document adds: (a) a new pure prompt `buildVoiceDebriefPrompt`, a new extraction model round-trip, a new `MemoryUpdates` preview/apply state machine, and (b) a backup import workflow with a new validator, a new service module, three new store actions, and a pending-write concurrency contract. Those are new feature surfaces, not UI. Voice Bridge's core value — preview + copy of `buildVoiceBridgePrompt` — already ships from Feature 002 and needs only a view; model-assisted debrief extraction is speculative next-step value. Manual JSON backup/restore duplicates persistence that already exists in three places (Drive file, `memoryCache` localStorage layer, Drive reconnect). Slice this: Ship P1 shell/Studio plus prompt-preview/copy first; defer debrief extraction and import/export (export-only at most) to a separate feature where their own store/service contracts can be designed. As written this is a five-feature plan wearing one spec title.

### Major 5 — `validateBackup(raw, ctx)` leaks store-internal context into the UI
**Scope:** Lines 384, 402–405; `src/store/useMemoryStore.ts:361–373`
**Rationale:** The signature requires the view to fabricate a `LoadContext` — `fileName`, `label`, `direction`, `uiLocale`, `nativeLanguage`, `today`. That object is currently produced by the memory store's private `contextFor` (useMemoryStore.ts:361) and by `loadContextFor` in googleDrive.ts:188, both of which resolve the preset and the clock. Requiring `SettingsView`/`WikiView` to reconstruct it means the view must import `resolvePreset`, `DEFAULT_NATIVE_LANGUAGE`, `FALLBACK_LOCALE`, and a date source — exactly the boundary FR-012 and FR-325 forbid ("components MUST NOT import Drive endpoints… they call the stores and services"). Take `(raw, langCode)` and let the backup service resolve context internally the way `findOrCreateMemoryFile` already does, or expose the import through a store action. Also: mapping seven diagnostic codes to four outcomes (line 409) belongs in `plan.md`, not the spec.

### Major 6 — Component inventory invented before any component exists
**Scope:** Lines 304–325
**Rationale:** The document names fourteen components (`AppShell`, `TopBar`, four views, `SyncBadge`, `LanguageSelector`, `ErrorBanner`, `CorrectionCard`, `TierBadge`, `EmptyState`, `ConfirmInline`, `StatusAnnouncer`). `src/components/` does not exist; `src/App.tsx` is still the Vite starter. `TierBadge`, `EmptyState`, `StatusAnnouncer`, and `ConfirmInline` are each a handful of lines and have one call site today. Prescribing them as independent named files in a spec is pre-decomposition — the kind of "interface now to avoid refactoring later" that usually produces the refactor anyway. Specify the four views plus the shell; let shared primitives appear from real duplication under the TDD loop.

### Major 7 — The DI port surface contradicts "AppShell is the only wiring point"
**Scope:** Lines 307–318 (`AppShellProps`), 321, 323, 188 (FR-012)
**Rationale:** Line 321 says `AppShell` "is the only component that wires stores to views," while line 323 says each view "accepts optional injected ports with defaults that delegate to the real stores and services" — i.e. every view imports and selects from the singleton stores directly. Both cannot be true. Compounding this, `AppShellProps` exposes seven optional ports (`memoryStore`, `settingsStore`, `requestToken`, `createClient`, `clipboard`, `downloadBackup`, `now`). Every one of them has a factory-level equivalent already: `createMemoryStore(deps)` (useMemoryStore.ts:340), `createLLMClient(config, deps)` (llmClient.ts:141), `requestDriveAccessToken(clientId, deps)` (googleIdentity.ts:78), and the existing fake drive/harness in `src/test/fixtures/storeHarness.ts` + `src/test/fixtures/llmHarness.ts`. The component-level port bundle is a speculative facade that will force every new prop through `AppShell` forever. Reuse the injected factories/harness in tests and let views read stores directly (one wiring story), or keep ports and drop line 323 — not both.

### Major 8 — Wiki ordering will silently duplicate the prompt compiler's comparator
**Scope:** Line 257 (FR-066), 624 (`LedgerView`)
**Rationale:** FR-066 demands the same ordering as the prompt compiler (`occurrences` desc, `last_seen` desc, `id` asc), but `compareActiveErrors` is module-private in `promptBuilder.ts:23–30` and only sorts *active* entries. FR-066 sorts the whole ledger. So the implementation must copy the comparator (and adapt the filter) inside a component, with no test binding the two. That is exactly the divergence the "reuse" clause is supposed to prevent. Specify one shared pure selector (e.g. export a ledger sorter from `promptBuilder` and have both `selectActiveErrors` and the wiki consume it) instead of restating the comparator as prose.

### Major 9 — Custom-language validation duplicates the Drive adapter's existing guard
**Scope:** Lines 182 (FR-006), 186–187, 290 (FR-093)
**Rationale:** "non-empty, ASCII letters/digits/hyphens, no leading/trailing hyphen" is verbatim `LANGUAGE_CODE = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/` in `googleDrive.ts:35` with `assertLanguageCode` at :42. Two copies of one code-shape rule is the classic "UI accepts what the adapter will throw on" gap — e.g. `pt-BR-` passes one implementation and throws in the other. Export the existing validator (or expose it through a shared config helper) and cite it; do not restate the character rule as a new FR-level contract.

### Major 10 — Retry state model is self-contradictory
**Scope:** Lines 230–232 (FR-045, FR-046, FR-047)
**Rationale:** FR-046 requires restoring the learner's message to the composer on failure. FR-045 then offers a "retry action". FR-047 defines retry as "re-send the last failed message without duplicating the learner turn in the thread." If the message is back in the composer, there is no duplicate turn to avoid and a retry button is redundant; if there *is* a learner turn in the thread, FR-046's restore duplicates it. A naive implementer will build both and produce the doubled turn SC-004 explicitly forbids. Choose one model (restore-only, or thread-turn + retry) and delete the other.

### Major 11 — "Exactly one memory load" has no contract that survives React 19
**Scope:** Lines 23, 24, 26, 180 (FR-004), 183 (FR-007); SC-003/SC-006
**Rationale:** US1 scenarios assert "exactly one memory load is requested" for startup and language switches. In React 19 dev builds an effect that calls `loadLanguageMemory` runs twice under StrictMode, and this production-style app would call the service twice. The store does dedupe concurrent/duplicate loads (`useMemoryStore.ts:459–465`), but a duplicate call still hits the service unless the UI is written with a one-shot guard. Nothing in the spec states the startup effect's idempotency contract, and US1.1's independent test ("exactly one memory load is requested") is untestable as written without knowing whether "requested" means "called" or "reached the Drive port." State the guard at the requirement level (one-shot resolution per language selection) rather than asserting a call count.

### Major 12 — The hardcoded-copy guarantee is stronger than the audit that enforces it
**Scope:** Lines 186 (FR-010), 289 (FR-092), 648 (SC-001), 659 (SC-012); `src/test/noLiteralAudit.test.ts`, `src/types/i18n.ts:1–32`
**Rationale:** SC-001 promises "zero shipped user-facing literals in `src/components/`," and FR-092 defines the mechanism as detecting "a literal label… copied from a dictionary." The existing audit (`noLiteralAudit.test.ts:36–64,68–107`) only searches for *known dictionary sentences*, so a brand-new hardcoded `"Save"`, `"Loading…"`, or `"Send"` passes untouched. The measurable outcome therefore cannot be produced by the specified test; either narrow SC-001 to "no dictionary sentence is duplicated in source" or specify a real detector (JSX text-node / attribute allowlist). Related maintenance risk: FR-088/FR-089 require the hand-maintained `LOCALE_KEYS` array (`types/i18n.ts:1–32`, pinned by `i18n-types.test.ts:15–51`) to grow from 28 to roughly 200 entries and stay in lockstep with two dictionaries. Derive the key union from `en.json` (`keyof`/template-literal flattening) instead of hand-writing a third copy — that removes an entire class of drift and the type-audit test with it.

### Major 13 — FR-080 re-specifies Feature 003's internal write-queue mechanics
**Scope:** Lines 271 (FR-080), 371
**Rationale:** "Any not-yet-started pending snapshot… MUST be replaced; after an in-flight write completes, exactly one trailing write MUST carry the imported record" describes the private `pending`/`trailing`/`writePromise` protocol in `useMemoryStore.ts:354–443`, which Feature 003 already owns (FR-044/FR-045). At spec altitude the requirement should be observable: "the imported record is persisted exactly once and the discarded record is never persisted afterwards." Stating it as internal snapshot surgery couples this feature to 003's implementation and forbids any refactor of `scheduleSync`. Same objection for FR-086's "reuse the existing immutable commit and debounced-sync path" — correct instruction, wrong altitude (belongs in `plan.md`).

### Nit 14 — `now?: () => Date` is a speculative port
**Scope:** Line 317
**Rationale:** No requirement consumes a clock: `last_seen` is displayed verbatim (line 674), the store owns timestamps (`now` is already a `createMemoryStore` dependency), and import/export adds no date. Delete it or state which story needs it.

### Nit 15 — The 180-line Locale Key Contract is a copy deck, not architecture
**Scope:** Lines 429–611
**Rationale:** Key names, nesting, and an `a11y` namespace that duplicates visible labels (`a11y.nav` vs `nav.label`, `a11y.copyPrompt` vs `voice.prompt.aria`) are implementation decisions being frozen before the first component is written; any rename now becomes a spec change. The parity test and derived key type (see Major 12) already guarantee the properties this contract is trying to guarantee. Move the tree to `plan.md`/`tasks.md`.

### Nit 16 — State types that add ceremony without behavior
**Scope:** Lines 344–358, 364–369
**Rationale:** `DebriefPreview` wraps a single `MemoryUpdates` field with no invariant. `VoiceCopyState` is `idle|copied|failed` plus a timer requirement (FR-055) that is a test detail, not a user-visible contract. `SettingsDraft.timeoutMs: string` bakes a form-input representation into the normative contract. `MemoryUiActions` declares a second action interface that must be merged into `MemoryStoreActions` anyway. Trim to the types that carry a discriminated state machine (the studio request state) and let the rest emerge.

### Nit 17 — Ambiguous rejection policy in `setErrorStatus`
**Scope:** Line 277 (FR-083)
**Rationale:** "An unknown identifier or an invalid status MUST be a no-op **or** a `TypeError`" is two incompatible contracts in one requirement, and the difference determines whether the UI can show an error. Pick one (the repo's precedent is `TypeError` for programmer errors, no-op for missing data — see `assertPatch` at useMemoryStore.ts:310 and `applyTurnUpdates`'s null-guard at :553).

### Nit 18 — Feature 002's "exactly two prompt builders" is amended without acknowledgement
**Scope:** Line 378; `specs/002-prompt-compiler-llm-client/spec.md:154` (FR-001)
**Rationale:** 002 FR-001 says the system "MUST expose exactly two pure prompt builders." Adding `buildVoiceDebriefPrompt` contradicts that clause. One sentence stating the amendment (and that purity/ determinism rules carry over) avoids a later "which spec wins" review.

### Nit 19 — `isMemoryUpdates` should *be* the nested guard, not a twin
**Scope:** Line 381; `src/types/llm.ts:141–170`
**Rationale:** The spec correctly forbids a divergent schema, but the mechanism chosen is a second exported guard alongside the existing private `isNewErrorSuggestion`/`isCollocationSuggestion` used by `isWrittenStudioResponse`. Implementation should refactor `isWrittenStudioResponse` to delegate to `isMemoryUpdates`, so there is one code path; otherwise "same shape" is enforced by reviewer memory.

### Nit 20 — Requirements-quality checklist asserts something the document contradicts
**Scope:** `specs/004-bilingual-ui/checklists/requirements.md:9,19,30`
**Rationale:** The checklist marks "No implementation details (languages, frameworks, APIs)" as passing while the body contains TSX/TS interface definitions, a component file map, and a 180-line JSON tree. The checklist being green is actively misleading for the next reviewer; either re-scope the checklist or move the contracts to `plan.md`. (Same for "Requirements are testable and unambiguous" given Major 10 and Nit 17.)

---

**Highest-leverage simplification:** delete the `memoryBackup.ts` module, the `validateAndMigrateMemory` and `backupFileName`/`serializeMemoryBackup` declarations, and the seven-port `AppShellProps`; call `loadMemory`, `serializeMemoryForDrive`, and `memoryFileName` directly; resolve the Feature 001 `ui_locale` precedence conflict; and split debrief extraction plus backup import/export into a follow-up feature. That removes roughly 200 of the 682 lines without losing any behavior the stated user problem requires.
