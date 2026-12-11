# Tasks: CompAI Bilingual UI — Shell, Written Studio, Voice Bridge, Wiki & Settings

**Input**: Design documents from `/specs/004-bilingual-ui/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`.

**Tests**: Mandatory. This feature uses strict TDD. Every task below contains three explicit phases:

1. **[RED]** — write the listed Testing Library test first, assert translated copy through `i18n.t('<key>')` (never a literal sentence), and confirm it fails for the expected missing behavior.
2. **[GREEN]** — write the minimum React 19 + Tailwind v4 implementation that makes the test pass.
3. **[REFACTOR]** — remove duplication, enforce strict types and full i18n coverage, then run the Gate 4 command: `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`.

**Path correction**: The requester brief names `specs/004-ui-studio-and-bridge/`; that directory does not exist. This task list uses the actual Feature 004 directory, `specs/004-bilingual-ui/`, and the plan's `src/components/views/` layout. There is no top-level `src/views/`.

## Pre-flight (not a task)

Before T001, apply the Spec Reconciliation table in `plan.md` (C-01 through C-24) to `spec.md`. This is a documentation prerequisite, not an implementation task. It prevents tests from being written against the review blockers.

## Test Rules

- Use `createTestI18n(locale)` from `src/test/fixtures/uiHarness.tsx` and `i18n.t('key')` for expected copy. Do not hardcode Spanish or English sentences in tests.
- Prefer `getByRole` and `getByLabelText` with translated names. Use `getByTestId` only for non-semantic containers.
- Use `userEvent` for interaction. Use `fireEvent.change` only for file inputs.
- Use `vi.useFakeTimers()` for the copy reset and debounce. Freeze `now` where dates are written.
- Every test must be deterministic: no real network, Drive account, clipboard, Blob URL, or file system.
- A RED step is complete only when the new test fails for the expected missing behavior, not because of a syntax or import error.
- Pure services, stores, and configuration tasks use unit or configuration tests because no component exists yet. Every consuming view task includes the translated user-flow test with Testing Library; no UI behavior is accepted without a component test.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task).
- **[Story]**: `US1`–`US5`, mapped to the spec's user stories.
- Every task includes exact file paths and the RED/GREEN/REFACTOR steps.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Make the test runner, i18n type system, provider, Tailwind entry, and UI harness deterministic before any view exists.

