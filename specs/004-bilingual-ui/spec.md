# Feature Specification: CompAI Bilingual UI — Shell, Written Studio, Voice Bridge, Wiki & Settings

**Feature Branch**: `004-bilingual-ui`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Feature 004: CompAI Bilingual UI (Written Studio, Voice Bridge, Second Brain Wiki & Settings). Especifica la capa de presentación completa en React 19 + TypeScript strict + Tailwind CSS v4 conectada a `useMemoryStore`, `useSettingsStore`, `promptBuilder`, `llmClient` y `googleDrive`, cumpliendo el principio de CERO textos hardcodeados (100% vía `react-i18next` con `es.json` y `en.json`): (1) Shell y barra superior con selector de idioma objetivo (`en-US`, `de-DE`, `fr-FR`, `zh-CN` o personalizado), selector de idioma de interfaz (`es`/`en`) sincronizado con `i18next.changeLanguage()`, indicador reactivo de sincronización con Drive (`idle`, `syncing`, `saved`, `offline`, `error`) más conexión OAuth2, y navegación entre Written Studio, Voice Bridge, Second Brain Wiki y Settings; (2) Written Studio con ajuste pedagógico en vivo, hilo conversacional, compilación del prompt, llamada al cliente LLM, respuesta del compa, tarjetas de corrección por nivel (`grammar`, `naturalness`, `domain_precision`) con explicación en el idioma nativo y aplicación automática de `applyTurnUpdates`; (3) Voice Bridge con vista previa del system prompt portátil, copia al portapapeles y debrief de una transcripción de voz hacia el Second Brain; (4) Second Brain Wiki con `error_ledger` ordenado, marcado como dominado/eliminado, collocations y respaldo JSON validado con `validateAndMigrateMemory`; (5) Settings con formulario local de `llmConfig` y `googleClientId`; (6) paridad i18n al 100%. Incluye criterios Given/When/Then deterministas y casos límite: sin API key, error 401/429, cambio de idioma en mitad de sesión y `error_ledger` vacío."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un espacio de trabajo bilingüe, navegable y siempre traducido (Priority: P1)

A learner opens CompAI and immediately sees a workspace in their chosen interface language. They can switch the interface between Spanish and English without reloading, choose the language they are learning, move between the four work areas, and always see the current Drive synchronization state in the same interface language.

**Why this priority**: Every other view depends on this shell. If navigation, language selection, or the interface locale is broken or only partially translated, the learner cannot reach any learning feature and the zero-hardcoded-copy rule is visibly violated on the first screen.

**Independent Test**: Render the shell with a stubbed memory store and a Spanish interface, switch the interface to English, switch the target language from `de-DE` to `fr-FR`, and visit all four views; verify that every chrome string changes language, that exactly one memory load is triggered for `fr-FR`, and that zero German content remains visible.

**Acceptance Scenarios**:

1. **Given** no saved preferences, **When** the application opens, **Then** the interface locale is `es`, the default target language is `en-US`, the Written Studio view is active, and exactly one memory load is requested for `en-US`.
2. **Given** a saved target language `de-DE` and interface locale `en`, **When** the application opens, **Then** the interface renders in English, exactly one memory load is requested for `de-DE`, and no `en-US` load is requested.
3. **Given** the interface is in Spanish, **When** the learner selects English, **Then** `i18next.changeLanguage('en')` is invoked, the preference is persisted, every navigation label, tab label, tooltip, placeholder, and status badge re-renders in English, and the active target language and memory record are unchanged.
4. **Given** the active target language is `de-DE`, **When** the learner selects `fr-FR`, **Then** the preference is persisted, exactly one memory load is requested for `fr-FR`, and the Written Studio transcript is cleared before the first French turn can be sent.
5. **Given** the learner selects the custom-language option, **When** they enter `pt-BR` and confirm, **Then** one memory load is requested for `pt-BR` and the selector shows `pt-BR` as the active target.
6. **Given** the learner enters a custom code containing a slash, a space, a leading hyphen, or an empty string, **When** they confirm, **Then** no memory load is requested, the selector keeps its previous value, and a translated validation message (not a raw code) is shown.
7. **Given** the learner is in any view, **When** they activate another tab, **Then** exactly that view is rendered, the active tab exposes `aria-selected="true"`, and the previous view's temporary UI state does not leak into the new view.

---

### User Story 2 - Configurar el modelo y conectar Drive sin filtrar secretos (Priority: P1)

A learner enters their OpenAI-compatible endpoint, model, timeout, API key, and Google client id, then authorizes Drive. Preferences survive a reload, while the API key and the OAuth access token do not. The top bar shows whether the learner's work is local-only, being saved, saved, offline, or failed.

**Why this priority**: No model call and no durable Second Brain can happen until configuration exists and Drive is connected. A leak of the API key or access token would violate the product's privacy guarantee.

**Independent Test**: Save every settings field, force persistence, inspect the raw browser-storage payload and every Drive request body, reload the application, and verify that non-secret preferences are restored while the API key and access token appear in neither location.

**Acceptance Scenarios**:

1. **Given** the Settings view is open, **When** the learner edits `baseUrl`, `apiKey`, `model`, `timeoutMs`, and `googleClientId` and saves, **Then** the in-memory settings store contains all five values and the persisted payload contains all of them except `apiKey`.
2. **Given** the learner reloads the page after saving an API key, **When** the Settings form renders, **Then** the persisted `baseUrl`, `model`, `timeoutMs`, and `googleClientId` are restored and the API-key field is empty.
3. **Given** the learner enters `timeoutMs` as `0`, a negative number, a non-number, or an empty value, **When** they save, **Then** the store is unchanged, the form stays editable, and a translated timeout error is shown next to the field.
4. **Given** no Google client id is configured, **When** the learner presses the Drive connection button, **Then** no token request is made, a translated configuration message is shown, and a visible shortcut opens Settings.
5. **Given** a valid Google client id and a successful authorization, **When** the learner connects Drive, **Then** exactly one access token is requested, the memory store is connected with that token, and the sync badge reaches `saved` after the initial write.
6. **Given** authorization fails or the identity script is unavailable, **When** the learner connects Drive, **Then** the badge or banner shows the matching translated Drive error and no token is stored in browser storage.
7. **Given** a connected session whose token has expired, **When** a save is attempted, **Then** the top bar shows the translated expired-session message with a reconnect action and no learner content is lost.

---

### User Story 3 - Practicar escritura con correcciones clasificadas y memoria que aprende (Priority: P1)

A learner writes in the target language. CompAI compiles the Written Studio prompt from the active Second Brain, sends the conversation to the configured model, shows the compa's reply, and presents corrections grouped by grammar, naturalness, and domain precision, with explanations in the learner's native language. New errors and collocations are recorded automatically.

**Why this priority**: This is the core learning loop. Without it the product has no pedagogical output, and without automatic memory updates the Second Brain never improves.

