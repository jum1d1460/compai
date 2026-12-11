# Phase 0 Research — Feature 004 Bilingual UI

**Feature**: `004-bilingual-ui`
**Spec**: [spec.md](./spec.md)
**Plan**: [plan.md](./plan.md)
**Date**: 2026-12-11

This file records the decisions that turn the specification into an implementable design. It also records the spec amendments required before the first RED test. No `NEEDS CLARIFICATION` marker remains in the specification; the decisions below resolve the gaps found by the Stage 5–7 reviews.

## R1 — Testing environment

**Decision**: Keep Vitest 5.1.2 with jsdom 31.0.1. Use the installed `@testing-library/react` 16.3, `@testing-library/user-event` 14.6, and `@testing-library/jest-dom` 8.0. Add a deterministic test harness under `src/test/fixtures/uiHarness.tsx`:
- `renderWithI18n(ui, { locale })` creates a fresh i18next instance and wraps the tree in `I18nextProvider`.
- `resetUiStores()` resets the settings store and the memory store between tests.
- `stubClipboard(result)` and `stubDownload()` install recording ports.
- `stubMatchMedia()` and `stubResizeObserver()` are global shims for jsdom.
- `src/test/setup.ts` adds `afterEach(cleanup)` explicitly.

**Rationale**: The dependencies are already installed. jsdom matches the current test suite and the constitution. No new runtime or dev dependency is needed. A fresh i18n instance per test prevents locale leakage.

**Alternatives considered**:
- `happy-dom`: faster for some DOM operations, but it is a new dependency with different DOM semantics and the project already standardizes on jsdom.
- Browser-mode Vitest: higher fidelity, much slower, requires a browser binary, and is unnecessary for key, role, and text assertions.
- A module-level i18n singleton: rejected because tests would share language state.

## R2 — UI directory layout

**Decision**: Put all presentation code under `src/components/`:
```
src/components/
├── layout/        AppShell, TopBar, AppNav, SyncBadge
├── views/         WrittenStudioView, VoiceBridgeView, SecondBrainWikiView, SettingsView
├── studio/        PedagogyBar, ConversationThread, CorrectionCard, Composer, StudioBanner
├── voice/         PromptPreview, DebriefPanel, SuggestionPreview
├── wiki/          LedgerTable, CollocationList, BackupPanel, ConfirmInline
├── settings/      SettingsForm
├── ui/            Button, Select, TextField, TextArea, Badge, EmptyState, StatusAnnouncer, ErrorBanner
└── hooks/         useStartupLanguage, useStudioTurn, useVoiceDebrief, useBackup, useSyncBadge
```
There is no top-level `src/views/` directory.

**Rationale**: The constitution fixes `src/components/` as the UI boundary and does not list `src/views/`. The requested separation between shell, views, and shared primitives is preserved with subdirectories. Tests live under `src/test/components/`, so `noLiteralAudit` continues to scan only production source.

**Alternatives considered**:
- Top-level `src/views/` as requested in the brief: rejected because it conflicts with the constitution's directory boundaries and would require a constitutional amendment.
- One flat `src/components/` directory: rejected because 20+ files with no subsystem grouping makes ownership and test placement unclear.

## R3 — i18n instance lifecycle and provider

**Decision**:
- `src/config/i18n.ts` calls `instance.use(initReactI18next)` before `init`.
- `src/main.tsx` creates one i18n instance with `lng` from `useSettingsStore.getState().uiLocale`, wraps `<AppShell />` in `<I18nextProvider i18n={i18n}>`, and keeps StrictMode.
- `AppShell` and every view use `useTranslation()`. `TopBar` calls `i18n.changeLanguage(next)` and `settingsStore.setUiLocale(next)`.
- Tests use `renderWithI18n` and never mutate a module singleton.

**Rationale**: `react-i18next` requires `initReactI18next` to provide the instance to hooks. A provider at the root gives one owner for language changes and lets tests isolate state.

**Alternatives considered**:
- A module singleton imported directly by components: simpler, but leaks locale state across tests.
- Prop-drilling the instance through every view: noisy and unnecessary with the provider.

## R4 — Locale key typing and parity