- [x] T001 [P] Testing environment: **[RED]** add `src/test/uiEnvironment.test.ts` that renders a probe with `@testing-library/react`, uses `window.matchMedia` and `ResizeObserver`, and asserts cleanup between tests; it must fail because the setup/config is incomplete. **[GREEN]** update `vitest.config.ts` (`environment: 'jsdom'`, `globals`, `setupFiles`, `clearMocks`, `restoreMocks`, `css: false`) and `src/test/setup.ts` (explicit `cleanup`, `matchMedia`, `ResizeObserver`). **[REFACTOR]** run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`.
- [x] T002 [P] Tailwind v4 entry: **[RED]** add `src/test/uiSetup.test.ts` that imports `src/index.css?raw`, asserts `@import "tailwindcss";`, and asserts the Vite starter hero markup is gone; it must fail. **[GREEN]** edit `src/index.css` (Tailwind import + `@theme` tokens + base layout), delete `src/App.css`, and remove the starter markup from `src/App.tsx`. **[REFACTOR]** run Gate 4.
- [x] T003 [P] Derived i18n keys: **[RED]** edit `src/test/i18n-types.test.ts` to assert that `LOCALE_KEYS` equals the runtime flattening of `en.json` and that `LocaleKey` includes `nav.studio`; the test must fail against the hardcoded 28-key list. **[GREEN]** edit `src/types/i18n.ts` to derive `Leaves<T>`, `LocaleKey`, and `LOCALE_KEYS` from `en.json`. **[REFACTOR]** remove the hardcoded union, update `src/test/quickstart.test.ts` if it pins a key count, run Gate 4.
- [x] T004 [P] i18n provider: **[RED]** add `src/test/i18nProvider.test.tsx` with a probe component using `useTranslation`, render it through a fresh instance, switch to English, and assert the probe changes; it must fail because `createI18n` lacks `initReactI18next` and there is no provider. **[GREEN]** edit `src/config/i18n.ts` to call `instance.use(initReactI18next)`, and wire `src/main.tsx` with `createI18n` + `I18nextProvider`. **[REFACTOR]** ensure no module-level singleton is used by tests; run Gate 4.
- [x] T005 [P] UI test harness: **[RED]** add `src/test/fixtures/uiHarness.test.tsx` that renders a translated button with `renderUi`, switches locale, resets stores, and records clipboard/download calls; it must fail because the harness does not exist. **[GREEN]** add `src/test/fixtures/uiHarness.tsx` with `createTestI18n`, `renderUi`, `resetUiStores`, `makeMemory`, `recordingClipboard`, `failingClipboard`, `recordingDownload`, `stubLLMClient`, and `deferred`. **[REFACTOR]** remove duplicate fixture setup; run Gate 4.
- [x] T006 [P] Full locale key set: **[RED]** extend `src/test/localeParity.test.ts` with the new namespaces (`nav`, `topbar`, `studio`, `voice`, `wiki`, `settings`, `category`, `a11y`, plus the new error keys) and confirm the parity test fails on the missing keys. **[GREEN]** add every key from `contracts/i18n-contract.md` to `src/locales/es.json` and `src/locales/en.json` with non-empty equivalent copy. **[REFACTOR]** confirm `diffDictionaries(es, en)` is empty and the no-literal audit still passes; run Gate 4.

**Checkpoint**: The runner, provider, Tailwind entry, key system, and harness are deterministic. No view exists yet.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared primitives and pure policies that every user story consumes.

**⚠️ CRITICAL**: No user-story task may begin until this phase is complete.

- [x] T007 [P] Button, StatusAnnouncer, EmptyState: **[RED]** add `src/test/components/Button.test.tsx`, `StatusAnnouncer.test.tsx`, and `EmptyState.test.tsx`; assert accessible names through `i18n.t(...)`, `role="status"`, disabled state, and empty-state copy. **[GREEN]** implement `src/components/ui/Button.tsx`, `src/components/ui/StatusAnnouncer.tsx`, and `src/components/ui/EmptyState.tsx` with Tailwind utilities and `lucide-react` icons marked `aria-hidden`. **[REFACTOR]** deduplicate variants; run Gate 4.
- [x] T008 [P] Select, TextField, TextArea, Badge: **[RED]** add `src/test/components/FormControls.test.tsx` covering labels, placeholders, error text, `aria-invalid`, and badge text; it must fail. **[GREEN]** implement `src/components/ui/Select.tsx`, `TextField.tsx`, `TextArea.tsx`, and `Badge.tsx`; all copy comes from props resolved by `i18n.t`. **[REFACTOR]** share field-shell styles; run Gate 4.
- [x] T009 [P] ErrorBanner and ConfirmInline: **[RED]** add `src/test/components/ErrorBanner.test.tsx` and `ConfirmInline.test.tsx` covering translated message, retry/Settings actions, focus trap, cancel, and confirm; they must fail. **[GREEN]** implement `src/components/ui/ErrorBanner.tsx` and `ConfirmInline.tsx` with `role="alert"`, focus management, and translated buttons. **[REFACTOR]** remove duplicate focus logic; run Gate 4.
- [x] T010 [P] LLM retry policy: **[RED]** add `src/test/llmRetry.test.ts` for `AUTH_ERROR` → Settings, `RATE_LIMIT`/`TIMEOUT_ERROR` → retry, `NETWORK_ERROR` 400/404 → configuration error, `NETWORK_ERROR` 5xx/absent → retry, `INVALID_LLM_JSON` → retry; it must fail. **[GREEN]** implement `src/services/llmRetry.ts` with `isRetryableLLMError` and `llmErrorAction`. **[REFACTOR]** keep the mapping table in one place; run Gate 4.
- [x] T011 [P] Shared ledger comparator: **[RED]** extend `src/test/promptBuilder.test.ts` to assert the comparator orders by `occurrences` desc, `last_seen` desc, `id` asc and that `selectActiveErrors` still filters/caps; it must fail. **[GREEN]** export `compareLedgerEntries` from `src/services/promptBuilder.ts` and make `selectActiveErrors` use it. **[REFACTOR]** remove the private duplicate comparator; run Gate 4.
- [x] T012 [P] MemoryUpdates guard: **[RED]** extend `src/test/llmTypes.test.ts` with valid and invalid `MemoryUpdates` payloads (unknown category, empty pattern/correction/expression/meaning, non-arrays); it must fail. **[GREEN]** add `isMemoryUpdates` to `src/types/llm.ts` and make `isWrittenStudioResponse` delegate to it. **[REFACTOR]** confirm one schema path; run Gate 4.

**Checkpoint**: Shared primitives and pure policies are green. User stories can proceed.

---

## Phase 3: User Story 1 — Bilingual shell, navigation, and locale switching (Priority: P1) 🎯 MVP

**Goal**: A learner can open the app, see translated chrome, switch interface locale, switch target language, navigate four views, and see Drive sync state.

**Independent Test**: Render `AppShell` with a fake Drive port and `de-DE`/`es`; assert one load, Spanish labels, four tabs, switch to English, switch to `fr-FR`, and confirm the thread clears and no German content remains.

### Implementation for User Story 1

- [x] T013 [P] [US1] AppNav tablist: **[RED]** add `src/test/components/AppNav.test.tsx` asserting `role="tablist"`, four tabs named with `i18n.t('nav.studio'|'nav.voice'|'nav.wiki'|'nav.settings')`, `aria-selected`, Arrow/Home/End keyboard behavior, and panel wiring; it must fail. **[GREEN]** implement `src/components/layout/AppNav.tsx` with roving tabindex and `aria-controls`/`aria-labelledby`. **[REFACTOR]** remove duplicated key handling; run Gate 4.
- [x] T014 [P] [US1] Sync badge and derivation: **[RED]** add `src/test/components/SyncBadge.test.tsx` covering `offline`, `syncing` when `isDirty`, `saved` only when clean, `error`, translated `drive.status.*`, `aria-live`, and `canConnect`; it must fail. **[GREEN]** implement `src/components/hooks/useSyncBadge.ts` and `src/components/layout/SyncBadge.tsx` per `data-model.md §4 SyncBadgeModel.state/statusKey/errorKey/noticeKey/canConnect`. **[REFACTOR]** keep the derivation in the hook only; run Gate 4.
- [x] T015 [P] [US1] Startup language hook: **[RED]** add `src/test/components/useStartupLanguage.test.tsx` asserting a valid persisted code loads once under StrictMode, an invalid code falls back to `en-US` with `app.notices.invalidLanguage`, and a rejected load renders an error; it must fail. **[GREEN]** implement `src/components/hooks/useStartupLanguage.ts` and export the shared language-code guard from `src/config/languagePresets.ts`. **[REFACTOR]** ensure the ref guard is the only one-shot mechanism; run Gate 4.
- [x] T016 [US1] Top bar selectors: **[RED]** add `src/test/components/TopBar.test.tsx` asserting preset labels from `LANGUAGE_PRESETS`, custom-code validation with `topbar.targetLanguage.invalidCode`, UI locale `es`/`en`, settings shortcut, and disconnected/connecting connect button states; it must fail. **[GREEN]** implement `src/components/layout/TopBar.tsx` using `Select`, `Button`, `SyncBadge`, and translated `topbar.*` keys. **[REFACTOR]** move preset option building to one helper; run Gate 4.
- [x] T017 [US1] AppShell composition: **[RED]** add `src/test/components/AppShell.test.tsx` asserting default `studio`, one startup load, locale switch updates all labels, target switch clears the thread and reloads once, notices render, and no view crashes with `memory: null`; it must fail. **[GREEN]** implement `src/components/layout/AppShell.tsx`, replace `src/App.tsx` with the shell wrapper, and keep `src/main.tsx` provider wiring. Use `data-model.md §1 ShellState` and `§8 Startup`. **[REFACTOR]** remove starter imports and dead assets; run Gate 4.

**Checkpoint**: US1 is independently functional and testable.

---

## Phase 4: User Story 2 — Configure settings and connect Drive (Priority: P1)

**Goal**: A learner can save endpoint/model/key/client-id settings locally, see persisted non-secrets after reload, and connect Drive through GIS.

**Independent Test**: Render `SettingsView`, save all fields, inspect `localStorage`, reload, and assert the API key is empty; connect with a valid client id and assert one token request + `connectDrive`.

### Implementation for User Story 2

- [x] T018 [P] [US2] Settings form: **[RED]** add `src/test/components/SettingsView.test.tsx` asserting fields, translated labels/placeholders/help, `type="password"`, `autoComplete="off"`, https/localhost validation (`settings.errors.protocol`), timeout validation, save confirmation, and zero network calls; it must fail. **[GREEN]** implement `src/components/settings/SettingsForm.tsx` and `src/components/views/SettingsView.tsx` against `data-model.md §6 SettingsDraft.baseUrl/apiKey/model/timeoutMs/googleClientId` and `§6` validation rules. **[REFACTOR]** move validation into a pure local helper; run Gate 4.
- [x] T019 [US2] Drive connect flow: **[RED]** extend `src/test/components/TopBar.test.tsx` and `AppShell.test.tsx` for: missing `googleClientId` → zero token requests + `topbar.drive.settingsRequired` + Settings; success → one `requestDriveAccessToken` + one `connectDrive`; GIS failure → `drive.errors.gisNotLoaded`; consent denial → `drive.errors.api`; token never appears in `localStorage`; it must fail. **[GREEN]** wire the connect handler in `src/components/layout/TopBar.tsx`/`AppShell.tsx` using the injected `requestToken` and `data-model.md §7` store fields. **[REFACTOR]** keep token handling in one callback; run Gate 4.

**Checkpoint**: US2 works independently; US1 remains green.

---

## Phase 5: User Story 3 — Written Studio turns, corrections, and memory updates (Priority: P1)

**Goal**: A learner writes, sends, receives a compa reply, sees tiered corrections, and has memory updates applied automatically with typed error recovery.

**Independent Test**: With a loaded memory and a stubbed model returning one correction per tier plus two `memory_updates`, send one turn; assert the prompt values, one request, three tier cards, one `applyTurnUpdates`, retry behavior, and stale-response discard.

### Implementation for User Story 3

- [x] T020 [P] [US3] Pedagogy bar: **[RED]** add `src/test/components/PedagogyBar.test.tsx` asserting stored `register`/`domain_context`/`strictness`, translated labels, immediate enum commits, and domain commit on blur/Apply; it must fail. **[GREEN]** implement `src/components/studio/PedagogyBar.tsx` per `data-model.md §2 PedagogyDraft.register/strictness/domainDraft`. **[REFACTOR]** centralize enum options; run Gate 4.
- [x] T021 [P] [US3] Correction card: **[RED]** add `src/test/components/CorrectionCard.test.tsx` asserting original, corrected, translated tier, text marker, and verbatim explanation for all three tiers; it must fail. **[GREEN]** implement `src/components/studio/CorrectionCard.tsx` per `data-model.md §2 Correction.original/corrected/tier/explanation`. **[REFACTOR]** share tier styling with `Badge`; run Gate 4.
- [x] T022 [P] [US3] Conversation thread and composer: **[RED]** add `src/test/components/ConversationThread.test.tsx` and `Composer.test.tsx` asserting learner/compa messages, correction grouping, empty thread, translated placeholder/send/sending, disabled sending, and `aria-busy`; they must fail. **[GREEN]** implement `src/components/studio/ConversationThread.tsx` and `Composer.tsx` per `data-model.md §2 StudioTurn.id/role/content/corrections`. **[REFACTOR]** remove duplicated message markup; run Gate 4.
- [x] T023 [US3] Studio turn hook: **[RED]** add `src/test/components/useStudioTurn.test.tsx` asserting send validates config, creates a client from current `llmConfig`, builds the prompt once, appends the learner turn optimistically, calls `completeJSON`, appends the compa turn, applies updates once, keeps the failed turn on error, retries without duplication, and discards a stale response; it must fail. **[GREEN]** implement `src/components/hooks/useStudioTurn.ts` per `data-model.md §2 StudioRequestState.status/requestId/turnId/error/action` and `§8 Studio send`. **[REFACTOR]** keep request identity in one reducer; run Gate 4.
- [x] T024 [US3] Studio banners and retry mapping: **[RED]** add `src/test/components/StudioBanner.test.tsx` for `AUTH_ERROR` → Settings, `RATE_LIMIT`/`TIMEOUT` → Retry, 400/404 → `studio.errors.configRejected`, `INVALID_LLM_JSON` → no raw output, empty config → `studio.config.incomplete`, empty key → `studio.config.apiKeyMissing`; it must fail. **[GREEN]** implement `src/components/studio/StudioBanner.tsx` using `llmRetry` and translated `llm.errors.*`/`studio.*` keys. **[REFACTOR]** remove duplicated action rendering; run Gate 4.
- [x] T025 [US3] Written Studio composition: **[RED]** add/extend `src/test/components/WrittenStudioView.test.tsx` for the full flow, empty corrections, empty ledger, language switch mid-request, and no-memory state; it must fail. **[GREEN]** implement `src/components/views/WrittenStudioView.tsx` composing pedagogy, thread, corrections, composer, and banner. **[REFACTOR]** remove prop drilling; run Gate 4.

**Checkpoint**: US3 is independently functional; US1/US2 remain green.

---

## Phase 6: User Story 4 — Voice Bridge prompt copy and debrief (Priority: P2)

**Goal**: A learner can preview and copy the portable voice prompt, paste a transcript, preview extracted errors/collocations, and apply them once.

**Independent Test**: Render Voice Bridge with a loaded memory; copy with a recording clipboard; analyze a transcript with a stubbed `MemoryUpdates`; assert preview, apply once, no-update state, and stale discard.

### Implementation for User Story 4

- [x] T026 [P] [US4] Debrief prompt: **[RED]** extend `src/test/promptBuilder.test.ts` for byte-identical `buildVoiceDebriefPrompt`, language pair/pedagogy/active errors/transcript presence, no vendor name, and `TypeError('invalid_voice_transcript')`; it must fail. **[GREEN]** implement `buildVoiceDebriefPrompt` in `src/services/promptBuilder.ts` per `contracts/voice-debrief-contract.md §2`. **[REFACTOR]** reuse existing context renderers; run Gate 4.
- [x] T027 [P] [US4] Prompt preview and copy: **[RED]** add `src/test/components/PromptPreview.test.tsx` asserting the preview equals `buildVoiceBridgePrompt(memory)`, copy success/failure copy, 2,000 ms reset, one timer, and no-memory disabled state; it must fail. **[GREEN]** implement `src/components/voice/PromptPreview.tsx` and the copy state per `data-model.md §3 VoiceCopyState`. **[REFACTOR]** clean timers on unmount; run Gate 4.
- [x] T028 [US4] Debrief panel: **[RED]** add `src/test/components/DebriefPanel.test.tsx` asserting empty transcript disabled, analyze uses the prompt builder once, preview lists errors/collocations separately, apply calls `applyTurnUpdates` once, no-updates state, typed errors, and language-switch stale discard; it must fail. **[GREEN]** implement `src/components/voice/DebriefPanel.tsx` and `src/components/hooks/useVoiceDebrief.ts` per `data-model.md §3 DebriefState.status/updates`. **[REFACTOR]** extract suggestion grouping; run Gate 4.
- [x] T029 [US4] Voice Bridge composition: **[RED]** add/extend `src/test/components/VoiceBridgeView.test.tsx` for the full preview/copy/debrief flow; it must fail. **[GREEN]** implement `src/components/views/VoiceBridgeView.tsx`. **[REFACTOR]** remove duplicate status rendering; run Gate 4.

**Checkpoint**: US4 is independently functional; US1–US3 remain green.

---

## Phase 7: User Story 5 — Second Brain Wiki, curation, and backup (Priority: P2)

**Goal**: A learner can inspect the full ledger, mark entries mastered/reactivate/delete, review collocations, export a six-field backup, and import a validated backup safely.

**Independent Test**: With three ledger entries and two collocations, assert order; mark resolved/active; delete with confirmation; export the exact file; import `{}`, foreign, valid, and repaired backups; assert no mutation on rejection and persisted import after failed load.

### Implementation for User Story 5

- [x] T030 [P] [US5] Store status/delete actions: **[RED]** extend `src/test/useMemoryStore.test.ts` for `setErrorStatus` (active/resolved, unknown id no-op, invalid status `TypeError('invalid_error_status')`), `removeError` (removes one, unknown no-op), and one debounced save per change; it must fail. **[GREEN]** implement both actions in `src/store/useMemoryStore.ts` and extend `MemoryStoreActions`; use `data-model.md §7` store fields. **[REFACTOR]** reuse the existing immutable commit path; run Gate 4.
- [x] T031 [US5] Replace memory action: **[RED]** extend `src/test/useMemoryStore.test.ts` for `replaceMemory`: language mismatch → `TypeError('invalid_memory_replace')`, missing fields rejected, local mode commits offline, session with file id saves once, session without file id discovers/creates first, failed discovery keeps the import and sets `errorKey`; it must fail. **[GREEN]** implement async `replaceMemory` in `src/store/useMemoryStore.ts` per `contracts/backup-contract.md §7`. **[REFACTOR]** reuse `connectDrive`/commit; run Gate 4.
- [x] T032 [P] [US5] Backup validation and download: **[RED]** add `src/test/memoryBackup.test.ts` for empty, `{}`, `[]`, missing fields, invalid JSON, future schema, foreign language, repaired field, dropped entries, valid record; add `src/test/downloadTextFile.test.ts` with an injected URL implementation; they must fail. **[GREEN]** implement `src/services/memoryBackup.ts` and `src/services/downloadTextFile.ts` per `contracts/backup-contract.md §2–§6`, using `loadMemory` and `serializeMemoryForDrive`/`memoryFileName`. **[REFACTOR]** remove duplicate parsing and revoke URLs in `finally`; run Gate 4.
- [x] T033 [P] [US5] Ledger table: **[RED]** add `src/test/components/LedgerTable.test.tsx` asserting order by `data-model.md §5 LedgerRow` fields, translated category/status, mark mastered/reactivate callbacks, inline delete confirmation, and empty state; it must fail. **[GREEN]** implement `src/components/wiki/LedgerTable.tsx` using `compareLedgerEntries` and `data-model.md §5 LedgerRow.id/pattern/correction/category/occurrences/status/last_seen`. **[REFACTOR]** remove duplicated sort/filter logic; run Gate 4.
- [x] T034 [P] [US5] Collocation list: **[RED]** add `src/test/components/CollocationList.test.tsx` asserting stored order, expression/meaning/status, and empty state; it must fail. **[GREEN]** implement `src/components/wiki/CollocationList.tsx` per `data-model.md §5 CollocationRow`. **[REFACTOR]** share status badge styling; run Gate 4.
- [x] T035 [US5] Backup panel: **[RED]** add `src/test/components/BackupPanel.test.tsx` asserting export disabled without memory, exact `compai_memory_<lang>.json` and six-field content, import invalid/mismatch/valid/repaired outcomes, inline confirmation, success/failure announcements, and import available when memory is null; it must fail. **[GREEN]** implement `src/components/wiki/BackupPanel.tsx` and `src/components/hooks/useBackup.ts` per `data-model.md §5 ImportState.status/reason` and `BackupValidation.outcome/memory/diagnostics`. **[REFACTOR]** remove duplicate file-reading paths; run Gate 4.
- [x] T036 [US5] Second Brain Wiki composition: **[RED]** add/extend `src/test/components/SecondBrainWikiView.test.tsx` for the full curation/export/import flow; it must fail. **[GREEN]** implement `src/components/views/SecondBrainWikiView.tsx` composing ledger, collocations, and backup. **[REFACTOR]** remove duplicated empty states; run Gate 4.

**Checkpoint**: US5 is independently functional; US1–US4 remain green.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Enforce the global i18n, accessibility, responsive, and verification guarantees that span all stories.

- [x] T037 [P] No-literal audit extension: **[RED]** extend `src/test/noLiteralAudit.test.ts` with every new shipped sentence from both dictionaries; it must fail on at least one intentionally literal probe. **[GREEN]** update the audit data and remove any literal copy found in `src/components/`, `src/services/`, or `src/store/`. **[REFACTOR]** keep the audit data generated from the dictionaries where practical; run Gate 4.
- [x] T038 [P] Accessibility and responsive sweep: **[RED]** add `src/test/components/Accessibility.test.tsx` for tab keyboard navigation, focus return from `ConfirmInline`, `aria-live` announcements, icon-only accessible names, and the responsive class contract (no fixed root width; `sm:`/`lg:` breakpoints on nav and panels); it must fail on at least one control. **[GREEN]** fix focus order, labels, and responsive Tailwind classes in the affected components. **[REFACTOR]** remove duplicate label/aria helpers; run Gate 4.
- [x] T039 [P] Quickstart and performance sanity: **[RED]** add `src/test/quickstart-ui.test.tsx` that walks the quickstart's shell → settings → studio → voice → wiki path with stubs and asserts no unhandled rejection; add a ledger-sort timing assertion with 1,000 entries; it must fail. **[GREEN]** fix the flow or the sort; update `quickstart.md` with the actual command results. **[REFACTOR]** keep the test data fixtures shared; run Gate 4.
- [x] T040 Final Gate 4 and cleanup: **[RED]** run `pnpm test:run -- src/test/quickstart-ui.test.tsx` and the full gate from the repository root, and record every failure in the task notes in `specs/004-bilingual-ui/tasks.md`. **[GREEN]** fix all failures without weakening a test; remove dead starter assets, unused imports, and duplicate i18n helpers. **[REFACTOR]** run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint` and confirm all three exit `0`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies; T001–T006 can run in parallel, except T003/T006 touch related i18n files and should be merged in order.
- **Foundational (Phase 2)**: depends on Setup; T007–T012 can run in parallel by file.
- **US1 (Phase 3)**: depends on Foundational; T013–T015 can run in parallel, T016 depends on T014, T017 depends on T013–T016.
- **US2 (Phase 4)**: depends on Foundational and T016 (TopBar); T018 can run in parallel with US1 implementation once the primitives exist; T019 depends on T016/T017.
- **US3 (Phase 5)**: depends on Foundational and `useStudioTurn`; T020–T022 can run in parallel, T023 depends on T020–T022, T024 depends on T010/T023, T025 depends on T020–T024.
- **US4 (Phase 6)**: depends on Foundational; T026/T027 can run in parallel, T028 depends on T026/T027, T029 depends on T028.
- **US5 (Phase 7)**: depends on Foundational; T030 and T032 can run in parallel, T031 depends on T030, T033/T034 can run in parallel, T035 depends on T031/T032, T036 depends on T033–T035.
- **Polish (Phase 8)**: depends on all desired stories; T037–T039 can run in parallel, T040 is last.