**Independent Test**: With a loaded memory, a stubbed model returning one grammar correction, one naturalness correction, one domain-precision correction, and two memory updates, send one turn; verify the prompt contains the active pedagogy and target language, the reply and three tier cards render, and exactly one memory update is applied.

**Acceptance Scenarios**:

1. **Given** a loaded memory with `register = "casual"`, `domain_context = "software engineering"`, and `strictness = "balanced"`, **When** the Written Studio renders, **Then** the pedagogy bar shows those exact stored values and no defaults.
2. **Given** the learner changes the register to `formal`, **When** the change is confirmed, **Then** `updatePedagogyConfig({ register: 'formal' })` is called, the bar reflects the new value, and the next compiled prompt contains `formal`.
3. **Given** a non-empty message and a complete LLM configuration, **When** the learner sends, **Then** `buildWrittenStudioPrompt(memory)` is called once, exactly one chat request is sent, and the request contains the system prompt plus the prior turns plus the new learner message.
4. **Given** the model returns a valid Written Studio response, **When** it resolves, **Then** the reply is rendered as the compa's message, the composer is cleared, and `applyTurnUpdates(memory_updates)` is called exactly once with the returned updates.
5. **Given** corrections of all three tiers in mixed order, **When** the response renders, **Then** cards are grouped in the order grammar, naturalness, domain precision, and within a tier preserve the model's original order.
6. **Given** a correction card, **When** it renders, **Then** it shows the original text, the corrected text, the tier as a text label plus a non-colour-only visual marker, and the explanation exactly as supplied by the model.
7. **Given** a valid response with an empty `corrections` array, **When** it renders, **Then** the thread remains successful and a translated "no corrections" message is shown.
8. **Given** a valid response with empty `new_errors` and empty `suggested_collocations`, **When** it is applied, **Then** the memory record is deeply unchanged and no save is scheduled.
9. **Given** the API key is empty, **When** the learner sends, **Then** a translated configuration warning with a Settings shortcut is shown but the request is still allowed, because keyless OpenAI-compatible endpoints are supported.
10. **Given** `baseUrl` or `model` is empty, **When** the learner sends, **Then** no network request is made, a translated incomplete-configuration banner is shown, and the Settings shortcut is available.
11. **Given** the endpoint returns `401` or `403`, **When** the turn fails, **Then** the translated authentication banner is shown, no raw provider text is rendered, and the Settings shortcut is available.
12. **Given** the endpoint returns `429`, **When** the turn fails, **Then** the translated rate-limit banner is shown with a retry action and the learner's message is restored to the composer.
13. **Given** the learner switches the target language while a response is in flight, **When** the old response arrives, **Then** it is discarded: no message, correction, memory update, or error from the old language appears in the new language's session.
14. **Given** the active memory has an empty `error_ledger`, **When** the learner sends a turn, **Then** the prompt still compiles, the turn completes, and the new error appears in the wiki after the response is applied.

---

### User Story 4 - Llevar el prompt de voz a una herramienta externa y convertir el debrief en memoria (Priority: P2)

A learner copies a portable system prompt into an external real-time voice tool. After the voice session, they paste a transcript or their own notes into CompAI, ask the model to extract errors and collocations, review the suggestions, and add them to the Second Brain.

**Why this priority**: Voice practice is the spoken counterpart of the Written Studio. It is P2 because the written loop already delivers value, but it completes the product's promise of practising anywhere.

**Independent Test**: Render Voice Bridge with a loaded memory, copy the prompt with a stubbed clipboard, paste a transcript, return a stubbed extraction response, and apply it; verify the copied text equals `buildVoiceBridgePrompt(memory)`, the preview lists the suggestions, and exactly one `applyTurnUpdates` call occurs.

**Acceptance Scenarios**:

1. **Given** a loaded memory, **When** Voice Bridge renders, **Then** the prompt preview equals `buildVoiceBridgePrompt(memory)` and recomputes when the memory changes.
2. **Given** no loaded memory, **When** Voice Bridge renders, **Then** the prompt area is replaced by a translated empty state and the copy button is disabled.
3. **Given** the clipboard accepts the text, **When** the learner presses copy, **Then** `navigator.clipboard.writeText(prompt)` is called once and a translated success message is announced.
4. **Given** the clipboard rejects or is unavailable, **When** the learner presses copy, **Then** a translated error is announced, the prompt remains visible and selectable, and no unhandled rejection occurs.
5. **Given** the copy success message is visible, **When** two seconds elapse, **Then** the feedback returns to the default copy label.
6. **Given** an empty or whitespace-only debrief textarea, **When** the view renders, **Then** the analyze button is disabled and no request can be started.
7. **Given** a non-empty transcript and a complete configuration, **When** the learner analyzes, **Then** `buildVoiceDebriefPrompt(memory, transcript)` is called once and exactly one structured extraction request is sent.
8. **Given** the extraction returns new errors and collocation suggestions, **When** it resolves, **Then** a preview lists each suggestion with its category, pattern, correction, expression, and meaning, and no memory change has occurred yet.
9. **Given** a visible preview, **When** the learner presses apply, **Then** `applyTurnUpdates` is called exactly once, the transcript and preview are cleared, and a translated confirmation is announced.
10. **Given** the extraction returns no errors and no collocations, **When** it resolves, **Then** a translated "nothing new" state is shown and no apply action is available.
11. **Given** the extraction fails with any typed model error, **When** it fails, **Then** the same translated error banner and Settings shortcut rules as the Written Studio apply.
12. **Given** the learner switches the target language during extraction, **When** the old result arrives, **Then** it is discarded and no stale suggestion can be applied to the new language.

---

### User Story 5 - Revisar, curar y respaldar el Second Brain (Priority: P2)

A learner opens the wiki for the active language, sees their recurring errors ordered by frequency and recency, marks resolved errors as mastered, removes obsolete entries, reviews stored collocations, and exports or imports a complete JSON backup.

**Why this priority**: The ledger is only useful if the learner can inspect and correct it. Backup and restore protect the only durable learning record in a zero-backend product.

**Independent Test**: Load a memory with three ledger entries of different frequencies and two collocations, render the wiki, mark one entry resolved, delete another with confirmation, export the remaining record, re-import it, and verify the round trip preserves the exact six-field memory.

**Acceptance Scenarios**:

1. **Given** ledger entries with occurrences `2`, `7`, and `7`, **When** the wiki renders, **Then** they appear ordered by occurrences descending, then `last_seen` descending, then `id` ascending.
2. **Given** a ledger entry with status `active`, **When** the learner marks it as mastered, **Then** its status becomes `resolved` in the store, its identifier and occurrence count are unchanged, and exactly one debounced save is scheduled.
3. **Given** a ledger entry with status `resolved`, **When** the learner reactivates it, **Then** its status becomes `active` and exactly one debounced save is scheduled.
4. **Given** a ledger entry, **When** the learner presses delete, **Then** an inline translated confirmation appears and no entry is removed until the learner confirms.
5. **Given** the learner confirms deletion, **When** the deletion is applied, **Then** the entry is removed immutably, the remaining order is preserved, and exactly one debounced save is scheduled.
6. **Given** an empty `error_ledger`, **When** the wiki renders, **Then** a translated empty state is shown, no delete or status controls are rendered, and no error is thrown.
7. **Given** stored collocations, **When** the wiki renders, **Then** each expression, meaning, and status is displayed in stored order.
8. **Given** no collocations, **When** the wiki renders, **Then** a translated empty state is shown.
9. **Given** a loaded memory, **When** the learner exports, **Then** the downloaded content parses to exactly the six `CompAIMemory` fields, uses the file name `compai_memory_<langCode>.json`, and contains no settings, token, diagnostics, or sync metadata.
10. **Given** no loaded memory, **When** the wiki renders, **Then** export is disabled, import remains available when a target language is selected, and a translated empty state is shown.
11. **Given** a valid backup for the active language, **When** the learner selects the file and confirms replacement, **Then** the memory is replaced, the ledger and collocations re-render from the backup, and exactly one debounced save is scheduled.
12. **Given** a backup whose target language differs from the active language, **When** it is selected, **Then** the import is rejected with a translated language-mismatch message and the current memory is unchanged.
13. **Given** a truncated, empty, non-object, or future-version backup, **When** it is selected, **Then** the import is rejected with a translated invalid-backup message and the current memory is unchanged.
14. **Given** a backup that validates only after repairs or dropped entries, **When** it is imported, **Then** the repaired memory is applied and a translated notice reports that repairs occurred.

---

### Edge Cases

Negative and boundary cases that MUST be handled deterministically, without an unhandled rejection, a partial mutation, or raw provider text:

- **No API key configured**: a translated configuration warning with a Settings shortcut is shown; sending remains possible for keyless endpoints; an authentication failure after sending also offers the Settings shortcut.
- **No endpoint or model configured**: sending performs zero network requests and shows the incomplete-configuration banner with the Settings shortcut.
- **HTTP 401 or 403 from the model**: translated authentication banner; no raw provider body; Settings shortcut.
- **HTTP 429 from the model**: translated rate-limit banner; retry action; learner message restored.
- **Network failure, timeout, or invalid model JSON**: matching translated banner; retry where recovery is possible; no partial assistant message.
- **Target-language switch during a model request**: the in-flight result is discarded; zero cross-language messages, corrections, errors, or memory updates.
- **Interface-language switch during a model request**: the request continues; only chrome copy changes; target-language reply and native-language explanations are not translated.
- **Target-language switch while text is in the composer**: the composer is cleared together with the transcript so text in one target language cannot be sent under another.
- **Repeated send while a request is in flight**: the send control is disabled; exactly one request exists at a time.
- **Unmount or tab change during a model request**: no state update is emitted after unmount; the stale result is discarded.
- **Empty `error_ledger`**: the Written Studio works, the prompt compiles, and the wiki shows a translated empty state.
- **Only resolved ledger entries**: the wiki lists them; the Written Studio prompt excludes them; marking one active restores it.
- **Ledger sorted with tied counts and identical dates**: `id` ascending breaks the tie deterministically.
- **Deleting every ledger entry**: the wiki transitions to the empty state after the last confirmed deletion.
- **Empty collocations**: the wiki shows a translated empty state; prompt compilation still succeeds.
- **No Drive session**: sync badge `offline`; connect action available; all local study features remain usable.
- **Google client id missing**: connect action makes zero token requests and opens the Settings shortcut.
- **Google authorization denied or identity script blocked**: translated Drive error; no token stored; no partial session.
- **Drive token expired during save**: translated expired-session message with reconnect action; no content loss.
- **Drive returns `429` or a network failure during save**: translated message; unsaved work stays in memory; retry action available.
- **Memory load failure**: views render a translated error or empty state; no view crashes while `memory` is null.
- **Clipboard unavailable or permission denied**: translated copy error; prompt remains visible and selectable.
- **Copy feedback visible longer than two seconds**: the label resets to the default copy label; no duplicate timer leaks.
- **Empty or whitespace-only transcript**: analyze is disabled; direct invocation with empty text issues zero requests.
- **Debrief extraction returns empty arrays**: translated "nothing new" state; no apply action; no memory change.
- **Debrief extraction returns an invalid category or empty pattern/expression**: the whole response is rejected as invalid model JSON; no partial suggestion is shown.
- **Import file is not JSON, is empty, is an array, or has an unsupported future schema version**: translated invalid-backup message; current memory unchanged.
- **Import file belongs to another language**: translated language-mismatch message; current memory unchanged.
- **Import replaces the active memory while a debounced save is pending**: exactly one write follows with the imported memory; no write of the discarded memory occurs afterward.
- **Export with no loaded memory**: export is disabled; no empty or partial file is produced.
- **Custom language code with invalid characters**: no load request; translated validation message.
- **Rapid target-language switching**: only the last selected language's memory is rendered; stale loads are ignored by the store; views show no content from a previous language.
- **Unknown or future correction tier**: the entire model response is rejected as invalid JSON; no unclassified correction card is rendered.
- **Very long transcript or conversation**: the view remains usable; no client-side crash; truncation policy is out of scope for this feature.

## Requirements *(mandatory)*

### Functional Requirements

#### A. Application shell, navigation, and localization

- **FR-001**: The application MUST present exactly four primary views: Written Studio, Voice Bridge, Second Brain Wiki, and Settings. Navigation MUST use an accessible tab pattern with `tablist`, `tab`, and `tabpanel` semantics, an accessible group label, `aria-selected`, and keyboard operation.
- **FR-002**: On first open, the Written Studio MUST be the active view. Subsequent tab changes MUST occur without a full page reload and without a network request.
- **FR-003**: The active view MUST be client-side UI state only; deep-link routing, browser-history entries, and shareable view URLs are out of scope.
- **FR-004**: On startup, the shell MUST resolve the target language from the persisted settings `activeTargetLang`; when it is absent or empty, it MUST use `en-US`. It MUST then call `useMemoryStore.loadLanguageMemory(langCode)` exactly once for the resolved language.
- **FR-005**: The top bar MUST offer the target-language presets `en-US`, `de-DE`, `fr-FR`, and `zh-CN`, plus a custom-language option. Preset labels MUST come from the existing language-preset catalogue, not from duplicated UI copy.
- **FR-006**: A custom target-language code MUST be non-empty and contain only ASCII letters, digits, and hyphens, with no leading or trailing hyphen. An invalid code MUST produce a translated validation message, MUST NOT call `loadLanguageMemory`, and MUST leave the previous selection intact.
- **FR-007**: Selecting a valid target language MUST persist it through the settings store and trigger exactly one `loadLanguageMemory` call. The Written Studio transcript and composer MUST be cleared, and any in-flight request for the previous language MUST be discarded.
- **FR-008**: The top bar MUST offer the interface locales `es` and `en`. Changing the interface locale MUST persist the choice and invoke `i18next.changeLanguage()` for the selected locale.
- **FR-009**: Changing the interface locale MUST NOT reload the target-language memory, change the target language, translate learner or model content, or clear the current transcript.
- **FR-010**: Every visible chrome string — navigation, headings, labels, buttons, placeholders, tooltips, status text, `aria-label`, `title`, and `alt` — MUST re-render in the selected interface locale without a page reload.
- **FR-011**: While `memory` is null, every view MUST render a translated loading, error, or empty state and MUST NOT throw. After a successful load, views MUST render from the active memory.
- **FR-012**: The shell and every view MUST NOT import or call Drive or model endpoints directly. They MUST call the existing stores and services, or injected ports that delegate to them.

