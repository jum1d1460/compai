# Tasks: Voice Prompt Target-Language Isolation

## Gate 1 — Specification

- [x] Write `spec.md` with Given/When/Then acceptance criteria and FR-101..FR-110.
- [x] Write `plan.md` with the language-pack design, affected files, and risks.
- [x] Cold-audit: no hidden assumptions, explicit fallback, explicit empty states, no UI strings added.

## Gate 2 — RED

- [x] Replace the voice-bridge test blocks in `src/test/promptBuilder.test.ts` with target-language isolation expectations.
- [x] Add `en-US` tests: no Spanish content, accent directive, opening directive, localized recommendation, English debrief block.
- [x] Add `de-DE`, `fr-FR`, `zh-CN` tests: localized titles/instructions, native accent name, no native-language tokens.
- [x] Add determinism, non-mutation, vendor-free, placeholder-free, empty-state, RTL, and fallback tests.
- [x] Update `quickstart.test.ts` voice assertions.
- [x] Update `VoiceSessionCard.test.tsx` and `HomeSessionView.test.tsx` recommendation heading expectations.
- [x] Run `pnpm test:run` and confirm the new tests fail for the expected missing behavior.

## Gate 3 — GREEN

- [x] Create `src/services/voicePromptPacks.ts` with `en`, `de`, `fr`, `zh`, `es` packs and the English fallback.
- [x] Rework `buildVoiceBridgePrompt` to use the pack, omit native-language content, render the recommendation structurally, and append the debrief block.
- [x] Add `envDir: false` to `vitest.config.ts` to isolate tests from a local `.env`.
- [x] Regenerate the voice snapshot.
- [x] Run `pnpm test:run` until 100% green.

## Gate 4 — REFACTOR & VERIFICATION

- [x] Remove duplication inside the pack renderers; enforce strict types (no `any`).
- [x] Confirm no unresolved placeholders or vendor names.
- [x] Run `pnpm test:run`.
- [x] Run `pnpm tsc --noEmit`.
- [x] Run `pnpm oxlint`.
- [x] Run `pnpm build`.
- [ ] Commit: `fix(prompt): enforce strict target-language phonetic isolation in voice bridge prompt`.
- [ ] Push `origin main`.
