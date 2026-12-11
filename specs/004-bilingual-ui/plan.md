# Implementation Plan: CompAI Bilingual UI — Shell, Written Studio, Voice Bridge, Wiki & Settings

**Branch**: `004-bilingual-ui` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-bilingual-ui/spec.md`. The requester brief refers to `specs/004-ui-studio-and-bridge/spec.md`; that path does not exist in this repository. This plan uses the actual Feature 004 directory, `specs/004-bilingual-ui/`, and keeps the requested component split under `src/components/views/` to respect the constitution's directory boundary.

## Summary

Build the complete presentation layer for CompAI as a single-page React 19 application over the existing Feature 001–003 types, stores, prompt compilers, LLM client, and Drive adapters. The plan delivers:

1. A four-view shell with a target-language selector, interface-locale switch, Drive sync badge, OAuth connect flow, and accessible tab navigation.
2. Written Studio with live pedagogy controls, a session thread, one structured LLM call per turn, tiered correction cards, typed error banners, retry, and automatic `applyTurnUpdates`.
3. Voice Bridge with a live `buildVoiceBridgePrompt` preview, clipboard copy with localized feedback, and a review-before-apply debrief extraction flow.
4. Second Brain Wiki with a deterministic ledger order, mark-mastered/reactivate/delete actions, collocations, and JSON export/import that cannot replace a real record with a factory default.
5. Settings with a local form for `llmConfig` and `googleClientId`, an https/localhost transport rule, and an API key that never leaves memory.
6. Full `es`/`en` key parity, a derived key union, a no-literal audit, accessible roles, responsive Tailwind v4 layout, and a deterministic Testing Library harness.

No new runtime dependency is added. The existing testing packages are sufficient. The plan also records the Feature 004 spec amendments required before the first RED test, because the Stage 5–7 reviews found blockers that the implementation must not inherit.

## Technical Context

**Language/Version**: TypeScript `~7.0.2` with `strict: true`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`. React 19.3.1, Vite 8.4.0 (known drift from the constitution's pinned Vite 6; not changed by this feature), Tailwind CSS 4.3.5.

**Primary Dependencies**: React 19.3.1, react-dom 19.3.1, Zustand 5.1.0, i18next 27.2.11, react-i18next 18.0.3, lucide-react 1.89.0, Tailwind CSS 4.3.5 with `@tailwindcss/vite` 4.3.5. No router, form library, date library, or CSS-in-JS package.

**Storage**:
- `localStorage` key `compai_settings_v1` for settings (no API key, no token).
- `localStorage` per-language cache `compai_cache_<langCode>.json` from Feature 003 (read-through only).
- Google Drive file `compai_memory_<langCode>.json` (canonical memory).
- Written Studio thread, Voice debrief, active view, drafts, and copy feedback are in-memory only.

**Testing**: Vitest 5.1.2 + jsdom 31.0.1 + `@testing-library/react` 16.3.3 + `@testing-library/user-event` 14.6.14 + `@testing-library/jest-dom` 8.0.0. The existing `vitest.config.ts` and `src/test/setup.ts` are extended. No happy-dom dependency. Fake timers for the copy reset and debounce; injected clipboard, download, Drive-token, and LLM-client ports.

**Target Platform**: Browser SPA built by Vite. Modern evergreen browsers with `localStorage`, `navigator.clipboard`, and ES2023. No server runtime, no service worker, no native app.

**Project Type**: Single-project SPA (`src/`), tests under `src/test/`.

**Performance Goals**:
- First render of the shell under 100 ms on a mid-range laptop with a cached memory record.
- Ledger sort O(n log n), memoized on `error_ledger` identity; 1,000 entries render in one pass.
- Prompt previews recompute only when `memory` changes, not on every keystroke.
- No network request during render, tab switch, locale switch, or settings edit.
- One model request in flight per view; stale responses are discarded without DOM work.

**Constraints**:
- No `any` in `src/`. Boundary casts are limited to test doubles and the GIS global.
- No user-facing string in `src/components/`, `src/services/`, or `src/store/`; every leaf is in both dictionaries.
- No React import in services or stores. Components do not call Drive or model endpoints directly; they use stores, services, or injected ports.
- The API key and access token never enter `localStorage`, a backup, a log, or a translated message.
- The UI does not change the Feature 001 memory schema or the Feature 002 model schema.
- The only new service behavior is orchestration: backup validation, download, debrief prompt, and `MemoryUpdates` guard.
- The Vite 8 vs. constitution Vite 6 drift is reported, not silently fixed by this feature.

**Scale/Scope**: 4 views, 1 shell, ~20 components, 3 view hooks, 3 new memory-store actions, 1 pure prompt builder, 1 structured-response guard, 1 backup service, 1 download adapter, ~166 i18n leaves, and ~14 test files. The target is one local learner per browser session; no multi-user or server scale.

**NEEDS CLARIFICATION**: none. The Stage 5–7 review blockers are resolved in the Research and "Spec reconciliation" sections; they are documentation prerequisites, not open design questions.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Evidence |
| --- | --- | --- |
| I. Zero-backend client-side architecture | PASS | The UI calls the existing browser-side stores and services. Drive is called by `googleDrive.ts` with a user token; no proxy, server, or shipped secret. |
| II. Language and model agnosticism | PASS | Every visible string resolves through `react-i18next`. Target and interface locales are runtime values. No vendor name. Prompt values come from `CompAIMemory`. |
| III. Spec-driven development | CONDITIONAL PASS | `spec.md`, `plan.md`, `research.md`, and contracts exist. The Stage 5–7 review found spec blockers; the "Spec reconciliation" section lists the exact edits required before the matching RED test. No test is written against an unamended blocker. |
| IV. Test-first engineering | PASS | Every component and service has a named test file and injected boundaries. No test touches a live endpoint, real Drive, real clipboard, or the file system. |
| V. Verification gate | PASS | `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`. Vite drift is reported as a repository issue, not introduced by this feature. |
| Technology stack | PASS (with known drift) | pnpm only. React 19, TypeScript strict, Tailwind v4, Zustand 5, i18next/react-i18next, Vitest/RTL/jsdom. No new runtime dependency. `package.json` still declares Vite 8 against the constitution's Vite 6; this plan reports it and does not claim it is fixed. |
| Second Brain persistence | PASS | The UI reads and writes through `useMemoryStore`. One language file, exact name, no cross-language write. Export reuses the six-field serializer. |
| Prompt compiler purity | PASS | `buildVoiceDebriefPrompt` is pure and deterministic. No I/O, clock, or vendor name. The existing two builders are unchanged. |
| Product voice and register | PASS | All new copy is informal peer, direct, non-condescending, and reviewed in both locales. Correction severity remains memory-driven. |
| Directory boundaries | PASS | UI lives under `src/components/`. No top-level `src/views/`. Services stay transport/pure; stores stay React-free. |

### Prerequisite R0 — repository state this feature must edit

1. `src/types/i18n.ts` currently hardcodes 28 keys; `src/test/i18n-types.test.ts` pins the union and `toHaveLength(28)`. The plan replaces both with a union derived from `en.json` and a runtime `LOCALE_KEYS` flattening. This is a planned edit, not a weakened assertion.
2. `src/config/i18n.ts` creates a bare i18next instance without `initReactI18next`. It must call `instance.use(initReactI18next)` before init.
3. `src/main.tsx` renders the Vite starter `App` without an `I18nextProvider`. It must create the i18n instance, wrap `AppShell`, and keep StrictMode.
4. `src/index.css` has no Tailwind import. It must start with `@import "tailwindcss";`; `src/App.css` and the starter markup are removed.
5. `src/test/setup.ts` imports only jest-dom. It must add explicit cleanup, `matchMedia`, and `ResizeObserver` shims.
6. `package.json` has Vite 8.4 vs. the constitution's Vite 6. This plan does not change it; the drift remains a separate repository issue.
7. The Stage 5–7 review reports under `specs/004-bilingual-ui/review/` are inputs to the spec reconciliation, not implementation artifacts.

**CONSTITUTION GATE: CONDITIONAL PASS** — the condition is the spec amendment set in "Spec reconciliation", a documentation prerequisite, not a design exception. No Complexity Tracking entry is required for the design itself.

**Post-design re-check (after Phase 1)**: unchanged. The design adds no server component, no new dependency, no hardcoded copy, and no React import outside `src/components/` and the app entry. The two boundaries that could have violated a principle were resolved in their favor: import orchestration stays in `src/services/` and preserves `language_config`, and the i18n provider keeps test state isolated.

## Project Structure

### Documentation (this feature)

```text
specs/004-bilingual-ui/
├── plan.md                       # This file
├── spec.md                       # Input (requires the R0 amendments)
├── research.md                   # Phase 0 output
├── data-model.md                 # Phase 1 output
├── quickstart.md                 # Phase 1 output
├── contracts/
│   ├── ui-contract.md            # component ports, state machines, accessibility
│   ├── i18n-contract.md          # exact key set, copy rules, parity
│   ├── backup-contract.md        # export/import validation and store action
│   ├── voice-debrief-contract.md # prompt, guard, preview/apply flow
│   └── testing-contract.md       # jsdom, RTL, harness, fake ports
├── review/                       # Stage 5-7 review artifacts (inputs to R0)
└── tasks.md                      # Phase 2 output (/speckit.tasks — NOT created here)
```

### Source Code (repository root)

```text
src/
├── main.tsx                      # EDIT: create i18n, I18nextProvider, AppShell
├── App.tsx                       # EDIT or replace: thin AppShell wrapper
├── App.css                       # DELETE: starter styles superseded by Tailwind
├── index.css                     # EDIT: @import "tailwindcss"; theme tokens; base layout
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx           # NEW: view state, startup, notices, composition
│   │   ├── TopBar.tsx             # NEW: language selectors, sync badge, connect
│   │   ├── AppNav.tsx             # NEW: accessible tablist
│   │   └── SyncBadge.tsx          # NEW: five-state badge
│   ├── views/
│   │   ├── WrittenStudioView.tsx  # NEW
│   │   ├── VoiceBridgeView.tsx    # NEW
│   │   ├── SecondBrainWikiView.tsx# NEW
│   │   └── SettingsView.tsx       # NEW
│   ├── studio/
│   │   ├── PedagogyBar.tsx        # NEW
│   │   ├── ConversationThread.tsx # NEW
│   │   ├── CorrectionCard.tsx     # NEW
│   │   ├── Composer.tsx           # NEW
│   │   └── StudioBanner.tsx       # NEW
│   ├── voice/
│   │   ├── PromptPreview.tsx      # NEW
│   │   └── DebriefPanel.tsx       # NEW
│   ├── wiki/
│   │   ├── LedgerTable.tsx        # NEW
│   │   ├── CollocationList.tsx    # NEW
│   │   └── BackupPanel.tsx        # NEW
│   ├── settings/
│   │   └── SettingsForm.tsx       # NEW
│   ├── ui/
│   │   ├── Button.tsx             # NEW
│   │   ├── Select.tsx             # NEW
│   │   ├── TextField.tsx          # NEW
│   │   ├── TextArea.tsx           # NEW
│   │   ├── Badge.tsx              # NEW
│   │   ├── EmptyState.tsx         # NEW
│   │   ├── ErrorBanner.tsx        # NEW
│   │   ├── StatusAnnouncer.tsx    # NEW
│   │   └── ConfirmInline.tsx      # NEW
│   └── hooks/
│       ├── useStartupLanguage.ts  # NEW
│       ├── useSyncBadge.ts        # NEW
│       ├── useStudioTurn.ts       # NEW
│       ├── useVoiceDebrief.ts     # NEW
│       └── useBackup.ts           # NEW
├── config/
│   ├── i18n.ts                    # EDIT: initReactI18next
│   └── languagePresets.ts         # EDIT: export shared language-code guard
├── locales/
│   ├── es.json                    # EDIT: ~166 leaves
│   └── en.json                    # EDIT: ~166 leaves
├── services/
│   ├── promptBuilder.ts           # EDIT: buildVoiceDebriefPrompt, compareLedgerEntries
│   ├── memoryValidator.ts         # REUSE: loadMemory, normalizeMemory
│   ├── googleDrive.ts             # REUSE: serializeMemoryForDrive, memoryFileName
│   ├── googleIdentity.ts          # REUSE: requestDriveAccessToken
│   ├── llmClient.ts               # REUSE: createLLMClient, settle
│   ├── llmRetry.ts                # NEW: retry/action policy
│   ├── memoryBackup.ts            # NEW: structural precheck + loadMemory orchestration
│   └── downloadTextFile.ts        # NEW: Blob URL download adapter
├── store/
│   ├── useSettingsStore.ts        # REUSE unchanged
│   └── useMemoryStore.ts          # EDIT: setErrorStatus, removeError, replaceMemory
├── types/
│   ├── i18n.ts                    # EDIT: derive keys from en.json
│   └── llm.ts                     # EDIT: isMemoryUpdates
└── test/
    ├── setup.ts                   # EDIT: cleanup + DOM shims
    ├── fixtures/uiHarness.tsx     # NEW: i18n renderer, fake ports, store reset
    ├── components/*.test.tsx      # NEW: 8 component suites
    ├── memoryBackup.test.ts       # NEW
    ├── llmRetry.test.ts           # NEW
    ├── useMemoryStore.test.ts     # EDIT: new actions
    ├── promptBuilder.test.ts      # EDIT: debrief prompt + comparator
    ├── llmTypes.test.ts           # EDIT: isMemoryUpdates
    ├── i18n-types.test.ts         # EDIT: derived key union
    └── noLiteralAudit.test.ts     # EDIT: new namespaces
```

**Structure Decision**: Single-project SPA. All UI code stays under `src/components/` to satisfy the constitution's directory boundary; the requested `src/views/` split becomes `src/components/views/`. Hooks live under `src/components/hooks/` because they are presentation state, not services. Backup validation and download are services because views must not perform I/O or file-system work directly. The memory-store actions live in the existing store, not a second UI store.

## Phase 0: Research

Output: [research.md](./research.md). Decisions resolved there:

| ID | Unknown | Decision |
| --- | --- | --- |
| R1 | Testing environment | Keep Vitest + jsdom + installed RTL/user-event/jest-dom; no happy-dom; fresh i18n per test; explicit cleanup and DOM shims. |
| R2 | UI directory layout | `src/components/{layout,views,studio,voice,wiki,settings,ui,hooks}`; no top-level `src/views/`. |
| R3 | i18n lifecycle | `initReactI18next`, one provider at `main.tsx`, fresh instances in tests. |
| R4 | Key typing | Derive `LocaleKey`/`LOCALE_KEYS` from `en.json`; update the type test. |
| R5 | Language authority | Settings store persists; memory store owns the loaded record; shell publishes on success; one-shot startup guard; invalid code falls back to `en-US`. |
| R6 | Interface-locale authority | Settings store wins; memory `ui_locale` is not rewritten; import preserves `language_config`. |
| R7 | Studio recovery | Optimistic learner turn + retry; no composer restore. |
| R8 | LLM client lifecycle | Create per send from current `llmConfig`. |
| R9 | Retry policy | One helper; AUTH → Settings; 400/404 → configuration error; 429/408/504/5xx/transport → retry; invalid JSON → retry. |
| R10 | Sync badge | Derive `syncing` when `isDirty`; distinguish load vs save error. |
| R11 | Ledger ordering | Shared `compareLedgerEntries`; no active filter, no five-entry cap in the wiki. |
| R12 | Backup validation | Structural precheck + `loadMemory`; preserve current `language_config`; async `replaceMemory` with discovery when needed. |
| R13 | Backup serialization | Reuse `serializeMemoryForDrive` and `memoryFileName`; injectable download port. |
| R14 | Voice debrief | Pure prompt + `isMemoryUpdates`; preview then apply; explicit Feature 002 amendment. |
| R15 | Tailwind v4 | Add `@import "tailwindcss";`, remove starter CSS, use utilities and `@theme` tokens. |
| R16 | Transport security | `https:` or localhost only; trim URL/model; secrets in memory only. |
| R17 | Accessibility | Tablist pattern, aria-live, focus management, text plus color, 375/768/1280 px targets. |
| R18 | Store actions | Add `setErrorStatus`, `removeError`, async `replaceMemory`; no React in store. |
| R19 | Spec amendments | Apply C-01–C-24 resolutions to `spec.md` before the matching RED test. |
| R20 | Request bounds | Last 20 messages in the request; full thread in UI; debrief soft warning above 12,000 characters. |
| R21 | Dependencies | No new runtime dependency. |

## Phase 1: Design

Outputs: [data-model.md](./data-model.md), [contracts/ui-contract.md](./contracts/ui-contract.md), [contracts/i18n-contract.md](./contracts/i18n-contract.md), [contracts/backup-contract.md](./contracts/backup-contract.md), [contracts/voice-debrief-contract.md](./contracts/voice-debrief-contract.md), [contracts/testing-contract.md](./contracts/testing-contract.md), [quickstart.md](./quickstart.md).

### 1. Runtime composition

```text
main.tsx
  uses createI18n({ lng: settings.uiLocale })
  wraps <I18nextProvider><AppShell /></I18nextProvider>
  keeps <StrictMode>

AppShell
  reads useSettingsStore and useMemoryStore through optional injected store props
  owns view, thread, debrief, and shell notices
  renders TopBar, AppNav, ShellNotice, active view
```

`AppShell` is the only composition point. Views receive store hooks and service ports as props. They do not create a second store or call `useMemoryStore.getState()` in render.

### 2. Startup and language flow

1. Read `settings.activeTargetLang`.
2. Validate it with the shared language-code guard. Invalid → use `en-US`, set `app.notices.invalidLanguage`.
3. `useStartupLanguage` calls `loadLanguageMemory(code)` once, guarded by a ref. It catches a rejection and shows a translated load error.
4. On success, `setActiveTargetLang(code)`.
5. On a target change: clear the studio thread and debrief, set the new code, call `loadLanguageMemory(next)` with a new request id, and discard any previous response.
6. On a locale change: `setUiLocale(next)` and `i18n.changeLanguage(next)`. No memory reload.

### 3. Top bar and sync

- Target selector: `en-US`, `de-DE`, `fr-FR`, `zh-CN`, and a custom option. Preset labels come from `LANGUAGE_PRESETS`; the custom code is validated by the shared guard.
- UI locale selector: `es`/`en`.
- Sync badge: `useSyncBadge` derivation from `driveSession`, `syncStatus`, `isDirty`, `lastSyncedAt`, `errorKey`.
- Connect: if `googleClientId` is empty, show `topbar.drive.settingsRequired` and open Settings; otherwise call `requestDriveAccessToken(clientId)`, then `connectDrive({ accessToken })`.
- A token request failure shows the mapped `drive.errors.*` copy. The token is never persisted.
- A load diagnostic banner uses `memory.notices.repaired` / `dropped` with `{{count}}`.

### 4. Written Studio

- `PedagogyBar` reads `memory.pedagogy_config`; register and strictness commit immediately; domain commits on blur or Apply.
- `useStudioTurn` owns `turns`, `composer`, and `request`.
- On send: read current `llmConfig`, validate, create a client, build the prompt, append the learner turn, clear the composer, call `completeJSON`, append the compa turn, apply updates once.
- On failure: keep the learner turn, set `failed`, show the typed banner and the action from `llmErrorAction`.
- Corrections group by tier and preserve model order within a tier.
- The request uses the last 20 messages plus the new learner message.
- A target change resets the controller and increments `requestId`; a stale result is ignored.
- Empty ledger/collocations are normal; the prompt builder already handles them.

### 5. Voice Bridge

- `PromptPreview` renders `buildVoiceBridgePrompt(memory)`.
- `CopyButton` uses the injected clipboard port; success/failure copy; one 2,000 ms reset timer.
- `DebriefPanel` owns transcript and `DebriefState`.
- Analyze uses `buildVoiceDebriefPrompt(memory, transcript)` and `completeJSON(…, isMemoryUpdates)`.
- The preview lists errors (category, pattern, correction) and collocations (expression, meaning).
- Apply calls `applyTurnUpdates` once and clears the transcript/preview.
- Empty arrays show `voice.debrief.noSuggestions`.
- A target change resets the controller and discards a stale result.

### 6. Second Brain Wiki

- `LedgerTable` uses `compareLedgerEntries` over the full ledger. Status labels are translated; color is additive.
- Mark mastered → `setErrorStatus(id, 'resolved')`; reactivate → `setErrorStatus(id, 'active')`.
- Delete → inline `ConfirmInline` → `removeError(id)`.
- `CollocationList` shows stored order and status.
- `BackupPanel` exports with `serializeMemoryForDrive` + `memoryFileName` + the download port.
- Import reads `file.text()`, calls `validateBackup`, shows an inline confirmation for valid/repaired, then calls `replaceMemory`.
- `replaceMemory` discovers the file when a session exists without a file id, so import-after-failed-load persists.
- Export disabled without memory; import available when a language is active.

### 7. Settings

- `SettingsForm` owns a `SettingsDraft`.
- Validate `baseUrl` (https/localhost), `model` (non-empty after trim), `timeoutMs` (finite > 0), and optional Google client id.
- Save calls only `setLlmConfig` and `setGoogleClientId`.
- API key is `type="password"`, `autoComplete="off"`, empty after reload.
- No network request.
- A successful save shows `settings.saved` in a status region.

### 8. Internationalization

- `src/config/i18n.ts` adds `initReactI18next`.
- `src/types/i18n.ts` derives `LocaleKey` and `LOCALE_KEYS` from `en.json`.
- `src/locales/es.json` and `src/locales/en.json` receive the key set in [contracts/i18n-contract.md](./contracts/i18n-contract.md).
- `src/test/i18n-types.test.ts` is edited to compare with the runtime flattening, not a hardcoded length.
- `src/test/noLiteralAudit.test.ts` receives the new shipped sentences.
- No component caches `t`; all copy is resolved at render.

### 9. Styling

- `src/index.css` starts with `@import "tailwindcss";`.
- A small `@theme` block defines surface, border, accent, and correction-tier colors.
- The starter `App.css` and Vite hero markup are removed.
- Layout: `min-h-dvh`, `max-w-6xl`, responsive padding, a mobile tab strip, desktop top navigation, and two-column Studio/Wiki at `lg`.
- No inline style objects for theme values; use utility classes.

### 10. Accessibility

- Tablist with roving tabindex and Arrow/Home/End.
- Every icon-only control has a translated `aria-label`; decorative icons are `aria-hidden`.
- Async feedback uses `role="status"` / `aria-live="polite"`.
- Inline confirmations move focus to the panel, keep it there, and return it on close.
- Correction tiers and ledger statuses use text plus color.
- Focus is not stolen on locale change or sync updates.

### 11. Testing

- `vitest.config.ts` keeps jsdom, adds `clearMocks`, `restoreMocks`, and `css: false`.
- `src/test/setup.ts` adds cleanup, `matchMedia`, and `ResizeObserver`.
- `src/test/fixtures/uiHarness.tsx` provides `renderUi`, `createTestI18n`, `resetUiStores`, `makeMemory`, recording clipboard/download, and stub clients.
- Component tests use roles and accessible names; no Tailwind assertions.
- Store/service tests remain deterministic and DOM-free where possible.
- StrictMode startup test asserts one load at the Drive boundary.

### 12. Store, service, and type changes

| File | Change |
| --- | --- |
| `src/store/useMemoryStore.ts` | Add `setErrorStatus`, `removeError`, async `replaceMemory`; extend `MemoryStoreActions`; no React import. |
| `src/services/promptBuilder.ts` | Add `buildVoiceDebriefPrompt`; export `compareLedgerEntries`; `selectActiveErrors` uses it. |
| `src/types/llm.ts` | Add `isMemoryUpdates`; `isWrittenStudioResponse` delegates to it. |
| `src/services/memoryBackup.ts` | Add structural precheck, `validateBackup`, and thin serialization/file-name wrappers. |
| `src/services/downloadTextFile.ts` | Add Blob URL download adapter with `revokeObjectURL`. |
| `src/services/llmRetry.ts` | Add `isRetryableLLMError` and `llmErrorAction`. |
| `src/config/languagePresets.ts` | Export the shared language-code guard/regex; `googleDrive` and `memoryCache` reuse it. |
| `src/types/i18n.ts` | Derive keys from `en.json`. |
| `src/config/i18n.ts` | `initReactI18next`. |

### 13. Error handling

| Condition | UI |
| --- | --- |
| No memory | Translated empty/loading/error state; no crash. |
| No `baseUrl` or `model` | `studio.config.incomplete` + Settings; zero requests. |
| Empty API key | `studio.config.apiKeyMissing` + Settings; request still allowed. |
| `AUTH_ERROR` | `llm.errors.auth` + Settings. |
| `RATE_LIMIT` | `llm.errors.rateLimit` + Retry. |
| `TIMEOUT_ERROR` | `llm.errors.timeout` + Retry. |
| `NETWORK_ERROR` with 400/404 | `studio.errors.configRejected` + Settings. |
| `NETWORK_ERROR` with 5xx/transport | `llm.errors.network` + Retry. |
| `INVALID_LLM_JSON` | `llm.errors.invalidJson` + Retry; no raw output. |
| Drive denied / GIS missing | `drive.errors.api` / `drive.errors.gisNotLoaded`. |
| Import invalid/mismatch | `wiki.backup.importError` / `importLanguageMismatch`; no mutation. |
| Clipboard failure | `voice.copy.error`; prompt remains selectable. |

## Risks & Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| The model endpoint receives learner content and the API key | Privacy/credential leak | Require https or localhost; trim/normalize; never log; never persist the key. |
| Import can wipe a record or misplace entries | Permanent loss | Structural precheck; positive language match; repaired only for field-level repairs; preserve `language_config`; inline confirmation. |
| Import after a failed load cannot save | Silent data loss | Async `replaceMemory` performs discovery/create when `driveFileId` is null; test this path. |
| Unbounded conversation cost/context | Cost growth, 400 errors | Keep the last 20 messages; show a debrief length warning; map 400/404 to a non-retryable configuration error. |
| Stale LLM client after Settings save | Wrong endpoint/key | Create the client per send from current settings. |
| i18n key drift | Missing translations | Derive the key union from `en.json`; parity test; no-literal audit. |
| Locale leakage across tests | Flaky suite | Fresh i18n instance per test; provider at the root; no module singleton in tests. |
| Persisted invalid language code | Startup stall | Shared guard; fallback to `en-US`; catch rejected load; notice. |
| Model/Drive errors leak raw text | Security/localization | Render only typed `i18nKey`; no `error.message` for typed errors. |
| Duplicate loads under StrictMode | Extra Drive calls | One-shot ref guard; assert at the Drive boundary. |
| Tailwind starter CSS conflicts | Inconsistent UI | Remove starter CSS; one Tailwind entry; no two style systems. |
| Vite 8 vs. constitution Vite 6 | Gate inconsistency | Reported as known drift; not silently changed by this feature. |

## Alternatives Considered

| Decision | Alternative | Why rejected |
| --- | --- | --- |
| jsdom + installed RTL | happy-dom | New dependency; different DOM semantics; existing suite already uses jsdom. |
| `src/components/views` | top-level `src/views` | violates the constitution's directory boundary; the requested separation is preserved. |
| Derived i18n keys | hand-maintained 160-key union | drift and a large third copy. |
| Settings store owns `uiLocale` | memory record wins | feedback loop; breaks the explicit interface choice. |
| Optimistic learner turn + retry | append-on-success + composer restore | redundant retry; duplicate-turn risk. |
| Per-send LLM client | memoized client | stale endpoint/key/model/timeout. |
| Shared ledger comparator | duplicate in wiki | prompt/wiki drift. |
| Structural backup precheck | trust `loadMemory` | `{}` becomes a factory record and can wipe history. |
| Preview before debrief apply | auto-apply | model errors enter the ledger unreviewed. |
| Tailwind utilities | starter CSS + ad hoc styles | two style systems. |
| https/localhost only | any URL | credential and learner-content leak. |

## Spec Reconciliation

The reviews found blockers in `spec.md`. Apply these edits before the corresponding RED test; the plan's research and contracts are the source for the wording.

| Review item | Required spec edit |
| --- | --- |
| C-01 | Add Problem Statement, Goals/Non-Goals, Alternatives Considered, and Risks & Mitigations. |
| C-02 | Add the structural precheck, positive language match, and repaired-only-field rule to FR-075–FR-079. |
| C-03 | Allow async `replaceMemory` with discovery when `driveFileId` is null; add the edge case. |
| C-04 | Replace `validateAndMigrateMemory` with `loadMemory`; delete the duplicate serializer/file-name declarations; cite `serializeMemoryForDrive`/`memoryFileName`. |
| C-05 | Make the first-run locale scenario deterministic (stub browser languages; settings store authority). |
| C-06 | Add the `category.*` namespace for the six error categories. |
| C-07 | Reword FR-057 to the disabled-analyze + placeholder behavior. |
| C-08 | Reword the US3 Independent Test to one `applyTurnUpdates` call with two payload items. |
| C-09 | Reword the API-key help to "in memory for this page; cleared on reload". |
| C-10/C-11 | Make the error-to-action table the single retry source; add the 400/404 configuration case. |
| C-12 | Choose optimistic append + retry; update FR-040/046/047 and `StudioRequestState`. |
| C-13 | Add the https/localhost rule and trimming to FR-022/026/037. |
| C-14 | Define badge `isDirty` derivation; distinguish load vs save error. |
| C-15 | Require per-send client creation. |
| C-16 | Replace "exactly one call" with boundary assertions and the startup guard. |
| C-17 | Declare settings store as the persisted authority; shell publishes on success. |
| C-18 | Add the invalid persisted-code fallback and the edge case. |
| C-19 | Add the i18n provider/init contract. |
| C-20 | Add the load-diagnostics banner requirement. |
| C-21 | Require the shared comparator and state that the active filter/cap are not shared. |
| C-22 | Publish the extended `MemoryStoreActions` and the Feature 002 prompt-builder amendment. |
| C-23 | Replace the hand-maintained key list with the derived union. |
| C-24 | Add the 20-message request bound and the debrief length warning. |

## Implementation Phases

### Phase A — Foundations

1. Add the R0 spec amendments and record them in `spec.md`.
2. Extend `vitest.config.ts` and `src/test/setup.ts`.
3. Add `uiHarness.tsx`, `makeMemory`, fake ports.
4. Add the derived i18n type and the key contract.
5. Wire `initReactI18next`, `I18nextProvider`, and `main.tsx`.
6. Add Tailwind entry and remove starter CSS.

### Phase B — Shell and settings

1. `AppShell`, `TopBar`, `AppNav`, `SyncBadge`, shell notices.
2. `useStartupLanguage`, `useSyncBadge`.
3. `SettingsView`, `SettingsForm`.
4. Tests: startup, locale switch, target switch, sync badge states, connect flow, settings validation.

### Phase C — Written Studio

1. `useStudioTurn`, `PedagogyBar`, `ConversationThread`, `CorrectionCard`, `Composer`, `StudioBanner`.
2. `llmRetry` and the error mapping.
3. Tests: send, corrections, empty corrections, auth/rate-limit/config errors, retry, stale response, empty ledger.

### Phase D — Voice Bridge

1. `buildVoiceDebriefPrompt`, `isMemoryUpdates`, `compareLedgerEntries` export.
2. `PromptPreview`, `DebriefPanel`, copy flow.
3. Tests: prompt preview, copy success/failure/timer, analyze/preview/apply/no-updates, stale response.

### Phase E — Wiki, backup, and store actions

1. `setErrorStatus`, `removeError`, `replaceMemory`.
2. `memoryBackup.ts`, `downloadTextFile.ts`.
3. `LedgerTable`, `CollocationList`, `BackupPanel`, `ConfirmInline`.
4. Tests: sorting, mark resolved/active, delete, export, import outcomes, import-after-failed-load.

### Phase F — Verification

1. Full `pnpm test:run`.
2. `pnpm tsc --noEmit`.
3. `pnpm oxlint`.
4. Manual smoke test from [quickstart.md](./quickstart.md).

## Verification Gate

A task is complete only when all three commands exit `0`:

```bash
pnpm test:run
pnpm tsc --noEmit
pnpm oxlint
```

Additional evidence:
- `noLiteralAudit` scans every component/service/store source.
- `localeParity` covers the full key set.
- `i18n-types` compares the derived union with `en.json`.
- No test touches a real endpoint, Drive account, clipboard, Blob URL, or file system.

## Out of Scope

- URL routing, deep links, browser-history navigation.
- Persisting the Written Studio thread or Voice debrief across reloads.
- Streaming model responses.
- Audio recording/playback or an embedded voice client.
- OAuth refresh, silent re-auth, or server-side token exchange.
- Drive folder management.
- Multi-tab or multi-device conflict resolution beyond last-write-wins.
- Analytics, telemetry, or logging of learner content.
- User-editable prompt templates or vendor presets.
- Markdown/rich-text rendering beyond safe plain text with line breaks.
- Automatic periodic backups or non-Drive backup destinations.
- Collocation curation beyond display and import/export.
- Native mobile apps, service workers, background sync.
- Full RTL layout mirroring.

## Complexity Tracking

No constitutional design violation is introduced. The only conditions are the spec amendments in R0, which are documentation prerequisites, and the known Vite 8 drift, which predates this feature and is not changed here.