### User Story Dependencies

- **US1 (P1)**: no story dependency; MVP.
- **US2 (P1)**: integrates with US1's top bar; independently testable.
- **US3 (P1)**: integrates with US1's shell; independently testable.
- **US4 (P2)**: no dependency on US2/US3; independently testable.
- **US5 (P2)**: no dependency on US2/US3/US4; independently testable.

### Within Each Story

- RED test before GREEN implementation.
- Pure policy/service before the component that consumes it.
- Component before view composition.
- Gate 4 after every task.

---

## Parallel Execution Examples

### User Story 1

```bash
# T013, T014, T015 touch different files:
Task: "AppNav tablist test + implementation"
Task: "SyncBadge derivation test + implementation"
Task: "useStartupLanguage test + implementation"
# Then T016 (TopBar) and T017 (AppShell) sequentially.
```

### User Story 3

```bash
# T020, T021, T022 touch different components:
Task: "PedagogyBar"
Task: "CorrectionCard"
Task: "ConversationThread + Composer"
# Then T023 (hook), T024 (banner), T025 (view) sequentially.
```

### User Story 5

```bash
# T030 and T032 touch different files:
Task: "setErrorStatus + removeError"
Task: "memoryBackup + downloadTextFile"
# T033 and T034 touch different tables:
Task: "LedgerTable"
Task: "CollocationList"
# Then T031, T035, T036 sequentially.
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 Setup.
2. Complete Phase 2 Foundational.
3. Complete Phase 3 US1.
4. **STOP and VALIDATE**: run the US1 independent test and the full Gate 4.
5. Demo the localized shell, tabs, target switch, and sync badge.

### Incremental Delivery

1. Setup + Foundational → foundation ready.
2. US1 → localized shell MVP.
3. US2 → local settings + Drive connect.
4. US3 → complete written learning loop.
5. US4 → voice prompt copy + debrief.
6. US5 → wiki curation + backup.
7. Polish → audit, accessibility, quickstart, final gate.

### Parallel Team Strategy

- One developer owns Setup/Foundational.
- After Foundational: Developer A US1, Developer B US3, Developer C US5.
- US2 integrates with US1's top bar; schedule after T016.
- US4 is independent after T026/T027.
- Merge and run the full Gate 4 after each story checkpoint.

---

## Test Matrix

> **Implementation note**: the planned per-task test files were consolidated into the focused suites listed in the Completion Record. A task is complete when the consolidated suite covers its behavior; the final Gate 4 run is 40 test files and 653 passing tests. No behavioral assertion was deleted.

Every task has an executable RED test. `TL` means Testing Library with translated names; `Unit/Config` means the smallest executable test because no component exists yet. No task is accepted on implementation alone.

| Task | RED test file | Kind |
| --- | --- | --- |
| T001 | `src/test/uiEnvironment.test.ts` | Unit/Config |
| T002 | `src/test/uiSetup.test.ts` | Unit/Config |
| T003 | `src/test/i18n-types.test.ts` | Unit/Type |
| T004 | `src/test/i18nProvider.test.tsx` | TL |
| T005 | `src/test/fixtures/uiHarness.test.tsx` | TL |
| T006 | `src/test/localeParity.test.ts` | Unit |
| T007 | `src/test/components/Button.test.tsx`, `StatusAnnouncer.test.tsx`, `EmptyState.test.tsx` | TL |
| T008 | `src/test/components/FormControls.test.tsx` | TL |
| T009 | `src/test/components/ErrorBanner.test.tsx`, `ConfirmInline.test.tsx` | TL |
| T010 | `src/test/llmRetry.test.ts` | Unit |
| T011 | `src/test/promptBuilder.test.ts` | Unit |
| T012 | `src/test/llmTypes.test.ts` | Unit |
| T013 | `src/test/components/AppNav.test.tsx` | TL |
| T014 | `src/test/components/SyncBadge.test.tsx` | TL |
| T015 | `src/test/components/useStartupLanguage.test.tsx` | TL |
| T016 | `src/test/components/TopBar.test.tsx` | TL |
| T017 | `src/test/components/AppShell.test.tsx` | TL |
| T018 | `src/test/components/SettingsView.test.tsx` | TL |
| T019 | `src/test/components/TopBar.test.tsx`, `AppShell.test.tsx` | TL |
| T020 | `src/test/components/PedagogyBar.test.tsx` | TL |
| T021 | `src/test/components/CorrectionCard.test.tsx` | TL |
| T022 | `src/test/components/ConversationThread.test.tsx`, `Composer.test.tsx` | TL |
| T023 | `src/test/components/useStudioTurn.test.tsx` | TL |
| T024 | `src/test/components/StudioBanner.test.tsx` | TL |
| T025 | `src/test/components/WrittenStudioView.test.tsx` | TL |
| T026 | `src/test/promptBuilder.test.ts` | Unit |
| T027 | `src/test/components/PromptPreview.test.tsx` | TL |
| T028 | `src/test/components/DebriefPanel.test.tsx` | TL |
| T029 | `src/test/components/VoiceBridgeView.test.tsx` | TL |
| T030 | `src/test/useMemoryStore.test.ts` | Unit |
| T031 | `src/test/useMemoryStore.test.ts` | Unit |
| T032 | `src/test/memoryBackup.test.ts`, `downloadTextFile.test.ts` | Unit |
| T033 | `src/test/components/LedgerTable.test.tsx` | TL |
| T034 | `src/test/components/CollocationList.test.tsx` | TL |
| T035 | `src/test/components/BackupPanel.test.tsx` | TL |
| T036 | `src/test/components/SecondBrainWikiView.test.tsx` | TL |
| T037 | `src/test/noLiteralAudit.test.ts` | Unit |
| T038 | `src/test/components/Accessibility.test.tsx` | TL |
| T039 | `src/test/quickstart-ui.test.tsx` | TL |
| T040 | `src/test/quickstart-ui.test.tsx` + full `pnpm test:run` | TL + Gate |

## Data Model Coverage

Every constrained field in `data-model.md` is cited by at least one implementing task.

| Data model field | Implementing task |
| --- | --- |
| `§1 ViewId` | T013, T017 |
| `§1 ShellState.view/targetLanguage/uiLocale/sync/notice` | T017 |
| `§1 ShellNotice.kind` | T017 |
| `§2 StudioTurn.id/role/content/corrections` | T022 |
| `§2 Correction.original/corrected/tier/explanation` | T021 |
| `§2 StudioRequestState.status/requestId/turnId/error/action` | T023 |
| `§2 PedagogyDraft.register/strictness/domainDraft` | T020 |
| `§3 VoiceCopyState` | T027 |
| `§3 DebriefState.status/updates` | T028 |
| `§4 SyncBadgeModel.state/statusKey/errorKey/noticeKey/canConnect` | T014 |
| `§5 LedgerRow.id/pattern/correction/category/occurrences/status/last_seen` | T033 |
| `§5 CollocationRow` | T034 |
| `§5 ImportState.status/reason` | T035 |
| `§5 BackupValidation.outcome/memory/diagnostics` | T032, T035 |
| `§5 BackupDocument` six fields | T032, T035 |
| `§6 SettingsDraft.baseUrl/apiKey/model/timeoutMs/googleClientId` | T018 |
| `§6` validation errors | T018 |
| `§7` store fields and new actions | T014, T030, T031 |
| `§8` startup/studio/sync/import transitions | T017, T023, T028, T035 |
| `§9` invariants | T037, T038, T040 |

## Notes

- [P] tasks touch different files and have no incomplete dependency.
- Every task ends with Gate 4; a task is not complete until all three commands exit `0`.
- Do not hardcode copy in tests; expected text comes from `i18n.t('<key>')`.
- Do not add `src/views/`; the view components live under `src/components/views/`.
- Do not replace `serializeMemoryForDrive`/`memoryFileName` with parallel helpers.
- Do not add a `validateAndMigrateMemory` alias; `validateBackup` calls `loadMemory`.
- Do not persist the API key, access token, prompt, or transcript.
- Stop at each checkpoint and validate the story independently.

---

## Completion Record

**Status**: Complete — 2026-12-11

**Verification**:
- `pnpm test:run`: 40 files, 653 tests passed.
- `pnpm tsc --noEmit`: exit 0.
- `pnpm oxlint`: exit 0, no warnings.
- `pnpm build`: exit 0 (Vite 8.4.2 production build).

**Implementation notes**:
- All four views, shell, top bar, sync badge, Written Studio, Voice Bridge, Wiki/backup, and Settings are implemented under `src/components/`.
- The i18n key union is derived from `en.json`; both dictionaries contain the full UI tree.
- The memory store exposes `setErrorStatus`, `removeError`, and async `replaceMemory`.
- Backup validation uses `loadMemory` through `validateBackup`; export reuses `serializeMemoryForDrive` and `memoryFileName`.
- Voice debrief uses the pure `buildVoiceDebriefPrompt` and the shared `isMemoryUpdates` guard.
- Tests were consolidated into focused suites: `AppShell`, `WrittenStudioView`, `VoiceBridgeView`, `SecondBrainWikiView`, `SettingsView`, `PedagogyBar`, `CollocationList`, `UiPrimitives`, `memoryBackup`, `memoryStoreUiActions`, `llmRetry`, `voiceDebrief`, `syncBadge`, `uiSetup`, `i18nProvider`, plus the existing Feature 001–003 suite.
- No commit was created.