**Decision**: Derive the key union from `en.json` instead of extending the hand-maintained 160-key list in `src/types/i18n.ts`:
```ts
import en from '../locales/en.json'

type Leaves<T> = T extends string
  ? ''
  : { [K in keyof T & string]: Leaves<T[K]> extends '' ? K : `${K}.${Leaves<T[K]>}` }[keyof T & string]

export type LocaleKey = Leaves<typeof en>
export const LOCALE_KEYS: readonly LocaleKey[] = flattenKeys(en)
```
`src/test/i18n-types.test.ts` is edited to assert that `LOCALE_KEYS` equals the runtime flattening of `en.json` and that `es.json` has the same leaf set through the existing parity test. The hardcoded length pin is removed.

**Rationale**: The feature adds ~166 keys. A third hand-maintained copy would drift. The derived union makes a dictionary-only addition a type error.

**Alternatives considered**:
- Extend the existing 28-key union by hand: works, but creates a large, error-prone duplicate and requires editing the length assertion.
- Generate keys at build time: more machinery than the project needs.

## R5 — Target-language authority and startup

**Decision**:
- `useSettingsStore.activeTargetLang` is the persisted preference.
- `useMemoryStore.activeTargetLang` is the loaded record's language.
- `AppShell` resolves the startup language: use the persisted value only if it passes the shared language-code validator; otherwise use `en-US` and show `app.notices.invalidLanguage`.
- A one-shot `useStartupLanguage` hook guards the initial `loadLanguageMemory` call so React StrictMode does not issue a duplicate service call.
- After a successful load, `AppShell` persists the resolved code with `setActiveTargetLang`.
- A rejected `loadLanguageMemory` is caught and rendered as a translated load error; it never leaves the shell in a permanent `syncing` state.

**Rationale**: The two stores keep their existing responsibilities. The shell is the composition point, so it can publish the resolved language without a store-to-store import.

**Alternatives considered**:
- Wire `onLanguageLoaded` directly into the settings singleton: creates a store-to-store dependency that Feature 003 deliberately avoided.
- Let the memory store own the persisted preference: duplicates the settings store.

## R6 — Interface-locale authority

**Decision**: `useSettingsStore.uiLocale` is the sole authority for interface copy. `i18next.changeLanguage` is a side effect of that value. The memory record's `language_config.ui_locale` is loaded and displayed as data but is not rewritten by this feature. Backup import preserves the current record's `language_config` (including `native_language`) and imports only the learning payload: `pedagogy_config`, `learner_profile`, `error_ledger`, and `collocations`.

**Rationale**: Feature 001's loader may reconcile a stored `ui_locale`, but the presentation layer must not create a second writer. Preserving `native_language` prevents an import from silently changing the language of correction explanations.

**Alternatives considered**:
- Let the memory record's `ui_locale` win and rewrite settings on load: creates a feedback loop and breaks the user's explicit interface choice.
- Replace the whole record on import: can change `native_language` and `ui_locale` with no warning.

## R7 — Written Studio recovery model

**Decision**: Use optimistic learner turns plus retry:
1. On send, validate, clear the composer, append the learner turn to the thread, and set `request.status = 'sending'`.
2. On success, append the compa turn, apply `memory_updates` once, and return to `idle`.
3. On failure, keep the learner turn in the thread, set `request = { status: 'failed', errorKey, requestId, failedTurnId }`, and do not restore the composer.
4. Retry resends the text of `failedTurnId` without appending a second learner turn. A new send while a failed turn exists discards the failed marker only after the retry is accepted.

**Rationale**: This is one recovery model with one source of truth. It makes retry meaningful and prevents duplicate learner turns.

**Alternatives considered**:
- Append on success and restore the composer on failure: the retry action becomes redundant and a second send can duplicate the turn.
- Append on success and offer no retry: simpler, but fails the rate-limit recovery requirement.

## R8 — LLM client lifecycle

**Decision**: Read `useSettingsStore.getState().llmConfig` at send time and call `createLLMClient(config)` for that request. Do not memoize a client across settings changes. The same rule applies to the Voice debrief extraction.

**Rationale**: `createLLMClient` freezes its config. A client created before a Settings save would keep using the old endpoint, model, key, and timeout.

