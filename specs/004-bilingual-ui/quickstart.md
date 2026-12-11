# Quickstart — Validating Feature 004

A run guide, not an implementation guide. It proves the UI works end to end with the stubbed boundaries the constitution requires. Detailed shapes live in [contracts/ui-contract.md](./contracts/ui-contract.md), [contracts/i18n-contract.md](./contracts/i18n-contract.md), [contracts/backup-contract.md](./contracts/backup-contract.md), [contracts/voice-debrief-contract.md](./contracts/voice-debrief-contract.md), and [contracts/testing-contract.md](./contracts/testing-contract.md).

## Prerequisites

```bash
pnpm install
```

No environment variables, no Google Cloud project, no model endpoint, and no network access are needed for the test suite. Every boundary is injected.

## Slice 1 — The shell loads one language and switches locale

1. Reset the UI stores. Seed `settings.activeTargetLang = 'de-DE'` and `settings.uiLocale = 'es'`.
2. Render `AppShell` with a fake Drive port and a fresh i18n instance.
3. Assert the Spanish navigation labels, the Written Studio default view, and one load for `de-DE`.
4. Switch the interface to English.
5. Switch the target to `fr-FR`.

Expected:
- Exactly one Drive-boundary load for `de-DE`, even under StrictMode.
- The interface labels change to English without a reload.
- The target reloads once for `fr-FR`; the German thread is cleared.
- The settings store persists `fr-FR` after a successful load.
- A persisted code such as `bad/code` falls back to `en-US` and shows `app.notices.invalidLanguage`.

```bash
pnpm test:run -- src/test/components/AppShell.test.tsx
```

## Slice 2 — The sync badge reflects pending work and connection state

1. Render the top bar with no session, then with a session and `syncStatus: 'saved'`.
2. Set `isDirty: true` without changing `syncStatus`.
3. Set `errorKey: 'drive.errors.network'`.

Expected:
- No session → `offline`, connect button enabled.
- Saved and clean → `saved`.
- Saved and dirty → `syncing`, not `saved`.
- Error key → `error` with the translated banner.
- Missing `googleClientId` → connect makes zero token requests and opens Settings.

```bash
pnpm test:run -- src/test/components/TopBar.test.tsx
```

## Slice 3 — A Written Studio turn applies corrections and memory updates once

1. Load a memory with `register: 'casual'`, `domain_context: 'software engineering'`, `strictness: 'balanced'`.
2. Stub the model to return one correction per tier and a `memory_updates` payload with two items.
3. Type a message and send.

Expected:
- The prompt contains the target language and the three pedagogy values.
- The learner turn appears once; the composer clears.
- The compa reply renders; three tier cards appear in grammar → naturalness → domain precision order.
- `applyTurnUpdates` is called once with both payload items.
- An empty corrections array shows `studio.corrections.empty`.
- A 401 shows `llm.errors.auth` and the Settings action.
- A 429 shows `llm.errors.rateLimit` and Retry.
- Retry resends the same learner turn and does not append a duplicate.
- Switching the target language while the request is in flight discards the result.

```bash
pnpm test:run -- src/test/components/WrittenStudioView.test.tsx
```

## Slice 4 — Voice Bridge copies the prompt and previews a debrief

1. Load a memory and render Voice Bridge.
2. Copy with a recording clipboard; advance fake timers by 2,000 ms.
3. Paste a transcript, analyze with a stubbed `MemoryUpdates`, review, and apply.

Expected:
- The preview equals `buildVoiceBridgePrompt(memory)`.
- Copy calls the port once; the success label resets after 2 s.
- A failing clipboard shows `voice.copy.error`; the prompt remains selectable.
- Analyze is disabled for an empty transcript.
- The preview lists errors and collocations; Apply calls `applyTurnUpdates` once and clears the transcript.
- Empty arrays show `voice.debrief.noSuggestions`.
- A language switch discards an in-flight extraction.

```bash
pnpm test:run -- src/test/components/VoiceBridgeView.test.tsx
```

## Slice 5 — The wiki sorts, curates, exports, and imports safely

1. Load a memory with ledger occurrences `2`, `7`, `7` and two collocations.
2. Mark one resolved, reactivate it, delete another with confirmation.
3. Export with a recording download port.
4. Import `{}`, a foreign-language backup, and a valid backup.

Expected:
- Order is occurrences descending, `last_seen` descending, `id` ascending.
- Mark mastered changes only the status and schedules one save.
- Delete requires confirmation and removes one entry.
- Export calls the port with `compai_memory_de-DE.json` and exactly six fields.
- `{}` is rejected as invalid; no memory change.
- A foreign-language backup is rejected as a mismatch; no memory change.
- A valid backup shows the confirmation; on apply, the learning payload is replaced and `language_config` is preserved.
- A backup with only `repaired_field`/`dropped_entries` shows the repaired notice.
- Import after a failed load persists through discovery when a session exists.

```bash
pnpm test:run -- src/test/components/SecondBrainWikiView.test.tsx src/test/memoryBackup.test.ts
```

## Slice 6 — Settings saves locally and never leaks the key

1. Enter an `https://` base URL, model, timeout, API key, and Google client id.
2. Save. Read `localStorage.getItem('compai_settings_v1')`.
3. Reload a fresh settings store.
4. Enter `http://example.com` and `timeoutMs: 0`.

Expected:
- The raw payload contains the base URL, model, timeout, and client id.
- The raw payload contains neither the API key nor any token.
- After reload the API key field is empty.
- `http://example.com` shows `settings.errors.protocol`; the store is unchanged.
- `timeoutMs: 0` shows `settings.errors.timeout`; the store is unchanged.
- Saving makes zero model or Drive requests.

```bash
pnpm test:run -- src/test/components/SettingsView.test.tsx
```

## Slice 7 — i18n parity and no hardcoded copy

```bash
pnpm test:run -- src/test/localeParity.test.ts src/test/i18n-types.test.ts src/test/noLiteralAudit.test.ts
```

Expected:
- `es.json` and `en.json` have the same leaf set, placeholders, and non-empty strings.
- `LOCALE_KEYS` is derived from `en.json`; no hardcoded length pin remains.
- `noLiteralAudit` finds no shipped sentence in `src/components/`, `src/services/`, or `src/store/`.

## Slice 8 — Full gate

```bash
pnpm test:run
pnpm tsc --noEmit
pnpm oxlint
```

Expected: all three exit `0`.

## Manual smoke test

```bash
pnpm dev
```

1. Open the app with an empty `localStorage`.
2. Confirm the shell renders in Spanish, the default target is `en-US`, and the Written Studio is active.
3. Switch to English; switch target to `fr-FR`; confirm the thread clears.
4. Enter Settings, save a fake `https://` endpoint/model, and return to Studio.
5. Confirm sending without a key shows the advisory with a Settings shortcut and still allows a keyless request.
6. Connect Drive with a valid client id; confirm the badge moves through `syncing` to `saved`.
7. Copy the Voice prompt and confirm the success label.
8. Export the French backup; re-import it; confirm the ledger is unchanged.
9. Set a very long transcript and confirm the soft warning appears.
10. Resize to 375 px and confirm tabs and primary actions remain reachable.