#### B. Drive synchronization indicator and OAuth connection

- **FR-013**: The top bar MUST render a reactive synchronization badge derived from `syncStatus`, with exactly the states `idle`, `syncing`, `saved`, `offline`, and `error`. State copy MUST resolve from `drive.status.*`.
- **FR-014**: When the store exposes `errorKey`, the badge or its adjacent banner MUST resolve that key through `drive.errors.*`; when it exposes `noticeKey`, it MUST resolve `drive.notices.*`. Raw error codes MUST NOT be shown as user-facing copy.
- **FR-015**: The badge MUST expose its state through an `aria-live="polite"` status region and MUST NOT rely on colour alone to distinguish states.
- **FR-016**: The top bar MUST provide a Drive connection action when no Drive session is active. While a connection is in progress, the action MUST be disabled and show a translated progress label.
- **FR-017**: If `googleClientId` is empty or whitespace-only, the connection action MUST make zero token requests, show a translated configuration message, and expose a shortcut that opens Settings.
- **FR-018**: With a non-empty Google client id, the connection action MUST call `requestDriveAccessToken(googleClientId)` exactly once, and on success MUST call `useMemoryStore.connectDrive({ accessToken })` exactly once.
- **FR-019**: A failed token request MUST show the matching translated Drive error and MUST store no token in browser storage.
- **FR-020**: Access tokens MUST remain in memory only. No view, store action, backup, or persisted payload may contain the token.
- **FR-021**: The sync badge MUST follow store state transitions without local optimistic overrides: `syncing` while a write is in flight, `saved` after success, `error` after a typed failure, `offline` without a session, and `idle` when no changes are pending.

#### C. Settings

- **FR-022**: Settings MUST provide a local form for `llmConfig.baseUrl`, `llmConfig.apiKey`, `llmConfig.model`, `llmConfig.timeoutMs`, and `googleClientId`.
- **FR-023**: The API-key field MUST use a password input, MUST start empty after a reload, and MUST show translated help text explaining that the key stays in this browser session only.
- **FR-024**: `timeoutMs` MUST be validated as a finite number greater than zero. An invalid value MUST block saving, leave the store unchanged, and show a translated inline error.
- **FR-025**: Saving MUST write the values exclusively through `useSettingsStore` (`setLlmConfig` and `setGoogleClientId`). Settings MUST NOT make model or Drive requests.
- **FR-026**: Empty `baseUrl` or `model` MAY be saved as an incomplete configuration, but the form MUST show a translated incomplete-configuration warning with a shortcut back to the affected fields.
- **FR-027**: A successful save MUST show a translated confirmation through a status region and MUST NOT reload the page.
- **FR-028**: After a reload, all persisted fields MUST be restored and the API key MUST be empty. The persisted payload MUST exclude `apiKey` and MUST NOT contain access tokens.
- **FR-029**: The Google client id MUST be persisted because it is public by design. The form MUST explain that it is used only to request the least-privilege Drive scope.
- **FR-030**: Settings MUST show the five model error messages' help context only through existing `llm.errors.*` keys; it MUST NOT embed provider names, raw status text, or example secrets.

#### D. Written Studio

- **FR-031**: The Written Studio MUST render a pedagogy bar with `register`, `domain_context`, and `strictness` initialized from the active memory's `pedagogy_config`.
- **FR-032**: Changing `register` or `strictness` MUST call `updatePedagogyConfig` with a single-field patch. Editing `domain_context` MUST update the local draft and call `updatePedagogyConfig` on blur or explicit confirmation, never on every keystroke.
- **FR-033**: The pedagogy bar MUST offer only the stored enum values: `casual`, `neutral`, `formal` for register and `lenient`, `balanced`, `strict` for strictness. It MUST NOT emit an invalid patch.
- **FR-034**: The conversation thread MUST be held in component memory for the current session only. It MUST NOT be persisted to browser storage or Drive.
- **FR-035**: Each learner turn MUST be sent only when the memory is loaded, the composer is non-empty after trimming, no request is in flight, and the model configuration passes the sendability check in FR-037.
- **FR-036**: On send, the view MUST call `buildWrittenStudioPrompt(memory)` exactly once and MUST construct the chat request with the system prompt, the prior successful turns in order, and the new learner message.
- **FR-037**: The sendability check MUST require a non-empty `baseUrl`, a non-empty `model`, and a valid `timeoutMs`. An empty `apiKey` MUST NOT block sending; it MUST produce the translated advisory from FR-039 instead.
- **FR-038**: The model call MUST use the configured `llmConfig` and the LLM client's structured-response path with the existing Written Studio response validator. Streaming is out of scope.
- **FR-039**: When `apiKey` is empty, the view MUST show a translated advisory with a Settings shortcut before and after sending. The advisory MUST NOT prevent requests to keyless endpoints.
- **FR-040**: On a valid response, the view MUST append the learner message and the compa's `reply` to the thread, clear the composer, and call `applyTurnUpdates(memory_updates)` exactly once.
- **FR-041**: Corrections MUST render as cards grouped by tier in the order `grammar`, `naturalness`, `domain_precision`, preserving the model's order within each tier. Each card MUST show the original text, the corrected text, a translated tier label, a non-colour-only marker, and the model's explanation verbatim.
- **FR-042**: The explanation MUST be presented as content in the learner's native language and MUST NOT be translated, rewritten, or truncated by the UI.
- **FR-043**: A valid response with zero corrections MUST show a translated "no corrections" message and MUST remain a successful turn.
- **FR-044**: While a request is in flight, the view MUST show a translated loading state, set `aria-busy` on the thread, and disable the send control. Exactly one request may be in flight.
- **FR-045**: A typed model failure MUST render a translated banner resolved from `llm.errors.*`. `AUTH_ERROR` MUST show the Settings shortcut. `RATE_LIMIT`, `NETWORK_ERROR`, and `TIMEOUT_ERROR` MUST show a retry action. `INVALID_LLM_JSON` MUST NOT show raw model output.
- **FR-046**: On failure, the learner's message MUST be restored to the composer exactly once, no assistant message may be appended, and no memory update may be applied.
- **FR-047**: A retry MUST re-send the last failed message without duplicating the learner turn in the thread. A successful retry continues the normal FR-040 path.
- **FR-048**: The view MUST guard every asynchronous result with the active target language and a per-request identifier. A result from a previous language or an unmounted view MUST be discarded with zero state changes.
- **FR-049**: The view MUST handle an empty `error_ledger` and empty `collocations` without a special error state; prompt compilation and turn completion MUST still work.
- **FR-050**: The Written Studio MUST NOT render any raw HTTP status, provider body, API key, base URL, or access token in user-facing copy.

