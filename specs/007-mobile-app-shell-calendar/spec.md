# Feature Specification: Mobile-First App Shell, Hidden Navigation & Session History Calendar

**Feature Branch**: `007-mobile-app-shell-calendar`

**Created**: 2026-12-11

**Status**: Draft

**Input** (verbatim, non-normative): "Feature 007: Mobile-First UX Redesign, App Shell (Logo, Header, Hidden Drawer, Footer) & Session History Calendar. Rediseña la experiencia de usuario de CompAI para que sea directa, intuitiva y enfocada en aprender idiomas sin fricción, manteniendo intactos el motor de dominio, el aislamiento por idioma (`compai_memory_<lang>.json`), Google Drive y el principio de CERO textos hardcodeados (`es.json` y `en.json`): (1) Identidad Visual, Cabecera (`TopBar`) y Footer (`AppFooter`) con logotipo SVG propio (`CompAILogo.tsx`), cabecera minimalista (logo, selector compacto de idioma objetivo, píldora de estado/conexión de Google Drive y botón de menú `☰`), y footer con enlaces accesibles a documentación (Guía rápida de uso, Configuración de Google Drive, Configuración de LLM/DeepSeek y repositorio) mediante visor modal/drawer bilingüe o enlaces documentados; (2) Menú de Navegación Oculto (`MobileNavDrawer`) cerrado por defecto en móvil y escritorio, que se abre con `☰` y se cierra con `Escape`, clic fuera o al elegir destino, con las rutas Sesión de Hoy (Home), Puente de Voz, Second Brain & Anki, Ajustes y el selector de idioma de interfaz (`es` / `en`); (3) Persistencia de Sesiones por Fecha (`StudySession` en `CompAIMemory`) con `id`, `date` en formato `YYYY-MM-DD` y `turns` (mensajes del usuario, respuestas del tutor y correcciones de 3 niveles), con `validateAndMigrateMemory()` 100% retrocompatible que inicializa `sessions: []` sin pérdida de datos; (4) Home Directa con Calendario de Sesiones (`HomeSessionView` & `SessionCalendar`): la vista por defecto es la sesión de hoy, con controles pedagógicos plegados en una barra secundaria discreta y un calendario compacto (vista semanal rápida + desplegable mensual) que marca los días con sesiones guardadas; al hacer clic en un día anterior, el contenido principal muestra la conversación y correcciones de esa fecha en modo revisión con un botón claro para volver a hoy; (5) Paridad i18n al 100% (`src/locales/es.json` y `src/locales/en.json`) incluyendo documentación, días/meses formateados con `Intl.DateTimeFormat`, estados vacíos y `aria-label`. Incluye contratos TypeScript exactos, criterios Given/When/Then testables con Vitest + Testing Library y casos límite (memoria previa sin campo `sessions`, selección de día sin actividad, cambio de idioma objetivo reseteando el calendario al día de hoy)."

The quoted Input is recorded verbatim and is non-normative. Normative data shapes are defined in **Data Contracts**; TypeScript declarations produced in `plan.md` MUST conform to those shapes.

## Problem Statement

The current workspace exposes four work areas through a persistent tab bar and treats the writing studio as one tab among several. Starting a practice turn therefore requires orientation before the first line of text, the pedagogical controls compete with the conversation, and there is no visible record of what was practiced on previous days even though the Second Brain already remembers individual errors. The result is a product that tracks mistakes but not practice, and a mobile experience that looks like a dashboard rather than a place to talk.

## Goals & Non-Goals

**Goals**

- Open directly into today's practice session, with the composer and conversation as the primary surface.
- Reach every work area through one hidden menu, on phone and desktop.
- Persist each day's practice turns and corrections inside the existing per-language memory record, additively and without data loss.
- Let the learner review any practiced day read-only and return to today in one action.
- Keep every interface string, date label, empty state, and accessible name in both language dictionaries.

**Non-Goals**

- URL routing, deep links, or restoring a reviewed date after reload.
- Deleting, exporting, or clearing stored transcripts.
- Retention caps, pruning, or archival of old sessions.
- Multi-tab or multi-device merge and conflict resolution.
- An in-app documentation viewer or translated documentation prose; the footer uses external links.
- Renewing historical correction explanations when the native language changes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start practicing immediately (Priority: P1)