**Alternatives considered**:
- Create one client at AppShell mount: stale after Settings changes.
- Recreate on every render: unnecessary work and unstable dependencies.

## R9 — Retry and error policy

**Decision**: One UI policy helper in `src/services/llmRetry.ts`:
```ts
export function isRetryableLLMError(error: LLMError): boolean
export function llmErrorAction(error: LLMError): 'settings' | 'retry' | 'retry-or-settings'
```
Rules:
- `AUTH_ERROR` → Settings shortcut, no retry.
- `RATE_LIMIT`, `TIMEOUT_ERROR`, `INVALID_LLM_JSON` → retry.
- `NETWORK_ERROR` with `httpStatus` 400–499 (other than 408/429) → configuration error, no retry, Settings shortcut.
- `NETWORK_ERROR` with `httpStatus` absent or 5xx → retry.
- `httpStatus` 400/404 is rendered with a new key `studio.errors.configRejected`, not the generic network copy.

**Rationale**: The existing five-code taxonomy is fixed by Feature 002. The UI can use the optional `httpStatus` to avoid retrying a request that cannot succeed. A separate error code would be a larger cross-feature change; this plan records the taxonomy limitation as a risk.

**Alternatives considered**:
- Add `BAD_REQUEST` to `LLMErrorCode`: cleaner, but changes Feature 002's public contract and every mapping test.
- Retry every `NETWORK_ERROR`: produces infinite retries for bad model names and context overflow.

## R10 — Sync badge derivation

**Decision**: `useSyncBadge` derives one of the five existing states:
1. `error` when `errorKey !== null`.
2. `offline` when `driveSession === null`.
3. `syncing` when `syncStatus === 'syncing' || isDirty`.
4. `saved` when `lastSyncedAt !== null && !isDirty`.
5. `idle` otherwise.

The banner distinguishes a load failure (`memory === null && errorKey !== null`) from a save failure (`memory !== null && errorKey !== null`). Load failures use the load notice copy; save failures use `drive.status.error`.

**Rationale**: `isDirty` is the truthful pending signal. Mapping it to `syncing` avoids presenting a stale "Saved" state during the debounce window without adding a sixth state to the store.

**Alternatives considered**:
- Add a `pending` sync state: better semantics, but changes Feature 003's five-state contract and every existing test.
- Poll the store for the debounce timer: duplicates store internals.

## R11 — Ledger ordering

**Decision**: Export `compareLedgerEntries(a, b)` from `src/services/promptBuilder.ts` and use it in `selectActiveErrors`. The wiki uses the same comparator over the full ledger, without the `active` filter and without the five-entry cap.

**Rationale**: A single comparator prevents the prompt and the wiki from drifting. The filter and cap stay prompt-specific.

**Alternatives considered**:
- Duplicate the comparator in the wiki: drift risk.
- Export `selectActiveErrors` and reuse it: it drops resolved entries and caps at five, which the wiki must not do.

## R12 — Backup validation and import

**Decision**: Add `src/services/memoryBackup.ts` as a thin orchestration layer, not a second validator:
- `validateBackup(raw, options)` performs a structural precheck: the parsed value must be a plain object with `schema_version`, `language_config.target_language.code`, and all six top-level fields. Wholesale absence is `invalid_shape`.
- It calls the existing `loadMemory(raw, context)` with a context built inside the service from `langCode`, `uiLocale`, `nativeLanguage`, and `today`.
- It maps fatal diagnostics to `invalid` or `language_mismatch`; only `repaired_field` and `dropped_entries` map to `repaired`. `same_language_pair` and `ui_locale_fallback` are warnings, not repairs.
- Import preserves the active record's `language_config` and replaces `pedagogy_config`, `learner_profile`, `error_ledger`, and `collocations`.
- `useMemoryStore.replaceMemory(memory)` is async. If a Drive session exists but `driveFileId` is null, it first calls `connectDrive({ accessToken })` (which performs discovery/create), then commits and saves. If no session exists, it commits locally and leaves the status `offline`.

**Rationale**: This closes the data-loss path for `{}` and foreign-language files, and it makes import-after-failed-load persistable. The service composes existing validators and serializers; it does not create a parallel memory schema.