#### E. Voice Bridge

- **FR-051**: The Voice Bridge MUST render a live prompt preview computed by `buildVoiceBridgePrompt(memory)`. The preview MUST recompute whenever the active memory changes.
- **FR-052**: The prompt preview MUST be presented as selectable read-only text with a translated accessible name.
- **FR-053**: When `memory` is null, the view MUST show a translated empty state and disable copy.
- **FR-054**: The copy action MUST call `navigator.clipboard.writeText` through an injectable clipboard port and MUST show translated success feedback on resolution.
- **FR-055**: The copy feedback MUST reset to the default copy label after two seconds. Repeated copies MUST leave at most one active reset timer.
- **FR-056**: If the clipboard rejects or is unavailable, the view MUST show a translated error, keep the prompt visible and selectable, and MUST NOT emit an unhandled rejection.
- **FR-057**: The Voice Bridge MUST provide a debrief textarea for a pasted transcript or notes, a translated character-free empty state, and an analyze action that is disabled when the trimmed transcript is empty or when no memory is loaded.
- **FR-058**: The analyze action MUST call `buildVoiceDebriefPrompt(memory, transcript)` exactly once and MUST send exactly one structured-response request through the configured LLM client.
- **FR-059**: The debrief prompt MUST be pure and deterministic, MUST carry the same language pair, pedagogy, and active-error context as the Written Studio, and MUST request only the `MemoryUpdates` shape: `new_errors` and `suggested_collocations`.
- **FR-060**: The extraction response MUST be validated with the existing `MemoryUpdates` shape before display. An unknown category or an empty pattern, correction, expression, or meaning MUST reject the whole response as invalid model JSON.
- **FR-061**: A successful extraction MUST show a preview listing each suggested error with category, pattern, and correction, and each collocation with expression and meaning. The preview MUST NOT mutate memory.
- **FR-062**: Applying the preview MUST call `applyTurnUpdates` exactly once, clear the transcript and preview, and announce a translated confirmation.
- **FR-063**: An extraction with zero errors and zero collocations MUST show a translated "nothing new" state and MUST NOT offer an apply action.
- **FR-064**: Debrief loading, typed errors, retry, Settings shortcut, and stale-response discard MUST follow the same rules as FR-044 through FR-048 and FR-050.
- **FR-065**: The transcript and extraction preview MUST NOT be persisted. Switching the target language MUST clear them and discard any in-flight extraction.

#### F. Second Brain Wiki and JSON backup

- **FR-066**: The wiki MUST list all ledger entries for the active language ordered by `occurrences` descending, then `last_seen` descending, then `id` ascending, using the same deterministic order as the prompt compiler.
- **FR-067**: Each ledger row MUST show the pattern, correction, category label, occurrence count, `last_seen`, and status. Status MUST be conveyed by a translated text label in addition to any visual treatment.
- **FR-068**: An active entry MUST offer a "mark mastered" action; a resolved entry MUST offer a "reactivate" action. Both MUST call a dedicated memory-store action that changes only that entry's status.
- **FR-069**: Deleting an entry MUST require an inline translated confirmation with cancel and confirm actions. Cancellation MUST make no change. Confirmation MUST remove exactly that entry immutably and schedule one debounced save.
- **FR-070**: An empty `error_ledger` MUST render a translated empty state with zero status and delete controls.
- **FR-071**: The wiki MUST list stored collocations in stored order with expression, meaning, and a translated status label. An empty collection MUST render a translated empty state.
- **FR-072**: The wiki MUST offer an export action when a memory is loaded. Export MUST serialize exactly the six `CompAIMemory` fields, MUST name the file `compai_memory_<langCode>.json`, and MUST contain no settings, API key, token, diagnostics, or sync metadata.
- **FR-073**: Export MUST show translated success or failure feedback. When no memory is loaded, export MUST be disabled.
- **FR-074**: The wiki MUST offer a file-based import action whenever a target language is active, even if the current memory is null due to a failed load.
- **FR-075**: Import MUST read the selected JSON text and validate it with the existing `validateAndMigrateMemory` pipeline, which MUST delegate to Feature 001's defensive load and normalization with the active-language context. No parallel validator may be introduced.
- **FR-076**: Import MUST reject an empty, non-JSON, non-object, invalid-version, or unsupported-future-version backup with a translated invalid-backup message and MUST leave the current memory unchanged.
- **FR-077**: Import MUST reject a backup whose target language differs from the active target language with a translated language-mismatch message and MUST leave the current memory unchanged.
- **FR-078**: Import MUST apply a valid backup only after an inline translated confirmation that replacing the active language's record discards the current record. The confirmation MUST NOT use a native browser dialog.
- **FR-079**: A backup that validates only after repairs or dropped entries MAY be imported; the repaired memory MUST be applied and a translated notice MUST report that repairs occurred.
- **FR-080**: On confirmed import, the memory store MUST replace the active record immutably, re-render the wiki from the imported record, and schedule exactly one debounced save. Any not-yet-started pending snapshot for the discarded record MUST be replaced; after any in-flight write completes, exactly one trailing write MUST carry the imported record, and no later write may carry the discarded record.
- **FR-081**: The wiki MUST show translated error or empty states when no memory is loaded and MUST NOT throw.

#### G. Minimum memory-store support actions

- **FR-082**: Enabling FR-068 and FR-069 requires explicit memory-store actions. The store MUST expose `setErrorStatus(id, status)` where `status` is `active` or `resolved`.
- **FR-083**: `setErrorStatus` MUST change only the matching entry's status, preserve its identifier, pattern, correction, occurrences, and `last_seen`, leave the input memory unmutated, and schedule exactly one debounced save. An unknown identifier or an invalid status MUST be a no-op or a `TypeError` containing `invalid_error_status` with no state change and no save.
- **FR-084**: The store MUST expose `removeError(id)`. It MUST remove only the matching entry immutably, schedule exactly one debounced save, and treat an unknown identifier as a no-op with no save.
- **FR-085**: The store MUST expose `replaceMemory(memory)` for confirmed import. It MUST accept only a complete `CompAIMemory` whose target language equals the active target language, MUST reject any other value with a `TypeError` containing `invalid_memory_replace` and zero state changes, and MUST schedule exactly one debounced save.
- **FR-086**: The new store actions MUST NOT import React, MUST NOT perform network or Drive access, and MUST reuse the existing immutable commit and debounced-sync path. No view may mutate store state directly.