A learner opens CompAI on a phone or a desktop and lands directly on today's practice session instead of a tabbed workspace. The composer is focused and the conversation is the dominant content region. They type in the target language, send, and receive the compa's reply with corrections in place. The pedagogical controls exist but stay folded inside a discreet secondary bar so they never compete with the conversation.

**Why this priority**: The core loop is writing and being corrected. This story covers the primary user loop; the other surfaces depend on a completed turn.

**Independent Test**: Open the application with a loaded memory and no saved history. Verify that today's session view is the default surface, the composer is focused, the pedagogical bar is present but collapsed, and one send produces a reply plus corrections without navigating anywhere.

**Acceptance Scenarios**:

1. **US1-1**: **Given** a learner opens CompAI with a valid memory for the active target language, **When** the application finishes starting, **Then** the default view is today's session, not a navigation landing page, and the composer is focused.
2. **US1-2**: **Given** today's session view, **When** it renders, **Then** the pedagogical controls (register, domain context, strictness) are hidden behind a collapsed secondary bar whose label is translated, and the conversation is the dominant content region.
3. **US1-3**: **Given** the collapsed pedagogical bar, **When** the learner expands it, **Then** the currently stored register, domain context, and strictness are shown, and changing one invokes the existing pedagogy update action and persists that field.
4. **US1-4**: **Given** today's session with no turns yet, **When** the learner sends a first message with a complete model configuration, **Then** the learner turn, the compa reply, and any corrections are appended to today's session, and the composer is cleared.
5. **US1-5**: **Given** a send that fails with an authentication or rate-limit error, **When** the failure is shown, **Then** the translated error banner, retry action, and Settings action remain available, the message stays in the composer, and nothing is written to the session.
6. **US1-6**: **Given** the learner opens CompAI and does not send any turn, **When** they leave the app, **Then** no empty session or empty turn is persisted for the day.

---

### User Story 2 - Move through the app with hidden navigation (Priority: P2)

A learner sees a calm header: the CompAI mark and name on the left, a compact target-language selector, a Drive status pill, and a menu button. Navigation lives behind the menu button on both phone and desktop. The drawer lists today's session, Voice Bridge, Second Brain & Anki, Settings, and the interface-language choice. It closes on Escape, on an outside click, or after choosing a destination. A footer at the bottom offers four help links: quick start, Google Drive setup, model configuration, and the source repository.

**Why this priority**: The shell is a UX improvement over the existing tab bar. It can ship after the learning loop and persistence work without blocking them.

**Independent Test**: Render the shell, confirm no navigation list is visible before interaction, open the drawer with the menu button, visit all four destinations, and close it three ways (Escape, outside click, destination choice). Then verify the four footer links point to the documented destinations and open externally.

**Acceptance Scenarios**:

1. **US2-1**: **Given** any view, **When** the application renders, **Then** the header shows the CompAI mark, the translated application name, a compact target-language selector, the Drive status pill, and a menu button, and no navigation entries are visible.
2. **US2-2**: **Given** the menu button is activated, **When** the drawer opens, **Then** focus moves into the drawer and the trigger exposes `aria-expanded="true"` and the drawer exposes an accessible name.
3. **US2-3**: **Given** the drawer is open, **When** the learner inspects it, **Then** it contains exactly four navigation destinations — Today's Session, Voice Bridge, Second Brain & Anki, Settings — plus a separate interface-language selector for Spanish and English.
4. **US2-4**: **Given** the drawer is open, **When** the learner presses Escape, **Then** the drawer closes and focus returns to the menu button.
5. **US2-5**: **Given** the drawer is open, **When** the learner clicks or taps outside the drawer, **Then** the drawer closes without changing the active destination and focus returns to the menu button.
6. **US2-6**: **Given** the drawer is open, **When** the learner chooses a destination, **Then** that destination becomes active and carries `aria-current="page"`, the drawer closes, and focus returns to the menu button.
7. **US2-7**: **Given** the drawer is open, **When** the learner changes the interface language, **Then** the drawer stays open, every label and accessible name re-renders in the selected language, and focus remains on the language selector.
8. **US2-8**: **Given** the footer, **When** it renders, **Then** it shows four translated links — quick start, Google Drive setup, model configuration, and repository — each of which opens in a new tab with an accessible name stating that, and the current conversation is preserved.
9. **US2-9**: **Given** the header at a viewport at or below 480 CSS pixels, **When** it renders at 320 pixels wide, **Then** the Drive pill collapses to an icon with an accessible name, then the application name hides, then the target-language selector shows its language code only, and the header never scrolls horizontally.
10. **US2-10**: **Given** the drawer is open, **When** the learner tabs through it, **Then** focus stays within the drawer and its trigger, each destination is reachable with an accessible name, and the content behind the drawer is not reachable by keyboard.

