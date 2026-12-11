# Implementation Plan: Voice Prompt Target-Language Isolation

## Technical Approach

Replace the English-only voice-bridge rendering with a pure language-pack layer.

1. **New pure module** `src/services/voicePromptPacks.ts`
   - `VoicePromptPack` holds section titles, instruction templates, enum labels, empty states, accent selection, recommendation renderers, and the debrief template.
   - `resolveVoicePromptPack(code)` selects a pack by the target language base (`en`, `de`, `fr`, `zh`, `es`) and falls back to `en` for unsupported bases.
   - `formatVoiceTemplate(template, values)` resolves `{name}` placeholders without touching JSON braces.
   - The module has no I/O, clocks, randomness, React, or vendor references.

2. **Rework** `buildVoiceBridgePrompt(memory, recommendation?)` in `src/services/promptBuilder.ts`
   - Resolve the pack from `memory.language_config.target_language.code`.
   - Emit sections in this order:
     `accent` → `opening` → `role` → `language` → `profile` → `pedagogy` → `errors` → optional `recommendation` → `pacing` → `correction` → `prosody` → `portability` → `debrief`.
   - Render only target-language data. Omit native language, native explanations, and collocations.
   - Render recommendation kind/pattern/correction/topic/domain locally, not `promptInstruction`.
   - Render exactly one `DEBRIEF_START` / `DEBRIEF_END` block in the final section.
   - Leave `buildWrittenStudioPrompt`, `buildVoiceDebriefPrompt`, and `renderContextSections` unchanged.

3. **Test isolation fix** `vitest.config.ts`
   - Set `envDir: false` so a local `.env` cannot leak VITE secrets/defaults into unit tests. This removes the pre-existing `useSettingsStore` / `SettingsView` failures without touching production code.

## Affected Files

| File | Change |
| --- | --- |
| `src/services/voicePromptPacks.ts` | New language packs and resolver. |
| `src/services/promptBuilder.ts` | New voice-bridge rendering path; shared written path untouched. |
| `src/test/promptBuilder.test.ts` | Rewrite voice-bridge blocks; add en/de/fr/zh isolation and debrief tests. |
| `src/test/quickstart.test.ts` | Update voice-prompt header count and remove the obsolete "no JSON" assertion. |
| `src/test/components/VoiceSessionCard.test.tsx` | Update expected localized recommendation heading. |
| `src/test/components/HomeSessionView.test.tsx` | Update expected localized recommendation heading. |
| `src/test/__snapshots__/promptBuilder.test.ts.snap` | Regenerate the voice snapshot. |
| `vitest.config.ts` | Isolate tests from `.env`. |

## State and Data Flow

`CompAIMemory.language_config.target_language`
→ `resolveVoicePromptPack(code)`
→ pack templates + localized enum labels
→ `buildVoiceBridgePrompt`
→ plain-text voice prompt
→ clipboard / live preview / external voice tool.

`SessionRecommendation`
→ kind-specific localized renderer
→ recommendation section inside the voice prompt.

## i18n Keys

No new UI locale keys are required. The prompt is an external plain-text artifact and is not rendered as interface copy. Existing UI labels for the prompt preview and copy button remain unchanged.

## Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Unsupported target code gets an English pack. | Documented fallback; native-language exclusion and target accent naming still apply. |
| Large translation surface drifts from tests. | Tests pin en/de/fr/zh titles, accents, and absence of native-language tokens. |
| Debrief block introduces JSON into the voice prompt. | The spec explicitly replaces the old "no JSON" rule; the block is the only structured output and only at session close. |
| Existing snapshots/component tests break. | Update expectations deliberately as part of the feature. |
| Recommendation `promptInstruction` no longer appears. | The voice prompt renders the recommendation structurally in the target language; recommenders remain unchanged for other consumers. |