#### H. Internationalization and locale parity

- **FR-087**: Every user-visible string introduced by this feature MUST exist in both `src/locales/es.json` and `src/locales/en.json` with the same key structure. The key tree in "Locale Key Contract" is normative.
- **FR-088**: The compile-time locale key list in `src/types/i18n.ts` MUST include every key in the contract. A key that is present in a dictionary but absent from the list MUST fail the type-level audit.
- **FR-089**: The existing dictionary parity test MUST cover every new key and MUST fail when a key, placeholder, plural form, or leaf type exists in only one locale, or when a leaf is empty. No second parity mechanism may be introduced.
- **FR-090**: Counts and interpolated values (occurrences, number of suggestions, number of repairs) MUST use `i18next` interpolation, not string concatenation with hardcoded words. When a locale requires plural variants, both dictionaries MUST define the same plural key variants.
- **FR-091**: User-facing error copy MUST resolve from typed keys only. `LLMError.i18nKey`, `DriveError.i18nKey`, and backup validation outcomes MUST be mapped to keys; raw codes and provider text MUST NOT be rendered.
- **FR-092**: The source audit that scans component, store, and service modules for shipped dictionary sentences MUST be extended to every new UI namespace, so a literal label, placeholder, tooltip, or aria-label copied from a dictionary into a component fails the suite.
- **FR-093**: Target-language names in selectors MUST come from the shared language-preset catalogue. Interface copy MUST NOT assume a specific language pair beyond the documented default presets.

#### I. Accessibility and interaction quality

- **FR-094**: Every interactive control MUST have an accessible name resolved from the dictionaries. Icon-only controls MUST provide an `aria-label` and MUST mark decorative icons `aria-hidden`.
- **FR-095**: Every asynchronous success, error, loading, sync, copy, and import/export outcome MUST be announced through an `aria-live` or status region without stealing focus.
- **FR-096**: Tier and status distinctions MUST use text and structure in addition to colour, so they remain understandable without colour perception.
- **FR-097**: Focus MUST remain inside an inline destructive confirmation while it is open and MUST return to the invoking control when it closes.
- **FR-098**: The four views MUST remain usable at the project's standard desktop and narrow viewport widths; primary actions MUST NOT become unreachable or overlap.

### Normative UI Contracts

These contracts are normative because Features 001–003 already fix the data and service boundaries. The UI may add the minimum support described here, but it MUST NOT redefine memory, prompt, model, or Drive contracts.

#### Component boundaries

```tsx
// src/components/layout/AppShell.tsx
interface AppShellProps {
  readonly memoryStore?: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore?: UseBoundStore<StoreApi<SettingsStore>>
  readonly requestToken?: (
    clientId: string,
  ) => Promise<DriveResult<DriveTokenInfo>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
  readonly clipboard?: ClipboardPort
  readonly downloadBackup?: (fileName: string, content: string) => void
  readonly now?: () => Date
}
```

- `AppShell` owns the active view, startup language resolution, and composition of the four views. It is the only component that wires stores to views.
- `TopBar` receives the resolved target language, interface locale, sync state, and navigation state through props or store selectors. It does not own memory loading.
- `WrittenStudioView`, `VoiceBridgeView`, `SecondBrainWikiView`, and `SettingsView` are independently renderable and independently testable. Each accepts optional injected ports with defaults that delegate to the real stores and services.
- Shared presentation components: `SyncBadge`, `LanguageSelector`, `ErrorBanner`, `CorrectionCard`, `TierBadge`, `EmptyState`, `ConfirmInline`, and `StatusAnnouncer`. They receive only translated key names and data, never hardcoded copy.
- `src/components/` MUST NOT import Drive endpoints or call `fetch` directly. It calls the stores, `promptBuilder`, `llmClient`, `googleIdentity`, and `memoryValidator` through the injected ports.

#### View state contracts

```ts
type ViewId = 'studio' | 'voice' | 'wiki' | 'settings'

interface StudioTurn {
  readonly id: string
  readonly role: 'learner' | 'compa'
  readonly content: string
  readonly corrections?: readonly Correction[]
}

type StudioRequestState =
  | { readonly status: 'idle' }
  | { readonly status: 'sending' }
  | { readonly status: 'failed'; readonly errorKey: LLMErrorI18nKey; readonly requestId: number }

interface VoiceCopyState {
  readonly status: 'idle' | 'copied' | 'failed'
}

interface DebriefPreview {
  readonly updates: MemoryUpdates
}

interface SettingsDraft {
  readonly baseUrl: string
  readonly apiKey: string
  readonly model: string
  readonly timeoutMs: string
  readonly googleClientId: string
}
```

#### Memory-store support actions

```ts
interface MemoryUiActions {
  setErrorStatus(id: string, status: ErrorStatus): void
  removeError(id: string): void
  replaceMemory(memory: CompAIMemory): void
}
```

- All three actions go through the existing immutable `commit` path and the existing debounced sync. They MUST NOT contain copy, React, DOM, or network code.
- `setErrorStatus` and `removeError` accept only the active language's loaded record. If no record is loaded, they are no-ops.

#### Prompt-compiler and validator additions

```ts
// src/services/promptBuilder.ts
export function buildVoiceDebriefPrompt(memory: CompAIMemory, transcript: string): string

// src/types/llm.ts
export function isMemoryUpdates(value: unknown): value is MemoryUpdates

// src/services/memoryValidator.ts
export function validateAndMigrateMemory(raw: string | null, ctx: LoadContext): LoadResult
```

- `buildVoiceDebriefPrompt` is pure, deterministic, and vendor-neutral. It throws a `TypeError` containing `invalid_voice_transcript` when the transcript is empty after trimming.
- `isMemoryUpdates` validates exactly the same shape already nested in `WrittenStudioResponse.memory_updates`; it MUST NOT create a second, divergent schema.
- `validateAndMigrateMemory` delegates to the existing `loadMemory` and normalization path. It does not introduce new repair rules.

#### Backup adapter

```ts
// src/services/memoryBackup.ts
export function serializeMemoryBackup(memory: CompAIMemory): string
export function backupFileName(langCode: string): string
export interface BackupValidation {
  readonly outcome: 'valid' | 'repaired' | 'invalid' | 'language_mismatch'
  readonly memory: CompAIMemory | null
  readonly diagnostics: readonly Diagnostic[]
}
export function validateBackup(
  raw: string,
  ctx: LoadContext,
): BackupValidation
```

- `serializeMemoryBackup` reuses the strict six-field serialization already used for Drive. It MUST NOT add settings, diagnostics, tokens, or timestamps.
- `validateBackup` maps fatal diagnostics (`empty_file`, `invalid_json`, `invalid_shape`, `invalid_version`, `unsupported_future_version`, `language_mismatch`) to `invalid` or `language_mismatch` with a null memory. Repairable diagnostics (`repaired_field`, `dropped_entries`, `ui_locale_fallback`, `generic_preset`, `same_language_pair`) map to `repaired` with the repaired memory.
- A browser download adapter MAY be injected so tests never touch `URL.createObjectURL` or the file system.