**Alternatives considered**:
- Add `validateAndMigrateMemory` as an alias of `loadMemory`: rejected by Feature 003's research as a third name for the same call.
- Trust `loadMemory` directly: it never returns null and repairs `{}` into a factory record.

## R13 — Backup serialization and download

**Decision**: Reuse `serializeMemoryForDrive(memory)` and `memoryFileName(langCode)` from `src/services/googleDrive.ts`. Add a `downloadTextFile(fileName, content): Promise<void>` browser adapter that creates a Blob URL, clicks a temporary anchor, and revokes the URL in `finally`. The view receives an injectable `downloadBackup` port.

**Rationale**: One serializer and one file-name rule. The download port gives tests a failure channel and avoids touching `URL.createObjectURL` in jsdom.

**Alternatives considered**:
- A new `memoryBackup.ts` serializer: drift risk.
- `window.open` with a data URL: size limits and popup blockers.

## R14 — Voice debrief extraction

**Decision**:
- Add pure `buildVoiceDebriefPrompt(memory, transcript)` to `src/services/promptBuilder.ts`. It throws `TypeError('invalid_voice_transcript')` only for programmatic misuse; the UI disables analyze for empty input.
- Add `isMemoryUpdates(value)` to `src/types/llm.ts`; refactor `isWrittenStudioResponse` to delegate to it.
- The flow is: analyze → validate → preview → explicit apply → `applyTurnUpdates` once. No auto-apply.
- This is an explicit amendment to Feature 002's "exactly two prompt builders"; purity and determinism rules carry over.

**Rationale**: The learner reviews model-extracted errors before they enter the ledger. A single guard prevents the debrief and Written Studio schemas from diverging.

**Alternatives considered**:
- Manual error entry only: no extraction, but the user asked for an extraction flow.
- Auto-apply: faster, but model errors enter the Second Brain without review.

## R15 — Tailwind CSS v4

**Decision**: Add `@import "tailwindcss";` at the top of `src/index.css`, define a small `@theme` token block for accent, surface, border, and correction-tier colors, and remove the Vite starter CSS. Components use Tailwind utilities; no `tailwind.config.*` is needed in v4. `App.css` is deleted. The root layout uses `min-h-dvh`, `max-w-6xl`, and responsive classes at `sm`, `md`, and `lg`.

**Rationale**: Tailwind v4 is already wired through `@tailwindcss/vite`; only the CSS entry import and class usage are missing. Utility classes keep the UI consistent and avoid a parallel stylesheet.

**Alternatives considered**:
- Keep the starter CSS and add utilities ad hoc: produces two competing style systems.
- Add a Tailwind config file: unnecessary in v4.

## R16 — Transport security and local secret handling

**Decision**:
- `baseUrl` must use `https:` or `http://localhost` / `http://127.0.0.1`. Other schemes are rejected with `settings.errors.protocol`.
- `baseUrl` and `model` are trimmed on save.
- The API key remains in memory only; the field starts empty after reload.
- No prompt, transcript, key, or token is logged.
- Backups contain only the six memory fields.

**Rationale**: The model endpoint receives the API key and learner content. Plaintext to a non-local host is a credential and privacy leak.

**Alternatives considered**:
- Allow any URL: simpler, but unsafe.
- Encrypt the key in localStorage: still exposes it to scripts and violates the in-memory-only contract.

## R17 — Accessibility and responsive behavior

**Decision**:
- Tabs use `role="tablist"`, `role="tab"`, `role="tabpanel"`, `aria-selected`, `aria-controls`, roving tabindex, and Arrow/Home/End keys.
- All async outcomes use `role="status"` or `aria-live="polite"`.
- Correction tiers and ledger statuses use text labels plus color.
- Inline confirmations trap focus and return it to the invoking control.
- Layout: single column below `md`; two-column studio and wiki above `lg`.
- Viewport checks target 375 px, 768 px, and 1280 px.

**Rationale**: The spec requires accessible, responsive views. These are the concrete breakpoints and interaction rules.

**Alternatives considered**:
- Click-only divs: fails keyboard and screen-reader use.
- Color-only tier badges: fails non-color perception.

## R18 — Memory-store action amendments

