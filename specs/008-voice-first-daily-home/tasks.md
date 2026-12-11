# Tasks: Voice-First Daily Home, Passive Header & Smart Session Recommender

**Input**: `specs/008-voice-first-daily-home/spec.md`, `plan.md`

**Prerequisites**: Features 001–007 complete; audited spec 008; plan above.

**Tests**: Mandatory. Every functional task starts `[RED]`, then `[GREEN]`, then `[REFACTOR]`. Focused runs use `pnpm test:run <file>` with `VITE_LLM_API_KEY= VITE_GOOGLE_CLIENT_ID= VITE_LLM_BASE_URL= VITE_LLM_MODEL=` cleared. The full gate is `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint`.

## Phase 1: Foundations — Recommendation Service & Prompt Integration (P1)

- [x] **T001 [RED] Recommender contract**
  - Create `src/test/sessionRecommender.test.ts`.
  - Assert active errors are ranked by occurrences, then `last_seen` descending, then id ascending; resolved entries never appear.
  - Assert continuity comes from the latest session's last learner turn, collapses whitespace, and truncates at 120 characters plus `…`.
  - Assert a blank or whitespace `domain_context` produces no domain suggestion.
  - Assert a memory with no errors, sessions, or domain returns exactly one `fresh-start`.
  - Assert `pickDailyRecommendation` wraps for positive and negative variants and is deterministic.
  - Assert the frozen input memory is unchanged (deep equal before/after).
  - Run and confirm failure because `src/services/sessionRecommender.ts` does not exist.

- [x] **T002 [GREEN] Implement `sessionRecommender.ts`**
  - Add `RecommendationKind`, `SessionRecommendation`, `buildDailyRecommendations`, and `pickDailyRecommendation` per `plan.md`.
  - Reuse `selectActiveErrors` from `promptBuilder.ts`.
  - Keep every anchor non-empty and every key unique; append `fresh-start` only when the list is empty.
  - Run `pnpm test:run src/test/sessionRecommender.test.ts`; gate.

- [x] **T003 [RED] Prompt injection**
  - Extend `src/test/promptBuilder.test.ts`: `buildVoiceBridgePrompt(memory)` still equals the shipped snapshot; `buildVoiceBridgePrompt(memory, recommendation)` adds exactly one `## Today's recommendation` section containing `promptInstruction` and its anchor.
  - Assert error, continuity, domain, and fresh-start anchors render.
  - Run and confirm the new assertions fail.

- [x] **T004 [GREEN] Optional recommendation parameter**
  - Add `recommendation?: SessionRecommendation | null` to `buildVoiceBridgePrompt` and render the new section between `Active error priorities` and `Conversational pacing`.
  - Keep the omitted-argument output byte-identical.
  - Run the prompt suite; gate.

- [x] **T005 [GREEN] Inject recommendation in Voice Bridge**
  - In `src/components/views/VoiceBridgeView.tsx`, call `pickDailyRecommendation(memory, 0)` and pass it to the prompt builder.
  - Confirm the existing Voice Bridge tests still pass; gate.

- [x] **T006 [REFACTOR] Shared clipboard port**
  - Create `src/services/clipboard.ts` exporting `browserClipboard` with the shipped availability guard.
  - Replace the local default in `src/components/layout/AppShell.tsx`.
  - Run clipboard-related suites; gate.

## Phase 2: Passive Header & Configuration Relocation (P1)

- [x] **T007 [RED] Passive header contract**
  - Rewrite `src/test/components/TopBar.test.tsx`.
  - Assert the header exposes exactly one button (menu), no `<select>`, no custom-language input, no Connect/Settings action, no UI-locale control, and no navigation list.
  - Assert the passive language badge resolves the preset label and exposes the translated accessible name.
  - Assert the passive Drive badge shows the model state and error key, and exposes no action.
  - Assert the menu expanded state and the 44 px target.
  - Run and confirm failure against the current header.

- [x] **T008 [GREEN] Rewrite `TopBar.tsx`**
  - Remove target picker, custom-language state, connect/settings buttons, locale, time-zone formatting, and related imports.
  - Render mark + wordmark, passive language badge, passive `SyncBadge compact`, and the menu button.
  - Keep the narrow-width collapse classes and no horizontal overflow.
  - Run the TopBar suite; gate.

- [x] **T009 [RED] Shared target-language picker**
  - Create `src/test/components/TargetLanguagePicker.test.tsx`.
  - Assert preset selection calls `onChange`, the custom option opens an input, a valid code calls `onChange`, an invalid code shows the translated validation and calls nothing, and the control has a translated label.
  - Run and confirm failure.