#### Error-to-action mapping

| Typed outcome | Translation key | Offered action |
|---|---|---|
| `AUTH_ERROR` (401/403) | `llm.errors.auth` | Open Settings; retry after fixing the key |
| `RATE_LIMIT` (429) | `llm.errors.rateLimit` | Retry |
| `NETWORK_ERROR` | `llm.errors.network` | Retry |
| `TIMEOUT_ERROR` | `llm.errors.timeout` | Retry |
| `INVALID_LLM_JSON` | `llm.errors.invalidJson` | Retry; no raw output |
| Empty `baseUrl` or `model` | `studio.config.incomplete` | Open Settings; no request |
| Empty `apiKey` | `studio.config.apiKeyMissing` | Open Settings; request still allowed |
| Drive token expired | `drive.errors.tokenExpired` | Reconnect Drive |
| Drive quota | `drive.errors.quota` | Retry save |
| Drive network | `drive.errors.network` | Retry save |
| Drive API error | `drive.errors.api` | Retry save |
| GIS unavailable | `drive.errors.gisNotLoaded` | Open Settings / retry connect |

#### Locale Key Contract

Both dictionaries MUST contain this structure with non-empty, comparable user-facing translations. `…` marks a localized leaf; it is not literal content.

```json
{
  "app": { "title": "…", "loading": "…", "retry": "…" },
  "common": { "cancel": "…", "confirm": "…", "close": "…", "retry": "…", "loading": "…" },
  "locale": { "label": "…", "es": "…", "en": "…" },
  "nav": {
    "label": "…",
    "studio": "…",
    "voice": "…",
    "wiki": "…",
    "settings": "…"
  },
  "topbar": {
    "targetLanguage": {
      "label": "…",
      "custom": "…",
      "customPlaceholder": "…",
      "apply": "…",
      "invalidCode": "…"
    },
    "uiLocale": { "label": "…" },
    "drive": {
      "connect": "…",
      "connecting": "…",
      "settingsRequired": "…",
      "openSettings": "…"
    }
  },
  "register": { "casual": "…", "neutral": "…", "formal": "…" },
  "strictness": { "lenient": "…", "balanced": "…", "strict": "…" },
  "studio": {
    "title": "…",
    "subtitle": "…",
    "emptyThread": "…",
    "pedagogy": {
      "label": "…",
      "register": "…",
      "domain": "…",
      "domainPlaceholder": "…",
      "strictness": "…"
    },
    "composer": {
      "label": "…",
      "placeholder": "…",
      "send": "…",
      "sending": "…"
    },
    "reply": { "label": "…" },
    "corrections": {
      "title": "…",
      "empty": "…",
      "original": "…",
      "corrected": "…",
      "explanation": "…"
    },
    "tier": { "grammar": "…", "naturalness": "…", "domain_precision": "…" },
    "config": { "incomplete": "…", "apiKeyMissing": "…" },
    "status": { "noMemory": "…" },
    "errors": { "sendFailed": "…", "retry": "…", "openSettings": "…" }
  },
  "voice": {
    "title": "…",
    "subtitle": "…",
    "prompt": { "title": "…", "description": "…", "aria": "…" },
    "copy": { "idle": "…", "success": "…", "error": "…" },
    "debrief": {
      "title": "…",
      "description": "…",
      "placeholder": "…",
      "analyze": "…",
      "analyzing": "…",
      "previewTitle": "…",
      "errors": "…",
      "collocations": "…",
      "apply": "…",
      "applied": "…",
      "noSuggestions": "…",
      "emptyTranscript": "…"
    },
    "status": { "noMemory": "…" }
  },
  "wiki": {
    "title": "…",
    "subtitle": "…",
    "status": { "noMemory": "…" },
    "ledger": {
      "title": "…",
      "empty": "…",
      "occurrences": "…",
      "lastSeen": "…",
      "status": { "active": "…", "resolved": "…" },
      "markResolved": "…",
      "markActive": "…",
      "delete": "…",
      "deleteConfirm": "…"
    },
    "collocations": {
      "title": "…",
      "empty": "…",
      "status": { "learning": "…", "mastered": "…" }
    },
    "backup": {
      "title": "…",
      "export": "…",
      "exportSuccess": "…",
      "exportError": "…",
      "import": "…",
      "importConfirm": "…",
      "importSuccess": "…",
      "importError": "…",
      "importLanguageMismatch": "…",
      "importRepaired": "…",
      "noMemory": "…"
    }
  },
  "settings": {
    "title": "…",
    "subtitle": "…",
    "llm": {
      "title": "…",
      "baseUrl": { "label": "…", "placeholder": "…" },
      "apiKey": { "label": "…", "placeholder": "…", "help": "…" },
      "model": { "label": "…", "placeholder": "…" },
      "timeout": { "label": "…", "help": "…" }
    },
    "google": {
      "title": "…",
      "clientId": { "label": "…", "placeholder": "…", "help": "…" }
    },
    "save": "…",
    "saved": "…",
    "errors": {
      "baseUrl": "…",
      "model": "…",
      "timeout": "…",
      "googleClientId": "…"
    },
    "security": { "note": "…" }
  },
  "a11y": {
    "nav": "…",
    "syncStatus": "…",
    "correctionTier": "…",
    "copyPrompt": "…",
    "close": "…",
    "confirmDelete": "…",
    "tabPanel": "…"
  },
  "llm": {
    "errors": {
      "auth": "…",
      "rateLimit": "…",
      "network": "…",
      "timeout": "…",
      "invalidJson": "…"
    }
  },
  "drive": {
    "status": { "idle": "…", "syncing": "…", "saved": "…", "error": "…", "offline": "…" },
    "errors": {
      "tokenExpired": "…",
      "quota": "…",
      "network": "…",
      "api": "…",
      "gisNotLoaded": "…"
    },
    "notices": { "localMode": "…", "cacheFallback": "…" }
  },
  "memory": {
    "notices": {
      "repaired": "…",
      "dropped": "…",
      "genericPreset": "…",
      "languageMismatch": "…"
    },
    "error": { "unknown": "…" }
  }
}
```

### Key Entities