---

### User Story 3 - Review earlier practice (Priority: P1)

A learner wants to look back at what they practiced yesterday or last week. A compact calendar sits beside the conversation on wide screens and above it on narrow screens. It shows a seven-day strip containing today and expands into a monthly view. Days with saved sessions are marked. Selecting a past day turns the main area into a read-only review of that day's conversation and corrections, with a clear way back to today. Selecting a day with no activity explains the empty state instead of showing a blank panel.

**Why this priority**: The Second Brain records errors, but the learner also needs the lived history of their practice. This is the visible payoff of per-date persistence.

**Independent Test**: Seed memory with sessions on three known dates, open the calendar, verify marked days, select a seeded day, inspect the read-only thread and corrections, use the return-to-today action, then select an unmarked day and verify the translated empty state.

**Acceptance Scenarios**:

1. **US3-1**: **Given** the calendar is shown, **When** it renders in its default state, **Then** it displays exactly seven consecutive days containing today, starting on Monday, and marks every day that has a saved session.
2. **US3-2**: **Given** the week strip, **When** the learner expands it, **Then** the monthly view opens on the current month, previous and next month navigation is available, and session marks remain correct for the displayed month.
3. **US3-3**: **Given** a day with a saved session, **When** the learner selects it, **Then** the main area shows that date's conversation in read-only review, including learner messages, compa replies, and corrections, using the existing conversation thread and correction card renderers, and no input for new turns is offered.
4. **US3-4**: **Given** review mode for a past date, **When** it renders, **Then** a clearly labelled return-to-today action is present and restores today's session view.
5. **US3-5**: **Given** a day with no saved session, **When** the learner selects it, **Then** the main area shows a translated empty state for that date and still offers the return-to-today action.
6. **US3-6**: **Given** review mode is active, **When** the learner reloads the application, **Then** the application opens on today's session, not on the reviewed date.
7. **US3-7**: **Given** review mode is active, **When** the learner opens another destination and returns to Today's Session, **Then** the review selection is cleared and today is shown.
8. **US3-8**: **Given** the interface language is Spanish or English, **When** the calendar renders, **Then** weekday names, month names, the current-date label, and every accessible date label are formatted with `Intl.DateTimeFormat` in that language, with no hardcoded weekday or month names.
9. **US3-9**: **Given** the calendar, **When** the learner moves through days with the keyboard, **Then** each day control is focusable, exposes its full formatted date and whether it has activity, and the today marker is not conveyed by colour alone.
10. **US3-10**: **Given** two dates with sessions, **When** the learner selects the earlier one, **Then** only that date's conversation is shown and no stored session is created, modified, or reordered.

---

### User Story 4 - Keep history by date without losing data (Priority: P1)

The learner's practice sessions are stored per date inside the same per-language memory record that already lives in Google Drive. A learner upgrading from an earlier version keeps their error ledger, collocations, pedagogy, and profile exactly as they were; history starts empty and grows from the next successful turn.

**Why this priority**: Session history is learner-owned data. It must be additive and lossless, or the feature would silently damage existing Second Brain records in a product whose only durable store is the user's own Drive.

**Independent Test**: Load a memory fixture that predates history, normalize it, and assert every pre-existing field is unchanged in value and type while history is empty; then append a turn and verify the record remains valid, isolated to its language, and reloadable without diagnostics.

**Acceptance Scenarios**:

1. **US4-1**: **Given** a previously saved memory file with no history field, **When** it is normalized, **Then** the result contains an empty session list, every pre-existing field is unchanged in value and type, and a repairable-field diagnostic for `sessions` is reported once.
2. **US4-2**: **Given** a memory file with valid sessions, **When** it is normalized, **Then** every session, turn, and correction is preserved in order and no history diagnostic is reported.
3. **US4-3**: **Given** a history containing a malformed session, a duplicate session identifier, an impossible date, or a malformed turn, **When** it is normalized, **Then** only the invalid entry is dropped, valid entries survive, and one dropped-entries count is reported.
4. **US4-4**: **Given** a malformed correction inside an otherwise valid compa turn, **When** it is normalized, **Then** only that correction is dropped, the turn and its other corrections survive, and the drop is counted.
5. **US4-5**: **Given** today's session already exists, **When** the learner sends another successful turn, **Then** the turn is appended to that session and no second session is created for the same date.
6. **US4-6**: **Given** today has no session, **When** the first turn of the day succeeds, **Then** exactly one session is created with a collision-resistant identifier, today's local date in `YYYY-MM-DD`, and the learner turn plus the compa reply.
7. **US4-7**: **Given** a learner switches the target language, **When** the new language's memory loads, **Then** its history is read only from that language's file and no session from the previous language appears.
8. **US4-8**: **Given** a connected Drive session and new turns, **When** the session is saved, **Then** the file name remains `compai_memory_<lang>.json`, the serializer includes `sessions`, and existing synchronization and offline fallback behavior is preserved.
9. **US4-9**: **Given** a pre-007 backup without history, **When** it is restored, **Then** the record loads with an empty session list and a repairable-field diagnostic; **Given** a post-007 backup with history, **When** it is restored, **Then** the sessions are restored unchanged.
10. **US4-10**: **Given** a session and a later normalization of the serialized record, **When** the record is round-tripped, **Then** the parsed result is deeply equal to the input and no diagnostics are produced.
11. **US4-11**: **Given** a new learner with no stored memory, **When** the factory record is created, **Then** `sessions` is empty and the calendar shows today with no activity marks.

---

### User Story 5 - Read the whole experience in the chosen language (Priority: P1)

A Spanish-speaking learner and an English-speaking learner both use the redesigned shell. Every interface label, menu entry, footer link, calendar month, weekday, empty state, status message, and accessible name appears in their interface language, and both dictionaries expose the same structure. Learner-written and model-written content is never translated.

**Why this priority**: A redesign that adds new surfaces multiplies the chance of hardcoded copy. Zero hardcoded interface text is a non-negotiable product rule.

**Independent Test**: Switch the interface between Spanish and English across the header, drawer, footer, calendar, today view, and review mode, and assert that no interface-owned string remains in the previous language. Learner- and model-authored content is excluded per FR-047. Run the existing dictionary parity check against the new keys.

**Acceptance Scenarios**:

1. **US5-1**: **Given** the interface is Spanish, **When** the learner opens the drawer, footer, calendar, today view, and review mode, **Then** every interface-owned string and every `aria-label`, `title`, and empty-state message resolves to a Spanish dictionary entry.
2. **US5-2**: **Given** the interface is English, **When** the same surfaces render, **Then** every interface-owned string resolves to an English dictionary entry, while learner- and model-authored content is shown unchanged.
3. **US5-3**: **Given** the Spanish and English dictionaries, **When** their key structures are compared, **Then** both contain identical key paths and the existing parity check passes with the new navigation, calendar, footer, and empty-state keys included.
4. **US5-4**: **Given** a date in the calendar or session header, **When** it is displayed, **Then** it is formatted through `Intl.DateTimeFormat` using the active interface locale and contains no hardcoded day or month name.
5. **US5-5**: **Given** a session containing learner or model text, **When** the interface language changes, **Then** that content is shown unchanged.
6. **US5-6**: **Given** the interface language changes, **When** the change is applied, **Then** no write is made to the Google Drive memory file.

---

### Edge Cases

