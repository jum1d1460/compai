# Feature Specification: Voice-First Daily Home, Passive Header & Smart Session Recommender

**Feature Branch**: `008-voice-first-daily-home`

**Created**: 2026-12-11

**Status**: Draft

**Input** (verbatim, non-normative): "Transforma CompAI en una aplicación directa, minimalista y enfocada al flujo real de voz con Gemini Live. (1) Cabecera Pasiva (`TopBar.tsx`): Logo a la izquierda; indicador pasivo del idioma objetivo activo y del estado de Google Drive (`synced` / `syncing` / `offline` / `error`), sin desplegable ni botón OAuth; botón hamburguesa a la derecha. Mueve el selector de idioma objetivo, el botón de conectar/desconectar Drive, el selector de idioma de interfaz y los controles de pedagogía fuera de la portada y de la cabecera, dentro de `MobileNavDrawer` y `SettingsView`. (2) Recomendador Diario Inteligente (`src/services/sessionRecommender.ts`, función pura): recomendación concreta para la sesión de hoy basada en los errores activos más frecuentes, la continuidad de las últimas sesiones y el `domain_context`; permite alternar/refrescar sugerencias y se inyecta en `buildVoiceBridgePrompt`. (3) Portada Directa en 2 Filas (`HomeSessionView.tsx`): fila superior con calendario compacto; fila central en 2 columnas (`lg:grid-cols-2`) con la sesión Gemini Live (recomendación, prompt completo, botón primario 'Copiar prompt' con confirmación) y el resultado de la sesión (pegar transcripción, 'Analizar y guardar sesión' que actualiza `error_ledger`, `collocations` y la sesión del día en Drive); fila inferior con chat escrito secundario sin controles de pedagogía. (4) Paridad i18n al 100 % en `es.json` y `en.json`, cero textos hardcodeados en JSX."

The quoted Input is recorded verbatim and is non-normative. Normative behaviour is defined by the Functional Requirements, Acceptance Scenarios, and Data Contracts below.

## Problem Statement

CompAI already opens on today's session and can compile a portable voice prompt, but the home surface still behaves like a written-first studio: the header owns a language picker and a Drive connection action, pedagogical controls sit next to the conversation, and the voice workflow is a separate destination that the learner must remember to visit. Nothing on the home screen tells the learner what to practise today, and the round trip from a live Gemini conversation back into the Second Brain requires replaying the same transcript through a generic debrief panel.

The result is friction at both ends of the real loop: deciding what to say before the call, and turning what was said into durable learning after it. This feature makes the voice loop the protagonist of the home screen while keeping the existing written studio as a quiet secondary surface.

## Goals & Non-Goals

**Goals**

- Make the home screen answer one question in the first viewport: "What do I practise today, and where do I paste the prompt?"
- Keep the header strictly informational: identity, active target language, Drive state, menu.
- Move every configuration and pedagogy control where it belongs: language and interface locale into the drawer, Drive connection and pedagogy into Settings.
- Produce a deterministic, explainable daily recommendation from the learner's own memory and let the learner rotate suggestions.
- Compile a single copy-ready voice prompt that contains the Voice Bridge instructions, the Second Brain priorities, and today's recommendation.
- Turn a pasted Gemini transcript into one saved session plus updated errors and collocations in a single action.
- Preserve the written studio as a secondary practice surface on the same screen, without pedagogy controls.
- Keep both dictionaries at 100 % parity and every visible or accessible string translated.

**Non-Goals**

- Talking to Gemini Live or any voice provider directly, streaming audio, or embedding a microphone.
- Changing the Voice Bridge destination's UI or its debrief flow; only its compiled prompt gains the shared recommendation section.
- Changing the Google Drive file contract, the memory schema, or the LLM endpoint contract.
- Showing the last-sync timestamp in the header; the passive header shows state only.
- Automatic scheduling, notifications, push messages, or cron-like daily prompts.
- A recommendation model, embeddings, or network call: the recommender is a pure function over the loaded memory.
- New navigation destinations, URL routing, or deep links.
- Retrofitting historical translations or rewriting stored session content.
- Deleting, exporting, or pruning sessions, errors, or collocations.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read the state without touching configuration (Priority: P1)