- **WorkspaceView**: One of the four primary areas. It owns only temporary UI state and reads the active language and memory from the stores.
- **StudioTurn**: One learner or compa message in the session transcript, optionally carrying the corrections returned with a compa reply. Session-only.
- **CorrectionCard**: A single correction with original text, corrected text, tier (`grammar`, `naturalness`, `domain_precision`), and native-language explanation.
- **VoicePromptPreview**: The deterministic, read-only text produced by the Voice Bridge prompt compiler for the active memory.
- **VoiceDebrief**: The pasted transcript plus the validated `MemoryUpdates` preview awaiting the learner's apply action. Never persisted.
- **BackupDocument**: A JSON file containing exactly the six `CompAIMemory` fields for one target language, used for export and import.
- **SyncBadge**: The five-state presentation of the memory store's synchronization status plus its typed error or notice key.
- **SettingsDraft**: The editable form values for `llmConfig` and `googleClientId` before validation and save.
- **UiLocalePreference**: The persisted `es` or `en` interface choice, applied through `i18next.changeLanguage`.
- **LedgerView**: The deterministic sorted projection of `error_ledger` for display, derived with the same ordering as the prompt compiler.
- **ErrorStatusAction**: The explicit store operation that marks one ledger entry active or resolved or removes it, without mutating the input record.

### Out of Scope

- URL routing, deep links, browser-history navigation, and shareable view URLs.
- Persisting the Written Studio transcript or Voice Bridge debrief across reloads.
- Streaming model responses, partial token rendering, or server-sent events.
- Audio recording, playback, speech-to-text, or an embedded real-time voice client; Voice Bridge remains an external-tool workflow.
- OAuth token refresh, silent re-authentication, background refresh timers, and server-side token exchange.
- Drive folder creation, listing, renaming, or deletion; multi-file management beyond the active language.
- Conflict resolution across devices or tabs beyond the existing last-write-wins policy.
- Analytics, telemetry, logging of learner content, and crash reporting.
- User-editable prompt templates, model-vendor presets, or per-vendor UI branches.
- Markdown or rich-text rendering of model replies beyond safe plain text with line breaks.
- Automatic periodic backups, cloud backup destinations other than the active Drive memory file, and encryption of backup files.
- Curating or marking collocations as mastered through the wiki; this feature displays stored collocations and imports/exports them.
- Native mobile applications, offline service workers, and background synchronization.
- Full right-to-left layout mirroring; target-language text direction remains a Feature 001 data concern.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of rendered views, every visible label, button, placeholder, tooltip, status, `aria-label`, `title`, and `alt` resolves from the active locale dictionary; a source audit finds zero shipped user-facing literals in `src/components/`.
- **SC-002**: Switching the interface locale updates 100% of chrome copy in the same session with zero page reloads, zero target-language reloads, and zero memory mutations.
- **SC-003**: A first-time learner can reach each of the four views in at most three interactions from the initial screen, and the default view is usable before any configuration is entered.
- **SC-004**: 100% of the five typed model errors produce exactly one translated banner, the correct Settings or retry action, zero raw provider text, and zero duplicate learner turns.
- **SC-005**: In 100% of runs with no endpoint or model configured, sending produces zero network requests and a visible Settings shortcut; in 100% of runs with an empty API key, a translated advisory appears while a keyless request remains possible.
- **SC-006**: In 100% of mid-session target-language switch tests, zero messages, corrections, memory updates, or errors from the previous language are rendered or applied, including when an old request resolves after the switch.
- **SC-007**: A valid Written Studio response renders 100% of its corrections in the declared tier order, applies its memory updates exactly once, and clears the composer exactly once.
- **SC-008**: A valid debrief extraction displays 100% of its suggestions in a preview, and applying it changes memory exactly once; an empty extraction changes memory zero times.
- **SC-009**: Exporting and re-importing the same record preserves the exact six-field memory in 100% of round trips, and no backup contains settings, credentials, tokens, diagnostics, or sync metadata.
- **SC-010**: 100% of invalid, empty, foreign-language, and future-version import files are rejected with a translated message and produce zero memory mutations.
- **SC-011**: The locale parity check covers 100% of the new key tree and detects 100% of injected single-locale additions, placeholder mismatches, plural mismatches, non-string leaves, and empty leaves, with zero false positives on the shipped dictionaries.
- **SC-012**: 100% of interactive controls have a non-empty accessible name, and all asynchronous outcomes are announced through a live or status region in both locales.
- **SC-013**: 100% of tested null-memory, empty-ledger, and empty-collocation states render a translated state without an unhandled exception.
- **SC-014**: In 100% of audited persistence paths, the API key and access token appear in neither browser storage nor any backup or Drive payload, while the non-secret settings are restored after reload.
- **SC-015**: The full verification gate — unit and component tests, strict TypeScript compilation, and lint — exits successfully with zero failures before this feature is reported complete.

## Assumptions

- The default target language on first run is `en-US`, and the default interface locale follows Feature 001's resolver (`es` when no preference is available). These defaults are documented presets, not hardcoded language branches.
- Changing `ui_locale` changes only interface copy. It does not rewrite the memory record's `native_language`; correction explanations remain in the native language stored in the active memory. The authoritative interface locale is the settings store; this feature does not rewrite the memory record's stored `ui_locale` field.
- An empty `apiKey` is valid for keyless OpenAI-compatible endpoints, consistent with Feature 002. The UI therefore warns and offers Settings but does not hard-block sending; an authentication failure after sending also offers Settings.
- The existing typed model error class is `LLMError`; the feature brief's `LLMClientError` refers to that same boundary. No parallel error type or rename is introduced.
- The Written Studio transcript is session-only. Reloading the page starts an empty thread; persistence and cross-device history are out of scope.
- Voice debrief extraction is model-assisted through a new pure prompt and the existing structured-response client. The learner reviews the suggestions before applying them; auto-apply is out of scope.
- The wiki's "mastered" label maps to the existing persisted status `resolved`. Reactivating maps back to `active`. Collocation statuses remain `learning` and `mastered` as stored.
- A backup import applies only to the active target language. A file for another language is rejected rather than switching the active language.
- `last_seen` is displayed exactly as the stored `YYYY-MM-DD` value; no timezone conversion or locale-specific date rewriting is attempted.
- The four views are selected by in-memory tab state. There is no router dependency, no URL synchronization, and no deep-link contract.
- The clipboard is accessed through an injectable port. When the platform denies or lacks clipboard access, the prompt remains selectable and the failure is localized.
- Destructive confirmations are inline translated panels, not native `window.confirm` dialogs, so the copy remains localizable and testable.
- The Google client id is public and persisted; the API key and OAuth access token are session-only. This is consistent with Features 002 and 003.
- The memory file name, schema, presets, defensive loader, prompt compilers, typed model errors, store lifecycle, and Drive isolation are fixed by Features 001–003 and are reused verbatim.
- Tests inject the model transport, Drive token boundary, clipboard, download adapter, stores, clock, and timers. No test depends on a live model endpoint, a real Google account, real clipboard permissions, or the file system.
- The governing constitution is `.specify/memory/constitution.md`. This specification conforms to the zero-backend rule, the least-privilege Drive scope, the zero-hardcoded-copy rule, the language- and model-agnostic rules, and the verification gate.
- All success metrics are evaluated by automated tests and source audits, not production telemetry, because the product ships with no backend.