- **Legacy memory without a sessions field**: normalization initializes an empty history, preserves every existing field, and reports a repairable-field diagnostic; the learner sees no error and loses no errors or collocations.
- **Day selected without activity**: the main area shows a translated empty state for that date, keeps the return-to-today action, and never renders a panel without an empty state.
- **Target-language change while reviewing a past day**: the calendar resets to today in the newly loaded language, the review selection is discarded, and no session from the previous language is shown.
- **Midnight boundary**: a turn sent before local midnight belongs to that local date; a turn sent after local midnight is written to the new date's session and the view switches to that session. The prior date remains available only in review.
- **Malformed correction**: only the correction is dropped; the turn and its other corrections survive. A malformed session or turn is dropped at its own level. Each drop increments one dropped-entries count.
- **Invalid or impossible date**: the session is treated as malformed and dropped; the calendar falls back to today.
- **Duplicate session identifier**: the first valid occurrence is kept and the duplicate is reported as dropped.
- **Empty history for a new learner**: the calendar shows today with no activity marks and the primary view remains fully usable.
- **Drawer open during an interface-language change**: the drawer stays open, re-renders in the new language, and retains focus on the language selector.
- **No model configuration or missing API key**: today's session remains reachable and the translated configuration warning is shown; history review still works because it requires no network.
- **Unavailable Drive**: the memory is read from the local cache when present; otherwise the factory record with empty history is used. The cache is best-effort and its failure is not surfaced, because the Drive file is authoritative.
- **Failed or retried send**: a failed send persists nothing and stays UI-only; retry reuses the same turn id and never appends a duplicate learner turn.
- **OAuth popup blocked**: the attempt fails with the existing translated Drive error and no partial state is written.
- **Very long history**: only the selected date is rendered in the main area; no unbounded list of all history is rendered at once.
- **External help link opened**: the current conversation and review selection are preserved when the learner returns to the app.

## Requirements *(mandatory)*

### Current System Baseline

The redesign reuses these shipped surfaces rather than rebuilding them:

- The existing target-language selector, including preset and custom codes, validation, and one memory load per accepted change.
- The existing Drive sync badge and its states, including the translated labels and connection action.
- The existing formatter module for locale mapping and date/time formatting.
- The existing conversation thread and correction card, including the shipped correction shape and tier literals.
- The existing status announcer, empty state, error banner, badge, select, and button primitives.
- The existing per-language memory record, save, cache, backup, and restore paths.

Only two things are new at the data layer: the additive `sessions` field and its inclusion in the Drive serializer.

### Functional Requirements

#### Visual Identity and App Shell

- **FR-001**: The product MUST render its own inline vector mark next to the translated application name. The mark is decorative and MUST be hidden from assistive technology; the adjacent text supplies the accessible name.
- **FR-002**: The header MUST show, in this order, the mark with the application name, a compact target-language selector, a Drive status pill, and a menu button.
- **FR-003**: The header MUST NOT contain any navigation list or interface-language control.
- **FR-004**: The header target-language selector MUST reuse the existing selector behavior unchanged. A valid preset or custom code loads exactly one memory record and persists the choice; an invalid code loads no record and shows the existing translated validation. This is a relocation, not a rebuild.
- **FR-005**: The Drive status pill MUST reuse the existing sync badge and reflect the states local-only, syncing, saved, offline, and error. It MUST offer a connect action when local-only or disconnected and a Settings action when the state is error.
- **FR-006**: Google authorization MUST be initiated directly by a learner activation with no intervening asynchronous step before the token request.
- **FR-007**: Narrow screens are viewports at or below 480 CSS pixels; 320 pixels is the minimum tested width. On narrow screens the Drive pill collapses to an icon with an accessible name first, then the application name hides, then the target-language selector shows its language code only. Every interactive control keeps a touch target of at least 44 by 44 CSS pixels and the header never scrolls horizontally.
- **FR-008**: The footer MUST render on every view with four translated entries: quick start, Google Drive setup, model configuration, and repository.
- **FR-009**: Each footer entry MUST open an external destination in a new tab with `target="_blank"` and `rel="noopener noreferrer"`, and its accessible name MUST state that it opens in a new tab. Quick start opens the repository README; Drive setup opens `docs/google-drive-setup.md`; model configuration opens `docs/llm-setup.md`; repository opens the repository root. Opening a help link MUST NOT discard the active conversation or review selection.

#### Hidden Navigation