A learner opens CompAI on a phone or desktop and sees a calm header: the CompAI mark on the left, a passive badge with the active target language, a passive Drive state badge, and a menu button on the right. Nothing in the header opens a selector, starts OAuth, or competes with the daily practice surface. When the learner wants to change something, the drawer and Settings hold every control.

**Why this priority**: The header is visible on every screen. Removing configuration actions from it is the precondition for a direct, voice-first home.

**Independent Test**: Render the header with a connected and a disconnected memory and assert that it exposes exactly one menu button, one passive language badge, one passive Drive status, no `<select>`, no connect button, and no settings shortcut.

**Acceptance Scenarios**:

1. **US1-1**: **Given** a loaded target language and any Drive state, **When** the header renders, **Then** it shows the CompAI mark, the translated application name, a passive target-language badge with the active language label, a passive Drive status badge, and the menu button, in that reading order, and no other interactive control besides the menu button.
2. **US1-2**: **Given** the header, **When** the learner inspects it, **Then** there is no target-language `<select>`, no custom-language input, no Connect Drive button, no disconnect action, no Settings shortcut, and no interface-locale selector.
3. **US1-3**: **Given** any Drive state among idle, syncing, saved, offline, and error, **When** the header renders, **Then** the Drive badge shows the translated state text and icon; the error state also exposes its translated error key as secondary text, and no action is offered from the header.
4. **US1-4**: **Given** the header at 320 CSS pixels, **When** it renders, **Then** it never scrolls horizontally, the application name may hide, the language and Drive badges stay readable or collapse to icon-only with accessible names, and the menu button keeps a 44 by 44 CSS pixel target.
5. **US1-5**: **Given** the drawer is open, **When** the learner inspects it, **Then** it contains the target-language picker (preset and custom codes with the shipped validation), the interface-language selector, and the Drive connection control.
6. **US1-6**: **Given** the Settings view, **When** it renders with a loaded memory, **Then** it contains the target-language picker, the interface-language selector, the Drive connect/disconnect control, and the pedagogy controls for register, domain context, and strictness.
7. **US1-7**: **Given** today's session, **When** it renders, **Then** no pedagogy control (register, domain, strictness) is rendered on the home surface.

---

### User Story 2 - Know what to practise today (Priority: P1)

A learner opens the home screen and sees one concrete suggestion for today's voice session. The suggestion is built from the errors that keep recurring, the topic of the last practised session, or the configured professional domain. If the suggestion does not fit the learner's mood, one activation rotates to another suggestion without leaving the page.

**Why this priority**: The recommendation is what turns a generic voice prompt into a plan and gives the learner a reason to start.

**Independent Test**: Load a memory with three active errors, one older session, and a domain context; assert that the recommender returns deterministic suggestions covering error focus, continuity, and domain focus, that rotation cycles through all of them and wraps, and that a minimal memory returns a fresh-start suggestion.

**Acceptance Scenarios**:

1. **US2-1**: **Given** a memory with active errors, **When** the recommender runs, **Then** the most frequent active error is the first suggestion and the suggestion names both the stored pattern and its stored correction.
2. **US2-2**: **Given** active errors with equal occurrences, **When** the recommender runs, **Then** the ordering is deterministic and follows the shipped ledger priority (most recent `last_seen`, then identifier).
3. **US2-3**: **Given** at least one stored session, **When** the recommender runs, **Then** it produces one continuity suggestion derived from the latest session's most recent learner turn, and the suggestion is stable across repeated calls.
4. **US2-4**: **Given** a non-empty `domain_context`, **When** the recommender runs, **Then** it produces one domain suggestion that quotes the configured domain.
5. **US2-5**: **Given** a memory with no active errors, no sessions, and no domain, **When** the recommender runs, **Then** it produces exactly one fresh-start suggestion and never throws.
6. **US2-6**: **Given** the home recommendation card, **When** the learner activates the refresh action, **Then** the displayed suggestion advances to the next available suggestion, wraps after the last one, and the compiled voice prompt immediately reflects the new suggestion.
7. **US2-7**: **Given** a suggestion and a loaded memory, **When** `buildVoiceBridgePrompt` is called with that suggestion, **Then** the returned prompt contains the existing Voice Bridge sections plus one recommendation section that includes the suggestion's concrete instruction and its anchor (error pattern, continuity topic, or domain).
8. **US2-8**: **Given** `buildVoiceBridgePrompt` is called without a suggestion, **When** it renders, **Then** its output remains byte-identical to the shipped prompt, for backward compatibility.
9. **US2-9**: **Given** the same memory and rotation index, **When** the recommender runs twice, **Then** it returns deeply equal values and does not mutate the memory.

---

### User Story 3 - Copy the prompt and leave for Gemini Live (Priority: P1)

The centre of the home screen is a two-column surface. On the left, the learner sees today's recommendation and the complete prompt, and one prominent button copies it with immediate confirmation. On the right, an empty field waits for the transcript they will bring back from Gemini Live.

**Why this priority**: This is the core loop. Everything else on the page is secondary to "copy prompt, talk, come back".

**Independent Test**: Render the home view on a wide and a narrow viewport, assert the calendar precedes the two columns, the columns are side by side at `lg` and stacked below, copy the prompt, and assert the clipboard payload equals the compiled prompt and the confirmation is visible.

**Acceptance Scenarios**:

1. **US3-1**: **Given** today's session, **When** the home renders, **Then** the first content region after the page heading is the compact session calendar, and selecting a past day still opens the read-only review.
2. **US3-2**: **Given** a wide viewport, **When** the central region renders, **Then** the voice-session card and the session-result card sit in two columns (`lg:grid-cols-2`); below `lg` they stack with the voice card first.
3. **US3-3**: **Given** the voice-session card, **When** it renders, **Then** it shows the recommendation label and text, a refresh action, the complete compiled voice prompt in a readable, scrollable region, and one primary Copy prompt button.
4. **US3-4**: **Given** the Copy prompt button, **When** the learner activates it, **Then** the exact compiled prompt is written to the clipboard and the button shows a translated success confirmation with a check icon for a bounded interval.
5. **US3-5**: **Given** the clipboard write fails, **When** the copy completes, **Then** a translated failure message appears, the prompt remains selectable, and no false success is shown.
6. **US3-6**: **Given** the learner changes the target language, **When** the new memory loads, **Then** the home resets to today, the calendar reopens on today, and the recommendation and prompt rebuild for the new language.
7. **US3-7**: **Given** the learner refreshes the suggestion, **When** the card updates, **Then** the visible recommendation and the copyable prompt change together and the clipboard remains idle until the learner copies again.

---

### User Story 4 - Bring the voice session back (Priority: P1)

After talking with Gemini Live, the learner returns to CompAI and pastes the transcript or final summary into the right-hand box. One activation analyzes it with the configured model, updates the error ledger and collocations, and saves the transcript as part of today's session so it appears in the calendar and reaches Google Drive through the existing sync path.

**Why this priority**: Without this step the recommendation loop has no memory and the calendar stays incomplete.

**Independent Test**: Paste a transcript with a stubbed model response, activate Analyze and save session, and assert the lexicon updates, one learner turn is appended to today's session, the textarea clears, the success status appears, and a second activation with no text does nothing.

**Acceptance Scenarios**:

1. **US4-1**: **Given** a non-empty transcript and a complete model configuration, **When** the learner activates Analyze and save session, **Then** the configured model is called with the voice debrief prompt and the transcript, the returned errors and collocations are merged into the Second Brain, and exactly one learner turn containing the trimmed transcript is appended to today's session.
2. **US4-2**: **Given** a successful analysis, **When** it completes, **Then** the transcript field clears, a translated success status is announced, and the calendar still marks today.
3. **US4-3**: **Given** an analysis that returns zero new errors and zero collocations, **When** it completes, **Then** the transcript is still saved to today's session and the translated success status is shown.
4. **US4-4**: **Given** an empty or whitespace-only transcript, **When** the learner activates the action, **Then** no model call is made, no session is written, and a translated prompt to paste a transcript is shown.
5. **US4-5**: **Given** an incomplete model configuration, **When** the learner activates the action, **Then** no model call is made and a translated configuration notice offers a translated link to Settings.
6. **US4-6**: **Given** a missing API key, **When** the learner activates the action, **Then** the translated API-key advisory is shown and the request may still proceed as shipped.
7. **US4-7**: **Given** a model failure, **When** the request rejects, **Then** the typed error is shown with retry and Settings actions, the transcript stays in the field, and nothing is written to memory.
8. **US4-8**: **Given** a successful save with Drive connected, **When** the store commits, **Then** the session is written through the existing per-language cache and debounced Drive save, and no new file or schema field is introduced.
9. **US4-9**: **Given** a stored session containing a voice transcript turn (for example, yesterday's), **When** the learner selects that past day, **Then** the saved voice transcript appears in the read-only thread. A transcript saved today is immediately confirmed by the success status and appears in review on a later day.
10. **US4-10**: **Given** the recommendation card and the result card, **When** the learner is in review mode, **Then** neither action card is offered and the main area shows only the past session.

---

### User Story 5 - Keep writing, quietly (Priority: P2)

Below the voice loop, a clean written-practice surface lets the learner send a quick message to CompAI. It keeps the existing thread, corrections, and composer, but it no longer exposes pedagogy controls on the home screen.

**Why this priority**: The written studio remains useful, but it must not compete with the voice-first hierarchy.

**Independent Test**: Scroll to the bottom region, send a written message with a stubbed model, and assert the reply and corrections render while no register, domain, or strictness control exists anywhere on the home page.

**Acceptance Scenarios**:

1. **US5-1**: **Given** today's home, **When** it renders, **Then** the written region appears after the two-column voice/result region and carries a secondary heading.
2. **US5-2**: **Given** the written region, **When** the learner sends a message, **Then** the shipped thread, correction tiers, error banner, and composer behaviour are preserved and the turn is appended to today's session as before.
3. **US5-3**: **Given** the home page, **When** the learner searches for pedagogy controls, **Then** none are rendered; the only controls are the calendar, the recommendation refresh, the copy action, the result analysis, and the written composer.
4. **US5-4**: **Given** the composer is empty and nothing was sent, **When** the page unloads, **Then** no session is created.

---

### User Story 6 - Read everything in the chosen language (Priority: P1)

A Spanish-speaking and an English-speaking learner use every new surface. All headings, labels, placeholders, buttons, status messages, recommendation copy, empty states, and accessible names come from the dictionaries. Neither dictionary has a missing or extra key.

**Why this priority**: This feature adds the largest amount of new copy since the shell; hardcoded text would break the product's core i18n rule.

**Independent Test**: Switch the interface locale across the header, drawer, Settings, home recommendation, prompt card, result card, and review mode; assert no interface string stays in the previous locale, and run the existing key-parity and placeholder-parity checks.

**Acceptance Scenarios**:

1. **US6-1**: **Given** the interface is Spanish, **When** every new surface renders, **Then** all interface-owned strings resolve to Spanish dictionary entries.
2. **US6-2**: **Given** the interface is English, **When** the same surfaces render, **Then** all interface-owned strings resolve to English dictionary entries while learner, model, and prompt content is shown unchanged.
3. **US6-3**: **Given** both dictionaries, **When** their leaves and placeholders are compared, **Then** the key sets and each key's placeholder set are identical.
4. **US6-4**: **Given** any new component, **When** it renders text or an accessible name, **Then** the text comes from `t('...')` or from stored learner/model data, and no interface literal is embedded in JSX.
5. **US6-5**: **Given** a recommendation with a category, **When** it renders, **Then** the category label is translated through the existing category dictionary.

---

### Edge Cases

- **New memory with no errors, sessions, or domain**: the recommender returns one fresh-start suggestion; the prompt still compiles and the copy action works.
- **All errors resolved**: resolved entries never produce a recommendation; the recommender falls through to continuity, then domain, then fresh start.
- **Empty or whitespace domain**: treated as absent; no domain suggestion and no empty quotation marks.
- **Continuity text is very long or multi-line**: the recommender collapses whitespace and truncates deterministically before it reaches the UI or the prompt.
- **Rotation at the last suggestion**: refresh wraps to the first suggestion; a single-suggestion memory keeps showing that suggestion.
- **Refresh while a recommendation has no alternatives**: the button remains usable but the content is unchanged; no error is shown.
- **Copy failure (permissions, insecure context)**: translated failure, no success state, prompt remains readable and selectable.
- **Paste and analyze with no model configuration**: translated configuration notice, transcript preserved, Settings action available.
- **Analysis failure**: transcript preserved, nothing written, retry and Settings actions available.
- **Analysis returns no new learning**: transcript still saved, success status shown, ledger unchanged.
- **Pasting an enormous transcript**: the existing long-note warning behaviour remains and the model may reject it; the failure path keeps the transcript.
- **Reviewing a past day**: action cards disappear; the calendar, read-only thread, and return-to-today action remain.
- **Target-language change while reviewing**: resets to today in the new language; no previous-language session or recommendation leaks.
- **Target-language change while an analysis is in flight**: the late completion is discarded and MUST NOT merge errors, collocations, or a session turn into the newly loaded language.
- **Drive disconnected**: the header shows the offline state, the result save still updates the local cache, and the drawer/Settings offer Connect.
- **Drive error**: the header shows the error state passively; recovery happens from the drawer or Settings, never from the header.
- **Drawer open while changing the target language**: the memory loads once, the drawer closes after the destination logic, and the home rebuilds for the new language.

## Requirements *(mandatory)*

### Current System Baseline

This feature reuses, without changing their contracts:

- The shipped `SyncBadge`, `deriveSyncBadge`, and the Drive states.
- The shipped language presets, custom-code validation, and per-language memory loading.
- The shipped `buildVoiceBridgePrompt` context sections, `buildVoiceDebriefPrompt`, and `buildWrittenStudioPrompt`.
- The shipped `useStudioTurn`, conversation thread, correction cards, composer, and session append action.
- The shipped `SessionCalendar`, review mode, and read-only thread.
- The shipped memory schema, cache, Drive file, backup, and sync paths.
- The shipped UI locale ownership in the settings store.

### Functional Requirements

#### Passive Header

- **FR-001**: The header MUST show only the CompAI mark, the translated application name, a passive target-language badge, a passive Drive status badge, and the menu button. The last-sync timestamp MUST NOT render in the header.
- **FR-002**: The header MUST NOT expose a target-language selector, a custom-language input, a Connect Drive button, a disconnect action, a Settings shortcut, or an interface-locale selector.
- **FR-002a**: The passive Drive badge MUST suppress secondary notice text (local-mode/cache-fallback); it MAY show the translated error key as secondary text when the state is error.
- **FR-003**: The target-language badge MUST show the active target language label resolved from the shipped presets, falling back to the language code for custom codes, and MUST NOT be interactive.
- **FR-004**: The Drive badge MUST reuse the shipped sync model and reflect the five shipped states; it MUST NOT offer actions.
- **FR-005**: The menu button MUST open the drawer, expose `aria-expanded`, keep a 44 by 44 CSS pixel target, and remain the only interactive header control.
- **FR-006**: At 320 CSS pixels the header MUST NOT scroll horizontally; the name MAY hide and badges MAY collapse to icons with accessible names.

#### Configuration Relocation

- **FR-007**: The drawer MUST contain the target-language picker, the interface-language selector, and a Drive connection control that offers Connect when disconnected and Disconnect when connected.
- **FR-008**: The target-language picker MUST preserve the shipped preset list, custom-code entry, validation message, and one-memory-load-per-change behaviour. From the drawer, an accepted change returns to today; from Settings, the view remains Settings while the new memory loads.
- **FR-009**: Settings MUST contain the target-language picker, the interface-language selector, the Drive connection control, and the pedagogy controls for register, domain context, and strictness.
- **FR-010**: Pedagogy controls MUST NOT render on the home surface. Changing register, domain, or strictness from Settings MUST write through the existing pedagogy update action and MUST NOT write on mere render.
- **FR-011**: Connecting Drive MUST still start from a direct learner activation; when the Google Client ID is missing, the translated requirement message MUST be shown and Settings MUST be offered.
- **FR-012**: Interface-language changes MUST continue to update i18next and the document language without writing to the Drive memory file.

#### Daily Recommendation Service

- **FR-013**: A pure service `src/services/sessionRecommender.ts` MUST produce today's recommendation from a `CompAIMemory` without network, storage, clocks, randomness, or mutation.
- **FR-014**: The service MUST produce suggestions from three sources: active errors ordered by the shipped ledger priority, continuity from the latest stored session's most recent learner turn, and the configured non-empty domain context.
- **FR-015**: The service MUST emit exactly one error-focus suggestion per eligible active entry, capped at the shipped `MAX_ACTIVE_ERRORS` value, then at most one continuity suggestion, then at most one domain suggestion. Error entries whose trimmed pattern or correction is empty MUST be skipped.
- **FR-016**: The service MUST expose a deterministic ordered list of suggestions and a selector that maps a rotation index to one suggestion, wrapping in both directions. A memory with no eligible source MUST produce exactly one fresh-start suggestion, so the list is never empty.
- **FR-017**: Each suggestion MUST carry a stable key (`error:<id>`, `continuity:<date>`, `domain`, or `fresh-start`), a kind among error focus, continuity, domain focus, and fresh start, the data needed to render it (category, pattern, correction, topic, or domain), and one English instruction line intended only for the voice prompt.
- **FR-018**: Continuity MUST use the session with the greatest `date` that contains at least one learner turn; if the latest session has no learner turn, the service walks back to the next latest. The chosen turn's text MUST collapse every run of whitespace to one space, trim it, and truncate at 120 characters with a trailing `…` when longer.
- **FR-019**: `buildVoiceBridgePrompt` MUST accept an optional recommendation and, when present, add exactly one `## Today's recommendation` section containing the instruction and one anchor line. When absent, the compiled prompt MUST remain byte-identical to the shipped output.
- **FR-020**: The recommendation rotation index MUST live above the page components, MUST be shared by the home and the Voice Bridge destination, MUST reset to zero on target-language change, and MUST never be persisted to storage or Drive.
- **FR-021**: The home recommendation card MUST let the learner rotate suggestions with one activation and MUST rebuild the copyable prompt from the same shared suggestion.

#### Voice-First Home Layout

- **FR-022**: The home MUST render three ordered regions: a compact calendar, a central two-column region, and a secondary written region.
- **FR-023**: The central region MUST use two columns at the `lg` breakpoint and stack with the voice-session card first below it.
- **FR-024**: The voice-session card MUST show the recommendation label and text, a refresh action, the complete compiled prompt in a readable scrollable region, and one primary Copy prompt action.
- **FR-025**: Activating Copy prompt MUST write the exact compiled prompt to the clipboard and show a translated success confirmation with an immediate visual state for 2000 milliseconds; failure MUST show a translated failure message and no success state.
- **FR-026**: The session-result card MUST show a labelled transcript field and an Analyze and save session action, disabled while a request is in flight with a translated in-flight label and live announcement.
- **FR-027**: A successful analysis MUST merge new errors and collocations through the shipped update action, append exactly one learner turn with the trimmed transcript to today's session through the shipped append action, clear the field, and announce a translated success status. This success path applies even when both update arrays are empty.
- **FR-028**: An empty transcript MUST make no model call, write nothing, and show a translated "paste a transcript" prompt.
- **FR-029**: A missing or invalid model configuration MUST make no model call and show the shipped translated configuration notice with a Settings action.
- **FR-030**: A model failure MUST show the typed translated error with retry and Settings actions, preserve the transcript, and write nothing.
- **FR-031**: A second activation while a request is in flight MUST NOT start a parallel request or append a second turn. The transcript turn identifier MUST be `voice_` plus a UUID when available, with a random fallback, and MUST NOT be reused.
- **FR-032**: Selecting a past day MUST keep the calendar and show the read-only review in place of both action cards and the written region; the return-to-today action MUST restore the full home.
- **FR-033**: When the memory is not loaded, the home MUST show the shipped translated loading/empty state and MUST NOT render either action card.
- **FR-034**: When the written region renders in the voice-first layout, its composer MUST NOT autofocus on load; the voice loop owns the first viewport.
- **FR-035**: The written region MUST keep the shipped thread, composer, corrections, notices, and session append behaviour, and MUST carry a secondary heading below the voice cards.
- **FR-036**: No pedagogy control MAY render anywhere on the home surface.
- **FR-037**: Every new visible string, label, placeholder, status, recommendation template, empty state, and accessible name MUST resolve through `src/locales/es.json` and `src/locales/en.json`; no interface literal may be embedded in JSX.
- **FR-038**: Both dictionaries MUST keep identical key sets and identical placeholders per key, and the existing parity checks MUST cover the new keys.
- **FR-039**: Recommendation category labels MUST reuse the shipped `category.<name>` keys.
- **FR-040**: Learner, model, and prompt content MUST NOT be translated by the interface locale.

### Data Contracts

- **SessionRecommendation**
  - `key`: stable non-empty string identifying the suggestion variant.
  - `kind`: one of `error-focus`, `continuity`, `domain-focus`, `fresh-start`.
  - `category`: nullable `ErrorCategory`; required for error focus.
  - `pattern` / `correction`: nullable strings; both non-empty for error focus.
  - `topic`: nullable string; non-empty for continuity after trimming.
  - `domain`: nullable string; non-empty for domain focus.
  - `promptInstruction`: non-empty English plain-text instruction used only inside the voice prompt.
  - UI copy is never derived from this field: the card renders per-kind translated templates from the dictionaries and `category.<name>` for error focus.
- **Prompt anchors**
  - Error focus: `Anchor: recurring <category> error "<pattern>" → "<correction>".`
  - Continuity: `Anchor: recent topic "<topic>".`
  - Domain focus: `Anchor: configured domain "<domain>".`
  - Fresh start: `Anchor: open topic.`
  - Every anchor value MUST be trimmed and whitespace-collapsed; an entry whose anchor would be empty MUST be skipped or, for fresh start, use the fixed open-topic anchor.
- **Recommendation list**
  - Ordered: error focus suggestions first in ledger priority, then continuity, then domain focus, then fresh start when no other source exists.
  - No duplicate keys. No resolved error entries. No empty anchors.
- **Prompt integration**
  - `buildVoiceBridgePrompt(memory, recommendation?)` returns the shipped prompt plus one `## Today's recommendation` section when a recommendation is supplied; identical output when omitted.
- **Session result turn**
  - One `SessionTurn` with `role: 'learner'`, `content` equal to the trimmed transcript, and a collision-resistant identifier unique inside the session.

### Key Entities

- **SessionRecommendation**: One explainable suggestion for today's voice session, derived entirely from the loaded memory.
- **VoiceSessionCard**: The left column: recommendation, complete prompt, copy action.
- **SessionResultCard**: The right column: transcript field, analysis action, status.
- **WrittenPracticeRegion**: The secondary bottom region reusing the written studio without pedagogy.
- **PassiveHeader**: The informational header with no configuration actions.

## Alternatives Considered

- **Routing the recommendation through the model**: rejected. It adds latency and cost to the first screen and makes the suggestion non-deterministic and untestable; the memory already contains the signal.
- **Keeping the language picker in the header**: rejected. The badge communicates state; configuration belongs in the drawer and Settings per the brief.
- **A modal onboarding for the voice loop**: rejected. The home itself must be the instruction; an interruption would contradict the direct-first goal.
- **Reusing the debrief preview flow on the home**: rejected. The brief asks for one action that analyzes and saves; a preview adds a second decision between the learner and their record. The Voice Bridge destination keeps its preview flow unchanged.
- **Saving the transcript as two turns (learner plus compa)**: rejected. A Gemini transcript has no reliable role boundaries; one learner-authored practice turn preserves the text without inventing authorship.
- **A fourth navigation destination for "Voice"**: rejected. Voice is the home, not a destination; removing it from the centre would recreate the problem this feature solves.

## Risks & Mitigations

- **Recommendation feels repetitive**: mitigated by multiple sources, deterministic ordering, and a one-activation rotation; the learner is never forced to accept the first suggestion.
- **Prompt length grows**: mitigated by a bounded instruction and a single section; the prompt remains copy-ready and scrollable.
- **Transcript saved as a learner turn may look unusual in review**: accepted. The review thread labels it as the learner's practice record; no role is invented and the raw text is preserved.
- **Duplicate saves**: mitigated by clearing the field on success and ignoring empty submissions; double activation during flight is blocked.
- **Configuration discoverability**: mitigated by explicit Settings actions in both the configuration notices and the drawer/Settings controls.
- **Header becomes too sparse to communicate state**: mitigated by accessible names and secondary error text on the passive badges.
- **i18n drift across a large new surface**: mitigated by dictionary-first implementation and the existing parity, placeholder, and literal-audit tests.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the first viewport, a learner can identify today's recommendation and reach the Copy prompt action without opening a menu or a drawer.
- **SC-002**: Copying the prompt and returning to paste the transcript takes at most three activations (copy, paste, analyze) after the learner returns from the voice tool.
- **SC-003**: The header exposes exactly one interactive control and zero configuration controls at every viewport width.
- **SC-004**: The recommender returns identical output for identical input and terminates in under 5 milliseconds on a record with 200 errors and 200 sessions.
- **SC-005**: A successful analysis appends exactly one session turn, and no failed or empty analysis appends any.
- **SC-006**: The key-parity and placeholder-parity checks report zero differences and the literal audit reports zero embedded interface copy.
- **SC-007**: At 320 CSS pixels the header and home cause zero horizontal scrolling, and the two columns stack with the voice card first.
- **SC-008**: Every new control is operable by keyboard and exposes a translated accessible name.

## Assumptions

- The target language, memory schema, Drive file, sync path, cache, and backup format remain unchanged.
- The recommendation is advisory prompt content, not a new durable field; it is recomputed on render and never persisted.
- "Today" is the learner's injected local date already threaded through the shell.
- Prompt content stays English because it is consumed by a real-time voice model, not rendered as interface copy; only the surrounding UI is translated.
- The home recommendation uses the same suggestion that is injected into the prompt; refreshing one refreshes the other.
- The existing Voice Bridge destination continues to work and also injects a recommendation, so the two surfaces cannot disagree about today's plan.
- The written studio remains available on the home screen and through no other new entry point.
- `plan.md` MUST map components, stores, the pure service, the prompt integration, and every new translation key before implementation starts.