- [x] **T010 [GREEN] Implement `TargetLanguagePicker.tsx`**
  - Extract the shipped preset list, custom code, validation, and apply/cancel behaviour into a reusable component using `Select`, `TextField`, and `Button`.
  - Run the picker suite; gate.

- [x] **T011 [RED] Shared Drive connection card**
  - Create `src/test/components/DriveConnectionCard.test.tsx`.
  - Assert status text, Connect when `canConnect`, Disconnect when connected, loading state, and that callbacks fire once.
  - Run and confirm failure.

- [x] **T012 [GREEN] Implement `DriveConnectionCard.tsx`**
  - Render `SyncBadge`, a translated Connect or Disconnect action, and the direct-activation callback.
  - Do not request a token inside the card; the shell owns the request.
  - Run the card suite; gate.

- [x] **T013 [RED] Drawer relocation**
  - Extend `src/test/components/MobileNavDrawer.test.tsx` with optional harness props.
  - Assert the drawer contains the target picker, the interface-language selector, and the Drive connection card; assert preset/custom changes and connect/disconnect callbacks.
  - Keep every shipped focus-trap, Escape, outside-click, and destination test green.
  - Run and confirm the new assertions fail.

- [x] **T014 [GREEN] Extend `MobileNavDrawer.tsx`**
  - Add optional target-language, UI-locale, Drive, and connect/disconnect props.
  - Render the picker and Drive card in the lower section without breaking the focus trap.
  - Run the drawer suite; gate.

- [x] **T015 [RED] Settings relocation**
  - Extend `src/test/components/SettingsView.test.tsx` with a memory store, sync model, target language, and locale props.
  - Assert the Learning section renders the target picker and locale selector, the Drive section offers Connect/Disconnect, and pedagogy changes write through `updatePedagogyConfig`.
  - Assert the existing model form tests still pass when the new props are omitted.
  - Run and confirm the new assertions fail.

- [x] **T016 [GREEN] Extend `SettingsView.tsx`**
  - Add optional props for memory store, sync model, target language, UI locale, connect, and disconnect.
  - Render Learning (target, locale, `PedagogyBar`), Drive (card), then the shipped `SettingsForm`.
  - Run the Settings suite; gate.

- [x] **T017 [RED] Shell wiring**
  - Update `src/test/components/AppShell.test.tsx`: the header has no configuration controls; Connect is reachable from the drawer and Settings; Disconnect clears the session; target change from the drawer returns to today; locale change still avoids a Drive load; review reset still works.
  - Run and confirm failure.

- [x] **T018 [GREEN] Wire `AppShell.tsx`**
  - `handleConnect` closes the drawer, keeps the missing-client-id path, and stays on a direct activation.
  - Add `handleDisconnect` and pass target, locale, sync, and Drive props to the drawer and Settings.
  - Pass `clipboard` and `onOpenSettings` to Home.
  - Run the shell suite; gate.

## Phase 3: Voice-First Home (P1)

- [x] **T019 [RED] Analysis-and-save controller**
  - Create `src/test/sessionResult.test.ts` (or cover through the home component where the hook is exercised).
  - Assert a valid transcript calls the model once, merges errors/collocations, appends exactly one learner turn with the trimmed text, clears the field, and announces success.
  - Assert zero-update success still saves the transcript.
  - Assert empty input, incomplete config, missing key advisory, failure preservation, and double-activation guard.
  - Run and confirm failure because the hook does not exist.

- [x] **T020 [GREEN] Implement `useSessionResult.ts`**
  - Follow the state machine in `plan.md`.
  - Use `buildVoiceDebriefPrompt`, `isMemoryUpdates`, `llmErrorAction`, `applyTurnUpdates`, and `appendSessionTurns`.
  - Guard stale completions with a request id and a busy ref.
  - Run the focused suite; gate.

- [x] **T021 [RED] Recommendation and voice card components**
  - Create `src/test/components/VoiceSessionCard.test.tsx`.
  - Assert the recommendation label/title/body, refresh callback, counter, full prompt in a focusable scrollable region, copy success, copy failure, and reset of copy state when the recommendation changes.
  - Run and confirm failure.

- [x] **T022 [GREEN] Implement `DailyRecommendation.tsx` and `VoiceSessionCard.tsx`**
  - Render kind-specific translated copy with `category.*` for error focus.
  - Build the prompt with the active recommendation; copy through the clipboard port; show `Check` plus the translated success for 2000 ms.
  - Run the card suite; gate.

- [x] **T023 [RED] Session result card**
  - Create `src/test/components/SessionResultCard.test.tsx` with a controller double.
  - Assert the labelled transcript field, analyze button, loading state, saved notice, empty notice, config notice with Settings, failure banner with retry/settings, and character count.
  - Run and confirm failure.