- **FR-010**: The navigation drawer MUST be closed by default on every viewport width, including desktop.
- **FR-011**: Activating the menu button MUST open the drawer and move focus into it. The button MUST expose its expanded state; the drawer MUST expose an accessible name.
- **FR-012**: The drawer MUST contain exactly four navigation destinations — Today's Session, Voice Bridge, Second Brain & Anki, Settings — plus a separate interface-language selector for Spanish and English.
- **FR-013**: Choosing a destination MUST activate it, close the drawer, and return focus to the menu button.
- **FR-014**: The drawer MUST close on Escape and on an outside click or tap, and MUST return focus to the menu button.
- **FR-015**: While the drawer is open, focus MUST be trapped inside the drawer and its trigger; the rest of the page MUST be inert and MUST NOT be reachable by keyboard. The trigger remains reachable so focus can return to it.
- **FR-016**: Changing the interface language MUST keep the drawer open, re-render it, and retain focus on the selector.
- **FR-017**: The active destination MUST carry `aria-current="page"`. Work areas MUST render as one labelled region with a heading; tablist and tabpanel roles are removed.

#### Session History Data

- **FR-018**: `CompAIMemory` MUST be extended with `sessions`. A record MUST NOT contain more than one session for the same local date. Each session carries an identifier, a calendar date in `YYYY-MM-DD` form, and an ordered list of turns.
- **FR-019**: Each turn MUST record `role` as `learner` or `compa`, the message text stored verbatim, and, for `compa` turns, zero or more corrections using the shipped correction shape.
- **FR-020**: A correction MUST retain `original`, `corrected`, one `tier` from `grammar`, `naturalness`, or `domain_precision`, and `explanation`. It MAY carry `explanation_locale`; when absent, the explanation is treated as immutable historical copy.
- **FR-021**: `schema_version` MUST remain `1`. `sessions` is an additive field repaired through the existing `loadMemory` normalization path with a `repaired_field` diagnostic for `sessions`. The Drive serializer MUST include `sessions`. Default memory and factory fallbacks MUST start with `sessions: []`.
- **FR-022**: Normalization MUST validate history and drop only the malformed entry at its own level: malformed session → drop the session; malformed turn → drop the turn; malformed correction → drop only that correction and keep the turn. Unknown optional fields MUST be ignored. Each drop MUST increment one dropped-entries count.
- **FR-023**: Duplicate session identifiers MUST be rejected after the first valid occurrence, and dates MUST be validated as real calendar dates in `YYYY-MM-DD` form.
- **FR-024**: A turn succeeds when the reply is a 2xx response, parses as the expected schema, and contains a non-empty compa reply; corrections may be zero or more. A successful turn MUST be appended to the session for the learner's current local date, creating exactly one session if none exists. A failed send MUST persist nothing. Retry MUST reuse the same turn id and MUST NOT append a duplicate learner turn.
- **FR-025**: Session identifiers MUST be unique within a language record and collision-resistant across devices, so sequential generation is not sufficient. Turn identifiers MUST be unique within a session and are used for rendering keys and retry identity.
- **FR-026**: History MUST remain stored in the existing per-language file `compai_memory_<lang>.json`, MUST NOT be shared across languages, and MUST be persisted, cached, backed up, and restored through the existing paths.
- **FR-027**: A pre-007 backup without `sessions` MUST restore successfully with an empty session list and a repairable-field diagnostic. A post-007 backup MUST restore its sessions unchanged. Backup validation MUST NOT require `sessions`.
- **FR-028**: Normalization on load MUST be read-only and MUST NOT write to Drive. The first save after a successful turn MAY persist the normalized record.

#### Today View and Review Mode

- **FR-029**: The default destination on every application start, reload, or target-language change MUST be today's session, regardless of any previously reviewed date.
- **FR-030**: Today's session view MUST present the composer, the conversation, and corrections as the primary content, with pedagogical controls collapsed in a secondary bar.
- **FR-031**: The pedagogical bar MUST show the stored register, domain context, and strictness when expanded and MUST write changes through the existing pedagogy update action.
- **FR-032**: Today's view MUST hydrate from today's stored session at mount and after a target-language change. The in-session thread MUST mirror into the session only when a turn succeeds. There MUST be no write-back from the view layer and no reconciliation step.
- **FR-033**: A turn sent after local midnight MUST be written to the new date's session, and the view MUST switch to that session. The prior date remains available only in review.
- **FR-034**: The application MUST render a compact calendar with a seven-day strip containing today and starting on Monday, plus a control to expand into a monthly view.
- **FR-035**: The monthly view MUST open on the current month, allow moving to the previous and next month, and keep session marks correct for the displayed month.
- **FR-036**: The set of marked dates MUST equal the set of dates with at least one saved session in the displayed period, and today MUST be distinguished without relying on colour alone.
- **FR-037**: Selecting a date with activity MUST switch the main area into a read-only review of that date's session, showing learner messages, compa replies, and corrections through the existing renderers, and MUST NOT offer new input.
- **FR-038**: Selecting a date without activity MUST show a translated empty state for that date and MUST keep the way back to today.
- **FR-039**: Review mode MUST provide a clearly labelled action that returns to today's session and clears the review selection.
- **FR-040**: Selecting an earlier date MUST NOT create, modify, or reorder stored sessions, and review mode MUST never write.
- **FR-041**: Changing the target language MUST reset the calendar to today and discard any review selection.

