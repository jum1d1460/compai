# Feature Specification: Voice Prompt Target-Language Isolation

**Feature Branch**: `009-voice-prompt-language-isolation`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Update `buildVoiceBridgePrompt` to stop Gemini Live from speaking with a Spanish accent when the target language is English (or another language): write the whole voice prompt exclusively in the target language, add an explicit native accent/pronunciation directive at the start, start with a natural greeting and the first recommendation-based question, and keep the closing `DEBRIEF_START` / `DEBRIEF_END` block in the target language."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Isolated voice prompt for an English target (Priority: P1)

A Spanish-speaking learner practises `en-US` with Gemini Live. The copied prompt must not contain Spanish instructions, Spanish labels, or Spanish error explanations, and it must demand authentic American English pronunciation so the voice model does not drift into a Spanish accent or code-switching.

**Why this priority**: The current prompt names the native language, includes native-language labels, and carries native-language collocation meanings. Those tokens make the voice model select the wrong language/accent.

**Independent Test**: Compile `buildVoiceBridgePrompt` for a memory with `native_language = es / Español` and `target_language = en-US / English (US)`; verify the output contains no native-language token, contains the explicit native-accent directive, and contains the closing block in English.

**Acceptance Scenarios**:

1. **Given** a memory with `native_language = { code: "es", label: "Español" }` and `target_language = { code: "en-US", label: "English (US)" }`, **When** `buildVoiceBridgePrompt(memory)` is called, **Then** the output contains none of `Español`, a native-language code/label/direction line, `native language` explanation instructions, or native-language collocation meanings.
2. **Given** the same `en-US` memory, **When** the prompt is compiled, **Then** the first section is an accent/language-lock directive that requires speaking exclusively in `English (US)` with an authentic General American English accent, native prosody/rhythm/contractions, and forbids non-target pronunciation and code-switching.
3. **Given** the same `en-US` memory, **When** the prompt is compiled, **Then** an opening directive requires an immediate natural greeting in `English (US)` followed by the first question based on today's recommendation.
4. **Given** the same `en-US` memory and a supplied recommendation, **When** the prompt is compiled, **Then** the recommendation section is rendered in English from the recommendation's structured fields and does not copy the English-only `promptInstruction` verbatim.
5. **Given** the same `en-US` memory, **When** the prompt is compiled, **Then** the final section contains `DEBRIEF_START` before `DEBRIEF_END`, the block instructions are English, the schema values are target-language values, and the block demands the same language/accent/voice.

---

### User Story 2 - Isolated voice prompt for other supported targets (Priority: P1)

A learner practises German, French, or Chinese. The whole voice prompt must be written in that target language, never in the Spanish native language, so Gemini Live speaks with that language's native accent.

**Why this priority**: A fix that only special-cases `en-US` would leave the same defect for every other target language and would violate the language-agnostic product constraint.

**Independent Test**: Compile the prompt for `de-DE`, `fr-FR`, and `zh-CN`. Verify each output uses that language's section titles and instructions, names an authentic native accent, contains no `Español` token, and ends with the localized debrief block.

**Acceptance Scenarios**:

1. **Given** a `de-DE` memory, **When** the prompt is compiled, **Then** all section titles and instructions are German, the accent directive names `Hochdeutsch`, and no English section title such as `Conversational pacing` appears.
2. **Given** a `fr-FR` memory, **When** the prompt is compiled, **Then** all section titles and instructions are French and the accent directive names `français métropolitain`.
3. **Given** a `zh-CN` memory, **When** the prompt is compiled, **Then** all section titles and instructions are Chinese and the accent directive names `标准普通话`.
4. **Given** any supported target, **When** the prompt is compiled, **Then** the output contains no `Español`, no native-language code/label, and no native-language explanation instruction.

---

### User Story 3 - Deterministic, portable, and complete prompt (Priority: P2)

A learner copies the prompt into any real-time voice tool. The prompt remains deterministic, standalone, free of vendor names, and complete even when the ledger, focus areas, domain, or recommendation are empty.

**Why this priority**: The prompt is an external artifact; regressions in determinism, portability, or empty-state handling would break the voice loop.

**Independent Test**: Compile the prompt twice for empty and populated records; verify byte-identical output, no vendor name, no unresolved placeholder, explicit empty states, and no mutation of the frozen memory.

**Acceptance Scenarios**:

1. **Given** any memory, **When** the prompt is compiled twice, **Then** both outputs are byte-identical.
2. **Given** an empty ledger, **When** the prompt is compiled, **Then** the error section states that no active errors are recorded in the target language.
3. **Given** empty focus areas or an empty domain, **When** the prompt is compiled, **Then** explicit target-language empty states appear.
4. **Given** an RTL target, **When** the prompt is compiled, **Then** the prosody/direction instruction respects right-to-left script direction in the target language.
5. **Given** an unsupported target code, **When** the prompt is compiled, **Then** the English directive pack is used as the documented fallback while still excluding native-language content and naming the target language.
6. **Given** any memory, **When** the prompt is compiled, **Then** it names no model vendor, contains no unresolved placeholder, and does not mutate the frozen record.

### Edge Cases