- [x] **T024 [GREEN] Implement `SessionResultCard.tsx`**
  - Render the field and statuses; map notices and typed errors to translated copy.
  - Do not disable analyze for an empty field; let the controller produce the empty notice.
  - Run the card suite; gate.

- [x] **T025 [RED] Compact calendar strip**
  - Extend `src/test/components/SessionCalendar.test.tsx`: `compact` uses the short week cells, keeps accessible date/activity labels, and keeps the month expansion.
  - Run and confirm failure.

- [x] **T026 [GREEN] Add `compact` to `SessionCalendar`**
  - Add the optional prop and pass it to the week `DayButton`; keep the month grid behaviour unchanged.
  - Run the calendar suite; gate.

- [x] **T027 [RED] Voice-first home layout**
  - Rewrite `src/test/components/HomeSessionView.test.tsx`.
  - Assert the calendar precedes the two action cards; the two cards render side by side classes at `lg`; the recommendation and prompt render; refresh changes both; copy success/failure; analysis success/no-learning/empty/config/failure; saved transcript appears in review; written chat still sends and persists; no pedagogy control exists; review hides action cards; fresh memory shows a fresh-start suggestion.
  - Run and confirm failure.

- [x] **T028 [GREEN] Rewrite `HomeSessionView.tsx`**
  - Implement the three ordered regions and the review branch.
  - Own `reviewDate`, `recommendationVariant`, and the announcement.
  - Reuse `ConversationThread`, `Composer`, `useStudioTurn`, `EmptyState`, and the shipped review thread.
  - Run the home suite; gate.

- [x] **T029 [REFACTOR] Home hierarchy and states**
  - Remove duplication between the recommendation panel, voice card, and result card.
  - Verify loading, empty, error, success, hover, focus, disabled, and 320 px layouts manually and with tests.
  - Confirm no pedagogy control remains and no nested card is introduced.
  - Run the home suite; gate.

## Phase 4: Internationalization, Integration & Final Gate (P1)

- [x] **T030 [RED] Dictionary parity and literal audit**
  - Add the new keys to `es.json` first and run `pnpm test:run src/test/localeParity.test.ts`; confirm failure until `en.json` mirrors them.
  - Run `pnpm test:run src/test/noLiteralAudit.test.ts` and confirm no embedded interface copy.
  - Assert every new placeholder exists in both languages.

- [x] **T031 [GREEN] Complete both dictionaries**
  - Add every key from `plan.md` to `es.json` and `en.json` with identical placeholders.
  - Reuse shipped keys where listed; do not duplicate copy.
  - Run the parity and literal suites; gate.

- [x] **T032 [RED] Cross-surface integration**
  - Extend `AppShell`/Home tests to cover locale switching across header, drawer, Settings, recommendation, prompt card, result card, and review; assert learner/model/prompt content is unchanged.
  - Run and confirm the new assertions pass only after the final wiring.

- [x] **T033 [GREEN] Final wiring and cleanup**
  - Fix any prop, key, or state mismatch found by the integration tests.
  - Remove unused imports, components, and translation keys introduced by the rewrite.
  - Run the full suite.

- [x] **T034 [REFACTOR] Verification gate**
  - Run `pnpm test:run && pnpm tsc --noEmit && pnpm oxlint && pnpm build`.
  - Confirm all four commands exit `0`.
  - Confirm `git status --short` contains only intended changes.

## Dependencies

- T001–T006 block the home prompt and recommendation card.
- T007–T012 block the drawer and Settings relocation.
- T013–T018 block the shell integration tests.
- T019–T020 block the result card and home.
- T021–T024 block the home layout.
- T025–T026 block the compact calendar in the home.
- T027–T029 block the cross-surface integration.
- T030–T031 can run in parallel with T021–T029 after the key list is fixed.
- T032–T034 run last.

## Parallel Opportunities

- `sessionRecommender.ts` tests and `TargetLanguagePicker` tests touch different files.
- `TopBar` and `SettingsView` rewrites are independent once shared components exist.
- Dictionary work can proceed while home components are being built, as long as key names match `plan.md`.

## Independent Test Criteria

- **Recommender**: deterministic ordered suggestions, rotation, truncation, fresh-start fallback, no mutation.
- **Passive header**: one button, no configuration controls, passive labels, 44 px target, no horizontal overflow.
- **Relocation**: target/UI locale/Drive in drawer; target/UI locale/Drive/pedagogy in Settings; no pedagogy on home.
- **Voice card**: recommendation + full prompt + copy success/failure.
- **Result card**: one analyze/save action with all empty/config/failure states and exactly one appended turn.
- **i18n**: key parity, placeholder parity, no embedded interface literal.

## Suggested MVP

T001–T006 plus T021–T029: the recommender, prompt injection, voice card, result card, and home layout prove the core voice loop before the header and Settings relocation is finished.