#### Internationalization and Accessibility

- **FR-042**: Every new interface-owned string — label, control, status, empty state, footer link, and accessible name — MUST resolve through the translation dictionaries; no literal user-facing interface text may appear in components.
- **FR-043**: The Spanish and English dictionaries MUST keep identical key structures, and the existing parity check MUST cover the new navigation, calendar, footer, and empty-state keys.
- **FR-044**: Calendar weekday names, month names, the current-date label, and each day's accessible label MUST be produced with `Intl.DateTimeFormat` from the active interface locale. Session dates MUST be parsed into local calendar components, never through UTC `Date` parsing, and date logic MUST accept the injected clock and time zone already threaded through the shell.
- **FR-045**: The interface locale is owned by the settings store and applied through `i18next.changeLanguage`. The memory record's `ui_locale` is read during load and repaired when invalid; it is not a second authority. Changing the interface locale MUST NOT write to the Drive memory file.
- **FR-046**: The drawer, calendar, and review mode MUST be fully operable by keyboard and MUST announce state changes through the existing status-announcement pattern.
- **FR-047**: Session content produced by the learner or the compa MUST NOT be translated; only interface copy follows the interface locale.

### Data Contracts

The field names, value constraints, and relationships below are normative. TypeScript declarations produced in `plan.md` MUST conform to them; file placement and translation key names are decided there.

- **StudySession**
  - `id`: non-empty string, unique inside its language record, collision-resistant across devices.
  - `date`: string matching `YYYY-MM-DD` and representing a real local calendar date. Exactly one session per date.
  - `turns`: ordered collection, oldest first.
- **SessionTurn**
  - `id`: non-empty string, unique inside its session.
  - `role`: `learner` or `compa`.
  - `content`: non-empty string, stored verbatim.
  - `corrections`: optional collection; present only for `compa` turns. Each entry uses the shipped correction shape.
- **Correction** (shipped shape, reused)
  - `original`: string supplied by the compa.
  - `corrected`: string supplied by the compa.
  - `tier`: `grammar`, `naturalness`, or `domain_precision`.
  - `explanation`: string in the learner's native language at the time of the turn.
  - `explanation_locale`: optional string identifying the explanation's language. When absent, the explanation is immutable historical copy.
- **CompAIMemory extension**
  - Adds `sessions: StudySession[]`, empty in default and factory records.
  - Keys the record by `language_config.target_language.code` and stores it in `compai_memory_<lang>.json`.
- **Normalization outcome**
  - Legacy record → same record plus `sessions: []`, with a `repaired_field` diagnostic for `sessions`.
  - Partially valid history → valid entries kept, only the malformed entry dropped, with one `dropped_entries` diagnostic for `sessions`.
- **Backup outcome**
  - Pre-007 backup → `sessions: []` plus a `repaired_field` diagnostic.
  - Post-007 backup → sessions restored unchanged.

### Key Entities

- **StudySession**: One day of practice inside one language; contains an identifier, a calendar date, and an ordered set of turns. There is one per date.
- **SessionTurn**: One message in a session, either from the learner or from the compa. Compa turns may carry corrections using the shipped correction shape.
- **CompAIMemory**: The existing per-language learner record, extended with session history while keeping error ledger, collocations, pedagogy, and profile.
- **CalendarDay**: A selectable date in the week strip or monthly view, carrying its formatted label, today flag, activity flag, and the session of that date.

## Alternatives Considered