- Empty `error_ledger`: target-language explicit empty state.
- Empty `focus_areas`: target-language explicit empty state.
- Empty `domain_context`: target-language explicit empty state.
- No recommendation supplied: no recommendation section, byte-stable output.
- Recommendation kinds: `error-focus`, `continuity`, `domain-focus`, `fresh-start` all render localized instructions and anchors.
- `target_language.direction = rtl`: localized right-to-left instruction.
- Unsupported target code: English pack fallback; no native-language content.
- Target language base equals the native language base: the voice prompt must still contain no native-language reference; it simply names the target.
- Error patterns/corrections may be arbitrary data; the compiler must not add native-language prose around them.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-101**: `buildVoiceBridgePrompt` MUST emit 100% of its instructional text, section titles, labels, and empty states in the active `target_language`, using language packs for the supported bases `en`, `de`, `fr`, `zh`, and `es`, and the English pack as the documented fallback for other bases.
- **FR-102**: The voice prompt MUST NOT include the `native_language` code, label, or direction, any instruction to explain corrections in the native language, or any collocation meaning from the memory. Native-language tokens MUST NOT appear anywhere in the voice prompt.
- **FR-103**: The first section MUST be an explicit accent/language-lock directive that: speaks exclusively in the target language with an authentic native accent selected from `target_language.code`; requires native prosody, rhythm, stress, intonation, contractions, and connected speech; forbids non-target pronunciation/accent and code-switching; and requires every spoken word, including the closing block, to stay in the target language.
- **FR-104**: The second section MUST instruct the voice model to begin immediately with a natural greeting in the target language and the first question based on today's recommendation, without self-introduction, plan explanation, or waiting for the learner.
- **FR-105**: When a recommendation is supplied, exactly one recommendation section MUST render its instruction and anchor in the target language from `kind`, `category`, `pattern`, `correction`, `topic`, and `domain`; it MUST NOT copy `recommendation.promptInstruction` verbatim.
- **FR-106**: The final section MUST contain exactly one `DEBRIEF_START` ... `DEBRIEF_END` block whose instructions are in the target language, whose schema keys are the fixed `new_errors` / `suggested_collocations` contract, whose values are target-language values, and which demands the same language, accent, and voice as the conversation.
- **FR-107**: The voice prompt MUST keep the target-language sections: role, target language, learner profile, pedagogy, active error priorities, pacing, oral correction, prosody, and portability. It MUST NOT include the written correction policy or the written JSON response contract.
- **FR-108**: The compiler MUST remain pure and deterministic, MUST NOT mutate the input, MUST NOT name a model vendor, and MUST NOT emit unresolved placeholders.
- **FR-109**: Empty ledger, focus areas, and domain MUST produce explicit target-language empty states.
- **FR-110**: The voice prompt MUST NOT request written corrections during the conversation; only the final debrief block is structured.

### Key Entities

- **VoicePromptPack**: A deterministic language pack containing section titles, instruction templates, enum labels, empty states, accent selection, recommendation renderers, and the localized debrief template.
- **VoiceBridgePrompt**: The standalone, target-language-only system prompt copied into a real-time voice tool.
- **DebriefBlock**: The final `DEBRIEF_START` / `DEBRIEF_END` structured summary consumed later by the written analysis flow.

### Out of Scope

- Changing `buildWrittenStudioPrompt` or `buildVoiceDebriefPrompt`.
- Translating `SessionRecommendation.promptInstruction` at the recommender level; the voice prompt renders recommendation structure locally instead.
- Adding new language presets beyond the existing catalogue.
- Automatic detection of the language the voice model actually speaks.
- Changes to the review/apply UI beyond prompt text expectations.

## Success Criteria *(mandatory)*

- **SC-101**: For `en-US`, `de-DE`, `fr-FR`, and `zh-CN`, 100% of compiled section titles and instructions are in the target language in automated tests.
- **SC-102**: For every tested target, the compiled prompt contains zero `Español` / native-language code / native-language label / native-language explanation instructions.
- **SC-103**: The accent/language-lock directive is the first section in 100% of compiled prompts and names an authentic accent for the target code.
- **SC-104**: The prompt ends with exactly one `DEBRIEF_START` ... `DEBRIEF_END` block in the target language.
- **SC-105**: Repeated compilation is byte-identical and does not mutate the frozen memory.
- **SC-106**: `pnpm test:run`, `pnpm tsc --noEmit`, `pnpm oxlint`, and `pnpm build` exit with code 0.

## Assumptions

- The product's dedicated target languages are `en-US`, `de-DE`, `fr-FR`, and `zh-CN`; the pack set also includes Spanish (`es`) for completeness.
- Unsupported target bases use the English directive pack as a documented best-effort fallback; the accent directive still names the target label and the native-language exclusion remains absolute.
- Error category tokens remain the fixed memory enum values (`grammar`, `lexis`, `pronunciation`, `register`, `orthography`, `pragmatics`) because they are persisted data, not prose.
- The debrief JSON keys remain the fixed `new_errors` / `suggested_collocations` schema because they are machine tokens, not prose.
- This feature supersedes the Feature 002 assumption that voice prompt boilerplate is English and the Feature 008 requirement that the voice prompt embed `promptInstruction` verbatim.