**Decision**: Extend `MemoryStoreActions` with:
```ts
setErrorStatus(id: string, status: ErrorStatus): void
removeError(id: string): void
replaceMemory(memory: CompAIMemory): Promise<void>
```
`setErrorStatus` and `removeError` are no-ops for an unknown id and throw `TypeError('invalid_error_status')` for an invalid status. `replaceMemory` rejects a target-language mismatch with `TypeError('invalid_memory_replace')`. All three use the existing immutable commit and debounced-sync path. `replaceMemory` may call `connectDrive` when a session exists without a file id.

**Rationale**: The wiki needs explicit, testable operations. Keeping them in the memory store avoids a second UI-only copy of the ledger.

**Alternatives considered**:
- Mutate the record from the wiki component: violates the store boundary and cannot schedule sync.
- A separate UI store: duplicates the ledger and invites divergence.

## R19 — Spec amendments required before implementation

The Stage 5–7 reviews found defects in `spec.md`. The plan resolves them as follows; each item must be applied to `spec.md` before the corresponding RED test:

| Review item | Plan resolution |
| --- | --- |
| C-01 missing Problem/Goals/Alternatives/Risks | Add these sections to `spec.md`; use R1–R18 as the alternatives and risk record. |
| C-02 import can wipe or misplace the record | R12 structural precheck, positive language match, repaired only for field-level repairs. |
| C-03 import after failed load cannot persist | R12 async `replaceMemory` with discovery/create when `driveFileId` is null. |
| C-04 `validateAndMigrateMemory` alias | R12 uses `loadMemory`; no alias is introduced. |
| C-05 first-run locale not deterministic | R3/R6 settings store authority; test stubs browser languages. |
| C-06 missing category labels | Add a shared `category.*` namespace for the six `ErrorCategory` values. |
| C-07 "character-free empty state" | Reword to the disabled analyze action plus placeholder key. |
| C-08 independent test conflates updates and calls | Reword to "one `applyTurnUpdates` call with two payload items". |
| C-09 "browser session only" | Reword to "in memory for this page; cleared on reload". |
| C-10/C-11 retry taxonomy | R9 UI retry helper; no Feature 002 code change. |
| C-12 retry state machine | R7 optimistic append plus retry. |
| C-13 transport security | R16 https/localhost validation. |
| C-14 sync badge pending | R10 `isDirty` derivation. |
| C-15 stale LLM client | R8 per-send client creation. |
| C-16 "exactly one call" | R5 startup guard; assert boundary calls, not render-phase calls. |
| C-17 duplicated language authority | R5 shell publishes on success. |
| C-18 invalid persisted code | R5 validation and fallback. |
| C-19 i18n lifecycle | R3 provider and factory. |
| C-20 load diagnostics not rendered | Add a shell diagnostics banner using `memory.notices.*`. |
| C-21 wiki comparator | R11 shared comparator. |
| C-22 store action amendments | R18 explicit extension. |
| C-23 locale key audit | R4 derived keys. |
| C-24 cost/quota ceiling | Add a transcript cap risk and keep the last 20 turns in the request. |

## R20 — Conversation and transcript bounds

**Decision**: Keep the last 20 thread messages (10 learner/compa pairs) in the request. The UI keeps the full session thread for display; only the request is bounded. The debrief transcript is sent as provided; the UI shows a character count and a soft warning above 12,000 characters, but does not truncate silently.

**Rationale**: Unbounded history grows cost quadratically and eventually triggers context-overflow 400s. A fixed 20-message window is simple and testable.

**Alternatives considered**:
- Send the full thread: unbounded cost.
- Token counting with a model-specific tokenizer: vendor-specific and out of scope.

## R21 — No new runtime dependencies

**Decision**: The implementation adds no runtime dependency. It uses the installed React, Zustand, i18next, react-i18next, lucide-react, and Tailwind. Testing uses the installed Vitest, jsdom, and Testing Library packages.

**Rationale**: The constitution pins the stack. No feature requirement needs a router, form library, date library, or CSS-in-JS library.

**Alternatives considered**:
- React Router for views: unnecessary for four in-memory tabs.
- A form library: the Settings form is five fields with three validations.