- **History storage**: one growing per-language JSON file versus per-day files or local-only history. The single file was chosen because it preserves language isolation, the existing Drive path, and the existing backup flow; per-day files would add a new file-management surface, and local-only history would break cross-device continuity.
- **Navigation**: drawer versus persistent tab bar or URL routing. The drawer was chosen to keep one focused surface and to avoid introducing a router; the tab bar is the current model being replaced, and URL routing is a non-goal.
- **Documentation delivery**: external documented links versus an in-app viewer with translated articles. Links were chosen because the Input permits them and they avoid maintaining six translated articles inside the dictionaries.
- **History surface**: week strip plus monthly view versus a reverse-chronological date list. The calendar was chosen because the Input explicitly requests a weekly view and a monthly dropdown; the date list is recorded here as the simpler rejected option.
- **Schema handling**: keep `schema_version` at 1 with an additive field versus bumping to 2. Version 1 was chosen because the shipped validator factory-resets on any mismatch; a bump would force every older client to replace the learner's whole record.

## Risks & Mitigations

- **Verbatim transcripts in Drive and local storage**: accepted; the cache is best-effort, the Drive file is authoritative, and no transcript is sent anywhere except the learner's configured model endpoint.
- **Mixed-version clients**: accepted limit. An older client may drop `sessions` on its next save, but because `schema_version` stays 1 it will not reset the record. This is the price of not breaking every existing file.
- **Concurrent tabs or devices**: accepted single-writer, last-write-wins limit. No merge is implemented in this release.
- **Storage growth and quota**: accepted limit. There is no cap or pruning; a full local cache fails silently, and the Drive file remains the only durable copy.
- **Malformed history pruning**: mitigated by dropping only the malformed entry, keeping valid siblings, and reporting a counted notice. Normalization never writes.
- **OAuth popup blocking**: mitigated by requiring a direct learner activation before the token request.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the composer autofocused, a learner can send a composed first message with one activation; text entry is not counted as an activation.
- **SC-002**: All four navigation destinations are reachable from any view in at most two activations (open menu, choose destination).
- **SC-003**: A current-week day is reachable in one activation; any other past day is reachable in at most three activations (expand the month, move to the month, select the day).
- **SC-004**: The parity check reports zero missing keys for all new interface-owned strings in both dictionaries.
- **SC-005**: Normalizing a pre-history memory preserves every existing field's value and type, and repeated serialization and normalization of a record produce an identical parsed result with zero diagnostics.
- **SC-006**: Every control in the drawer, calendar, header, and review mode is operable by keyboard alone and exposes a translated accessible name.
- **SC-007**: A day containing 200 turns renders its review within one second on the reference device, and returning to today restores the composer within one second.
- **SC-008**: The header, drawer, and calendar cause zero horizontal scrolling at a 320 CSS-pixel viewport width.

## Assumptions

- The existing domain engine, prompt compiler, model client, Google Drive persistence, per-language isolation, settings store, and error/telemetry behavior remain unchanged except for the additive `sessions` field and its inclusion in the Drive serializer.
- The four work areas keep their behavior. "Second Brain & Anki" is the user-facing label for the existing Second Brain/Wiki area, including its Anki export. Their entry point moves behind the drawer, and the tablist/tabpanel roles are replaced by one labelled region with `aria-current` destinations.
- The application remains a single-page app with in-memory view selection; no URL routing is introduced. Review mode is not deep-linkable and resets to today on reload.
- "Today" is the learner's local calendar date at the moment a turn is sent or the calendar is rendered. Session dates are fixed data and are not re-interpreted when the learner changes time zone.
- Sessions are created only when a turn succeeds; opening the app or navigating does not persist empty sessions.
- The footer help entries open repository documentation in a new tab: the README for quick start, `docs/google-drive-setup.md` for Drive setup, `docs/llm-setup.md` for model configuration, and the repository root. The two setup documents are added to the repository as part of this feature. No documentation body is rendered inside the app or translated through the dictionaries.
- The canonical repository destination is `https://github.com/jum1d1460/compai`.
- Google Drive connection, token handling, and Drive file selection keep their current flows; authorization always starts from a direct learner activation.
- Delete, export, clear-history, retention, pruning, and multi-device merge are non-goals for this release. Transcripts persist in the per-language Drive file until the learner edits or replaces that file.
- `plan.md` MUST produce TypeScript declarations, component file names, translation key names, and test layout that conform to this specification.
