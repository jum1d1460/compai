# Feature Specification: Learning Telemetry, Localized Formatting & Anki/CSV Export

**Feature Branch**: `005-telemetry-and-export`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Feature 005: Learning Telemetry, Localized Formatting & Anki/CSV Export. Especifica sobre la base de Features 001-004: (1) Formateo localizado de fechas y números; (2) Panel de telemetría del Second Brain; (3) Exportación Anki/CSV; (4) Botón de prueba de conexión LLM en Settings; (5) paridad i18n al 100 %. Incluye contratos TypeScript exactos, criterios Given/When/Then testables con Vitest + Testing Library y casos límite."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Leer fechas y números en el idioma de la interfaz (Priority: P1)

A learner reviews the Second Brain or the synchronization state and sees every date, time, and count written the way their chosen interface language writes it. No raw `2026-12-01` or `2026-12-11T14:30:00Z` string appears anywhere in the interface, and switching the interface language immediately changes the presentation without reloading the learner's memory.

**Why this priority**: The ledger currently echoes raw ISO strings, and the top bar will gain a localized last-sync value that does not exist today. Both make a bilingual product look unfinished and are prerequisites for the telemetry panel, which must display counts and dates consistently.

**Independent Test**: Load a memory whose ledger contains `last_seen = "2026-12-01"`, render the wiki in Spanish, switch the interface to English, and assert that the date matches the runtime's `Intl.DateTimeFormat` output for each locale, that the raw ISO string never appears, and that no memory reload occurs.

**Acceptance Scenarios**:

1. **Given** a ledger entry with `last_seen = "2026-12-01"` and `ui_locale = "es"`, **When** the wiki renders, **Then** the row shows the Spanish medium date for that day (for example `1 dic 2026`), the string `2026-12-01` does not appear in the rendered output, and no exception is thrown.
2. **Given** the same entry and `ui_locale = "en"`, **When** the wiki renders, **Then** the row shows the English (US) medium date for that day (for example `Dec 1, 2026`) and the string `2026-12-01` does not appear.
3. **Given** a connected Drive session with `lastSyncedAt = "2026-12-11T14:30:00Z"` and `ui_locale = "en"`, **When** the top bar renders, **Then** it shows a localized date and time (for example `Dec 11, 2026, 2:30 PM`) and neither the raw `T` separator nor the `Z` suffix appears.
4. **Given** a ledger entry whose `last_seen` is empty, malformed, or an impossible calendar date such as `"2026-02-30"`, **When** the wiki renders, **Then** the translated unknown-date text is shown, no raw input is echoed, and no exception is thrown.
5. **Given** the interface is in Spanish, **When** the learner switches to English, **Then** every rendered date and number re-renders in English in the same session, with zero page reloads and zero memory loads.
6. **Given** the number `1234.5`, **When** it is formatted for `es` and for `en`, **Then** the outputs match the runtime's `Intl.NumberFormat` for `es-ES` and `en-US` respectively (for example `1.234,5` and `1,234.5`).
7. **Given** a date-only value, **When** it is formatted in a time zone west of UTC, **Then** the displayed calendar day is still the stored day, because date-only values are formatted in UTC.

---

### User Story 2 - Verificar la conexión con el modelo antes de estudiar (Priority: P1)

A learner configures an OpenAI-compatible endpoint and wants to know whether the URL, key, and model actually work before writing a lesson. They press a test button in Settings, CompAI sends one probe capped at five completion tokens (`max_tokens: 5`), and the learner sees a translated success message or the same typed error the Written Studio would show.

**Why this priority**: A broken endpoint currently surfaces only after the learner has written a turn. A pre-flight check removes that dead end and validates the same client factory and configuration path used by the Written Studio without changing stored settings.

**Independent Test**: Render Settings with a complete draft configuration, press the test button with a stubbed transport, and verify the first request contains `max_tokens: 5`, no learner memory content, and a translated success message. Repeat with stubbed `401`, `429`, network, timeout, malformed-body, and `400` fallback responses and verify one translated message per case.

**Acceptance Scenarios**:

1. **Given** a non-empty `baseUrl`, `model`, and a positive `timeoutMs` in the form, **When** the learner presses the test button, **Then** the first chat request contains `max_tokens: 5` and only the minimal ping, and a translated success message including the model name is announced.
2. **Given** an empty `apiKey` but a complete endpoint and model, **When** the learner tests the connection, **Then** the first keyless request is sent and the result is handled normally.
3. **Given** an empty or invalid `baseUrl`, an empty `model`, or a non-positive `timeoutMs`, **When** the learner presses the test button, **Then** zero network requests are made, the existing inline field errors are shown, and focus moves to the first invalid field.
4. **Given** the endpoint returns `401` or `403`, **When** the test resolves, **Then** the translated authentication error from `llm.errors.auth` is shown and no raw provider body or status text is rendered.
5. **Given** the endpoint returns `429`, **When** the test resolves, **Then** the translated rate-limit error from `llm.errors.rateLimit` is shown.
6. **Given** a network failure, a timeout, or a malformed model response, **When** the test resolves, **Then** the matching translated error from `llm.errors.network`, `llm.errors.timeout`, or `llm.errors.invalidJson` is shown.
7. **Given** a test is in flight, **When** the learner presses the test button again, **Then** the button is disabled, exactly one request remains in flight, and the second press makes zero additional requests.
8. **Given** the learner edits a field while a test is in flight, **When** the old result arrives, **Then** the result is discarded and no stale success or error is shown for the new draft.
9. **Given** the learner never presses save, **When** the test succeeds, **Then** the settings store is unchanged and the test used the values currently in the form.
10. **Given** an unexpected rejection that is not a typed model error, **When** the test fails, **Then** a translated generic connection-test error is shown, no unhandled rejection occurs, and the form remains editable.
11. **Given** the endpoint returns HTTP 2xx with a JSON `choices` array and `finish_reason: "length"`, `content: null`, or content parts, **When** the probe resolves, **Then** the learner sees success and no `INVALID_LLM_JSON` error is raised.
12. **Given** the endpoint rejects the capped probe with HTTP 400, **When** the probe retries once without `max_tokens` and the fallback succeeds, **Then** the learner sees success and no error. If the fallback also fails, **Then** the learner sees the generic `settings.connection.rejected` message with a model/URL/token explanation, not `llm.errors.network`.

---

### User Story 3 - Entender el progreso del Second Brain de un vistazo (Priority: P1)

A learner opens the Second Brain and immediately sees how much correction history the language record contains: recorded corrections, active versus mastered errors, the three correction tiers, the three most recurrent active patterns, and how many collocations are stored. The panel is visual but light, needs no chart library, and remains readable with a screen reader and without colour.

**Why this priority**: The ledger is a list; it does not answer "how am I doing?" A compact summary turns stored data into feedback and gives the learner a reason to keep the record curated. It depends only on data already persisted by Features 001–003.

**Independent Test**: Load a memory with five ledger entries and two collocations, render the wiki, and verify every telemetry number against an independent calculation from the same fixture, including zero-valued tiers, deterministic top-three ordering, and the collocation count.

**Acceptance Scenarios**:

1. **Given** a memory with error occurrences `3`, `7`, `4`, `7`, and `2`, **When** the panel renders, **Then** the recorded-corrections value is `23`, because recorded corrections are the sum of all ledger `occurrences`.
2. **Given** three active and two resolved ledger entries, **When** the panel renders, **Then** it shows `3` active errors and `2` mastered errors, and the sum of the three tier rows equals `5`.
3. **Given** entries in the six stored categories, **When** the panel renders, **Then** the tier breakdown uses the normative category-to-tier mapping and always renders exactly three rows in the order `grammar`, `naturalness`, `domain_precision`, including rows whose active and resolved counts are both zero.
4. **Given** active entries with occurrences `7` (last seen `2026-11-20`), `7` (last seen `2026-12-06`), and `3`, **When** the top-patterns list renders, **Then** it lists the `2026-12-06` entry first, the `2026-11-20` entry second, and the `3`-occurrence entry third.
5. **Given** more than three active entries, **When** the top-patterns list renders, **Then** it contains exactly three entries, selected by occurrences descending, then `last_seen` descending, then `id` ascending.
6. **Given** only resolved entries, **When** the panel renders, **Then** the top-patterns list is empty and the translated no-patterns message is shown, while the active and mastered counts still render correctly.
7. **Given** a memory with zero errors and zero collocations, **When** the panel renders, **Then** every count is `0`, the three tier rows render with zeros, no division-by-zero output or `NaN` appears, and the translated empty message is shown.
8. **Given** no loaded memory, **When** the wiki renders, **Then** the existing translated no-memory state is shown and the telemetry panel does not throw.
9. **Given** two stored collocations, one `learning` and one `mastered`, **When** the panel renders, **Then** the total collocation count is `2` and the mastered count is `1`.
10. **Given** the panel is visible, **When** a screen reader reads it, **Then** every value has a text label and every visual bar is decorative or accompanied by the same numeric value in text.

---

### User Story 4 - Mantener paridad total entre español e inglés (Priority: P1)

A learner switches between Spanish and English and sees every new label, hint, error, empty state, and status message in the selected language. No new component, service, or form ships a hardcoded user-facing sentence, and both dictionaries contain exactly the same key tree.

**Why this priority**: The new panel, export controls, and connection test add many strings. A single missing key produces a raw key or a fallback language in the interface, which violates the product's zero-hardcoded-copy rule.

**Independent Test**: Compare the flattened key trees of `es.json` and `en.json`, render every new component in both locales, and run the shipped literal audit over the new files; verify zero missing keys, zero empty leaves, and zero shipped dictionary sentences in source.

**Acceptance Scenarios**:

1. **Given** the new telemetry, export, connection-test, and unknown-date keys, **When** the locale parity test runs, **Then** `es.json` and `en.json` have identical key trees, every leaf is a non-empty string, and no leaf is the literal `…` placeholder.
2. **Given** a key added to only one dictionary, **When** the parity test runs, **Then** it fails with the missing key path.
3. **Given** the same key with different interpolation placeholders in the two dictionaries, **When** the parity test runs, **Then** it fails with the mismatched placeholders.
4. **Given** every new component rendered in Spanish and then in English, **When** the locale changes, **Then** all interface labels, hints, empty states, success messages, errors, and export controls change language without a reload; exported Anki card labels remain in the memory's native language because they are study content, not interface chrome.
5. **Given** the source audit over `src/components/`, `src/services/`, and `src/store/`, **When** it runs, **Then** no new user-facing dictionary sentence appears outside `src/locales/`.
6. **Given** a date or number, **When** it is formatted, **Then** month names, separators, and digits come from `Intl`, not from a hardcoded per-language lookup table.

---

### User Story 5 - Exportar errores y colocaciones a Anki (Priority: P2)

A learner wants to keep practising the same errors in Anki. They choose whether to export active errors, collocations, or both, choose CSV or TSV, and download a file that Anki imports directly: the front is the problematic phrase, the back is the corrected form plus a localized tier note and occurrence count, and the tags identify the target language and tier.

**Why this priority**: Export turns the Second Brain into portable study material and validates that the stored record is useful outside CompAI. It is P2 because it depends on a populated ledger, but it is the feature's main new output.

**Independent Test**: Build a memory with active and resolved errors plus collocations, export each scope as CSV and TSV, parse the output with a standards-compliant reader, and verify card count, field values, tags, escaping, and CJK preservation. Then export a memory with zero matching cards and verify the download action is disabled.

**Acceptance Scenarios**:

1. **Given** two active errors, one resolved error, and two collocations, **When** the learner exports with scope `active_errors`, **Then** the file contains exactly two cards, both active errors, and zero resolved errors or collocations.
2. **Given** the same memory, **When** the learner exports with scope `collocations`, **Then** the file contains exactly two collocation cards and zero error cards.
3. **Given** the same memory, **When** the learner exports with scope `both`, **Then** the file contains four cards: the two active errors followed by the two collocations in stored order.
4. **Given** an error card, **When** it is serialized, **Then** `Front` is the ledger `pattern`, `Back` contains the ledger `correction` plus the localized tier label and occurrence count, and `Tags` is `<target_language.code> <tier>` using the same telemetry tier mapping.
5. **Given** a collocation card, **When** it is serialized, **Then** `Front` is the stored `expression`, `Back` contains the stored `meaning` plus the localized collocation-status label, and `Tags` is `<target_language.code> collocation`.
6. **Given** a field containing a comma, a double quote, and a line break, **When** the export is CSV, **Then** the field is quoted, internal quotes are doubled, the line break stays inside the quoted field, and a compliant CSV reader returns the exact original text.
7. **Given** a field containing a tab and a line break, **When** the export is TSV, **Then** the field is quoted with doubled internal quotes and Anki's importer (or the Rust `csv` crate with `delimiter = '\t'`) returns the exact original text.
8. **Given** Chinese target text such as `我喜欢，学习中文` and language code `zh-CN`, **When** the export is generated, **Then** every CJK character is preserved exactly, the language code appears unchanged in the tags, and no transliteration or HTML entity encoding occurs.
9. **Given** a memory with zero active errors and no collocations, **When** the learner selects a scope, **Then** the download action is disabled, the translated empty-export message is shown, and no file is produced.
10. **Given** the download adapter rejects, **When** the learner presses download, **Then** a translated export error is shown, the panel stays usable, and no unhandled rejection occurs.
11. **Given** a target language code containing characters outside letters, digits, and hyphens, **When** the file name is built, **Then** the existing `assertLanguageCode` rejects the code with a `TypeError`, no download occurs, and the exporter does not invent a sanitized fallback name.
12. **Given** an entry whose front or back is empty after trimming, **When** cards are built, **Then** that entry is skipped, the remaining order is preserved, and the exported card count excludes it.

---

### Edge Cases

Boundary and failure cases that MUST be handled deterministically, without an unhandled rejection, a partial mutation, a raw ISO echo, or a raw provider message:

- **Memory is null**: the wiki keeps its translated no-memory state; the telemetry panel does not throw; export is disabled; the formatter returns `null` rather than throwing.
- **Memory is loaded with zero errors and zero collocations**: telemetry renders zeros and an empty-patterns message; export reports zero cards and cannot download.
- **Only resolved errors**: telemetry reports zero active errors and an empty top-patterns list; export scope `active_errors` produces zero cards.
- **Tied occurrences**: `last_seen` descending, then `id` ascending, breaks the tie deterministically.
- **More than three active errors**: only the first three by the normative order are shown; the ledger itself still lists all entries.
- **Invalid, empty, or impossible date**: formatted output is `null`, the UI shows `common.unknownDate`, and the raw value is never echoed.
- **Date-only value in a negative-offset time zone**: `formatDate` uses UTC so `"2026-12-01"` never renders as November 30.
- **Full ISO timestamp with an offset**: `formatDate` and `formatDateTime` use the supplied time zone or the client zone, so both views agree on the day. An offset timestamp near midnight is tested in both directions.
- **`NaN`, `Infinity`, `-Infinity`, `null`, or `undefined` number**: formatted output is `null`; no `NaN` string reaches the UI.
- **CSV field with comma, double quote, CR, or LF**: quoted and escaped per RFC 4180; the original text round-trips.
- **TSV field with tab, double quote, CR, or LF**: quoted and escaped with doubled quotes; the original text round-trips.
- **CJK, emoji, combining marks, and right-to-left text**: preserved exactly as stored; no normalization or transliteration is applied.
- **Empty front or back after trimming**: card is skipped; `cardCount` excludes it; no blank Anki card is produced.
- **Zero cards for the selected scope**: download is disabled and the translated empty-export message is shown; no zero-byte file is downloaded.
- **Download adapter rejects**: translated export error; panel remains usable; no unhandled rejection.
- **Invalid target-language code**: the existing `assertLanguageCode` rejects it with a `TypeError`; no file name is built and no download occurs.
- **Connection test with empty `baseUrl` or `model`**: zero requests; inline translated field errors; focus moves to the first invalid field.
- **Connection test with empty `apiKey`**: one keyless request is allowed, consistent with Features 002 and 004.
- **Connection test returns `401`/`403`, `429`, network failure, timeout, or malformed body**: exactly one translated typed error, no raw provider text.
- **Connection test pressed twice**: at most one request in flight; the button is disabled.
- **Connection test resolves after the draft changed or the view unmounted**: result is discarded; no stale status.
- **Connection test uses unsaved draft values**: the settings store is not mutated by the test.
- **Ping body contains learner content**: forbidden; the ping carries only a minimal non-learner message and `max_tokens: 5`.
- **Interface language switch while the wiki is visible**: dates, numbers, telemetry labels, export controls, and the top-bar last-sync label update; memory is not reloaded and learner content is not translated.
- **Narrow viewport with the new last-sync label**: the top bar wraps without overlap and the label remains readable.
- **Locale key exists in only one dictionary**: the parity test fails; the feature is not complete.
- **A new literal sentence is copied into a component**: the literal audit fails.

## Requirements *(mandatory)*

### Functional Requirements

#### A. Localized date and number formatting

- **FR-001**: The product MUST provide a pure formatting module at `src/services/formatters.ts` that imports no React, i18n runtime, store, DOM, network, or clock, and that never mutates its inputs.
- **FR-002**: Callers MUST pass the authoritative `settingsStore.uiLocale` (`es` or `en`) to `formatDate`, `formatDateTime`, and `formatNumber`; the formatter module MUST NOT read the store or `i18n.language`. The functions MUST use the runtime's `Intl.DateTimeFormat` and `Intl.NumberFormat` and MUST NOT contain a hardcoded month, weekday, separator, decimal-mark, or digit lookup table. `formatDate` MUST use `dateStyle: "medium"`; `formatDateTime` MUST use `dateStyle: "medium"` and `timeStyle: "short"`; neither MUST force `hour12`.
- **FR-003**: `formatDate` MUST accept a date-only `YYYY-MM-DD` value or a full ISO timestamp, and `formatDateTime` MUST accept a full ISO timestamp; both MUST reject empty, malformed, and impossible calendar values by returning `null`.
- **FR-004**: `formatDate` MUST use UTC only for date-only `YYYY-MM-DD` values so the stored calendar day is stable. For full timestamps, `formatDate` MUST use the supplied `timeZone` option or the client time zone. `formatDateTime` MUST use the supplied `timeZone` option or the client time zone.
- **FR-005**: `formatNumber` MUST return `null` for `NaN`, positive infinity, negative infinity, `null`, and `undefined`, and MUST accept standard `Intl.NumberFormatOptions`.
- **FR-006**: Formatting functions MUST NOT throw for invalid input, including an invalid `timeZone`, `currency`, or `unit` passed through the options; they MUST return `null` instead and MUST NOT return a raw ISO string as a fallback.
- **FR-007**: The wiki ledger MUST render `last_seen` through `formatDate(entry.last_seen, uiLocale)` with no forced time zone. `formatDate` applies UTC only to date-only values and uses the client or injected zone for full timestamps. When the formatter returns `null`, the UI MUST show `common.unknownDate`.
- **FR-008**: The top bar MUST render `sync.lastSyncedAt` through `formatDateTime` with the active `ui_locale` and an optional injected `timeZone` whenever the value is non-null; when the formatter returns `null`, the UI MUST show `common.unknownDate`.
- **FR-009**: The top bar MUST show the localized last-sync value only when a sync timestamp exists; it MUST NOT render an empty label or the raw ISO value.
- **FR-010**: Components in `SecondBrainWikiView`, `LedgerTable`, `TopBar`, and `SyncBadge` MUST NOT interpolate a raw `last_seen` or `lastSyncedAt` value into user-facing copy.
- **FR-011**: Switching `ui_locale` MUST re-render every formatted date and number in the new locale without reloading memory, changing the target language, or mutating the record.
- **FR-012**: The formatters MUST be fully covered by deterministic unit tests, including date-only, full ISO, offset timestamps, invalid values, zero, negative, decimal, and large numbers.

#### B. Second Brain telemetry

- **FR-013**: The product MUST provide a pure telemetry module at `src/services/telemetry.ts` that computes a `MemoryTelemetry` snapshot from a `CompAIMemory` or `null` without React, DOM, network, clock, or i18n dependencies.
- **FR-014**: `recordedCorrections` MUST equal the sum of `occurrences` across every entry in `error_ledger`, both active and resolved. The memory schema has no separate turn log; this sum counts recorded correction events, not practice turns.
- **FR-015**: `errorCount`, `activeErrors`, and `resolvedErrors` MUST count ledger entries, not occurrences, and MUST satisfy `errorCount = activeErrors + resolvedErrors`.
- **FR-016**: The telemetry MUST expose exactly three tier rows in the fixed order `grammar`, `naturalness`, `domain_precision`, each with `active`, `resolved`, `total`, and `share` values, including rows whose counts are zero. `share` MUST be a 0–1 proportion of the total and MUST be `0` when `total` is `0`.
- **FR-017**: The tier of a ledger entry MUST be derived from its stored `ErrorCategory` using the normative mapping in "Category-to-tier mapping (normative)"; the mapping MUST be exhaustive and compile-time checked.
- **FR-018**: `topPatterns` MUST filter `status === "active"`, sort with the existing `compareLedgerEntries` from `src/services/promptBuilder.ts` (`occurrences` descending, then `last_seen` descending, then `id` ascending), and `slice(0, 3)`. It MUST NOT use the prompt-budget-capped `selectActiveErrors` and MUST NOT introduce a second comparator.
- **FR-019**: `collocationCount` MUST equal the number of stored collocations, and `masteredCollocations` MUST equal the number whose status is `mastered`.
- **FR-020**: `computeTelemetry(null)` MUST return an all-zero snapshot with three zero tier rows and empty pattern and collocation collections; it MUST NOT throw.
- **FR-021**: The product MUST provide `src/components/wiki/TelemetrySummary.tsx` with the props in "Component contracts" and MUST render it in the header area of `SecondBrainWikiView` when a memory is loaded.
- **FR-022**: The panel MUST show recorded corrections, active errors, mastered errors, the three tier rows, the top three active patterns, the collocation total, and the mastered-collocation total. It MUST reuse `studio.tier.{grammar,naturalness,domain_precision}` for tier names, and use `wiki.telemetry.activeErrors`/`masteredErrors` for the two error counts; it MUST NOT duplicate tier labels under `wiki.telemetry.*`. The stored error status is `resolved`; the visible label is "Mastered".
- **FR-023**: The panel MUST use Tailwind CSS v4 utilities only; it MUST NOT add or import a charting, graphing, or data-visualization dependency.
- **FR-024**: Every visual bar MUST use `row.share * 100` as its inline percentage width and MUST be accompanied by the same value in text formatted as `formatNumber(row.share, uiLocale, { style: "percent", maximumFractionDigits: 0 })`; decorative bars MUST be hidden from assistive technology; status and tier MUST NOT be conveyed by colour alone. Every other numeric value MUST be formatted through `formatNumber` from the formatter module.
- **FR-025**: When all telemetry values are zero, the panel MUST render zero values and the translated `wiki.telemetry.empty` message without `NaN`, `Infinity`, or a division-by-zero artefact.
- **FR-026**: When no memory is loaded, `TelemetrySummary` MUST not throw and the wiki MUST retain its translated no-memory state.
- **FR-027**: When only resolved entries exist, the panel MUST show their resolved counts and the translated no-active-patterns message, and `topPatterns` MUST be empty.
- **FR-028**: Telemetry MUST be computed from the active language's memory only and MUST NOT read, merge, or infer data from another language.

#### C. Anki/CSV export

- **FR-029**: The product MUST provide a pure exporter at `src/services/ankiExporter.ts` that imports no React, DOM, network, store, clock, or i18n runtime.
- **FR-030**: `buildAnkiCards` MUST support the scopes `active_errors`, `collocations`, and `both`. `active_errors` and the error portion of `both` MUST include only ledger entries whose status is `active`; `collocations` and the collocation portion of `both` MUST include every stored collocation.
- **FR-031**: Error cards MUST use `Front = pattern`, `Back = correction + localized tier note + occurrences`, and `Tags = <target_language.code> <tier>`. The tier label and tag MUST use the same derived taxonomy. The localized tier labels are study content, not interface chrome, and MUST be resolved through `resolveAnkiLabels(native_language.code, settingsStore.uiLocale, dictionaries)`.
- **FR-032**: Collocation cards MUST use `Front = expression`, `Back = meaning + localized collocation-status note`, and `Tags = <target_language.code> collocation`. The localized collocation-status note MUST use the same `resolveAnkiLabels` result.
- **FR-033**: Card order MUST be deterministic: active errors first in stored `error_ledger` order, then collocations in stored order.
- **FR-034**: The exporter MUST skip a card when its `front` or `back` is empty after trimming, and MUST NOT emit a blank card.
- **FR-035**: CSV output MUST follow RFC 4180 field quoting: fields containing a comma, double quote, CR, or LF are wrapped in double quotes and internal double quotes are doubled; records are separated by LF; no header row is emitted; no trailing newline is emitted.
- **FR-036**: TSV output MUST use a tab delimiter and the same quote-escaping rule for tabs, double quotes, CR, and LF; records are separated by LF; no header row is emitted; no trailing newline is emitted.
- **FR-037**: The exporter MUST preserve Unicode exactly, including CJK, emoji, combining marks, and right-to-left text, and MUST NOT transliterate, HTML-escape, or normalize it.
- **FR-038**: The output MUST contain exactly three fields per card in the order `Front`, `Back`, `Tags`.
- **FR-039**: `ankiFileName` MUST accept a validated `target_language.code`, call the existing `assertLanguageCode`, and return `compai_anki_<code>_<scope>.<csv|tsv>`. The scope segment MUST be `active-errors`, `collocations`, or `both`, and the extension MUST match the format. An invalid code MUST throw the existing `TypeError`; the exporter MUST NOT invent a sanitized fallback name.
- **FR-040**: The export result MUST expose `content`, `fileName`, `cardCount`, and a MIME type of `text/csv;charset=utf-8` or `text/tab-separated-values;charset=utf-8` according to the format.
- **FR-041**: The download port MUST accept an optional MIME type so the existing JSON backup behaviour remains valid and Anki files carry a text MIME type.
- **FR-042**: `SecondBrainWikiView` MUST expose scope and format selectors and a download action; the selected scope MUST include the three values in FR-030 and the format MUST include CSV and TSV.
- **FR-043**: The download action MUST be disabled when no memory is loaded, when the selected scope produces zero cards, or while a download is in progress; it MUST show the translated empty-export message in the zero-card case.
- **FR-044**: A successful download MUST announce a translated success message including the card count; a rejected download MUST show a translated error, keep the panel usable, and produce no unhandled rejection. The Anki export MUST reuse the existing download port and a shared text-export controller (for example `useTextExport`) with the JSON backup panel, or fold its controls into the existing export section; it MUST NOT implement a second state machine, port, or default.
- **FR-045**: The export MUST contain no settings, API key, Drive token, diagnostics, sync metadata, or derived telemetry; it contains learner content and the Anki fields only.
- **FR-046**: The export MUST NOT perform a network request; it writes a local file through the injected download port only.

#### D. LLM connection test

- **FR-047**: `LLMRequest` MUST gain an optional `maxTokens` field. When it is present, the chat request body MUST include `max_tokens` with that value; when it is absent, the body MUST remain byte-for-byte compatible with Feature 002's current shape.
- **FR-048**: `maxTokens` MUST be validated as a positive finite integer before any transport call; an invalid value MUST reject with a `TypeError` containing `invalid_llm_request` and MUST NOT call the transport. Request-shape failures use the documented `invalid_llm_request` catalog; configuration failures keep the `invalid_llm_config` catalog.
- **FR-049**: `src/services/llmClient.ts` MUST export `testLLMConnection(config, deps?)`, which uses `LLMClient.probe()` to send one initial chat request containing only a minimal ping message and `max_tokens: 5`. On HTTP 400, `probe()` MUST retry exactly once without `max_tokens`; no other request shape is allowed. The probe MUST use the injected `createClient` factory when one is supplied; it MUST NOT construct an independent client path that bypasses the Written Studio's factory.
- **FR-050**: The ping MUST NOT include the active memory, prompt, transcript, corrections, API key in the body, or any learner content. The API key remains only in the authorization header. Probe success is HTTP 2xx with valid JSON containing a `choices` array; `finish_reason: "length"`, `content: null`, an empty string, and content parts MUST be treated as success. A successful fallback resolves the same way as the primary path.
- **FR-051**: `testLLMConnection` MUST return `LLMClientResult<void>`, mapping transport failures to the existing five typed `LLMError` codes and their existing `llm.errors.*` keys. Its three channels MUST be explicit: a resolved `{ ok: false, error }` for the five typed transport errors, a rejection with `TypeError` for invalid configuration, and a possible unexpected rejection for non-`LLMError` failures.
- **FR-052**: `testLLMConnection` MUST reject with a `TypeError` for an invalid client configuration, using the same `invalid_llm_config` catalog as the configured client factory; the Settings UI MUST validate first so the learner sees translated inline field errors rather than an untyped failure. An unexpected rejection MUST map to `settings.connection.error`.
- **FR-053**: `SettingsForm` MUST render a translated connection-test action in the model section, using the current draft values rather than only persisted values and the injected `createClient` factory when one is supplied.
- **FR-054**: Pressing the action with an invalid `baseUrl`, `model`, or `timeoutMs` MUST make zero requests, show the existing inline errors, and focus the first invalid field.
- **FR-055**: Pressing the action with a complete configuration MUST set a testing state, disable the action, and start exactly one probe; a second press during the probe MUST make zero additional requests. The probe MUST make the single HTTP 400 fallback described by FR-049 when the capped request returns 400.
- **FR-056**: A successful probe MUST show a translated success message containing the model name. A typed failure MUST show the translated text for the returned `LLMError.i18nKey`. If both the capped request and the single fallback fail and the final error is a `NETWORK_ERROR` with `httpStatus: 400`, the UI MUST show `settings.connection.rejected` with a generic model/URL/token explanation. An unexpected failure MUST show `settings.connection.error`.
- **FR-057**: The connection test MUST NOT save, persist, or otherwise mutate settings, memory, or Drive data.
- **FR-058**: A probe result that arrives after the draft changed, the component unmounted, or a newer probe started MUST be discarded with zero UI changes.
- **FR-059**: Every connection-test outcome MUST be announced through an `aria-live` or status region without stealing focus, and the action MUST have a non-empty accessible name in both locales.
- **FR-060**: The probe MUST use the configured `timeoutMs`; a configured timeout MUST produce `llm.errors.timeout`, not a generic network error.

#### E. Internationalization and locale parity

- **FR-061**: Every user-visible string introduced by this feature MUST exist in both `src/locales/es.json` and `src/locales/en.json` with the same key structure and the same interpolation placeholders.
- **FR-062**: The normative key tree in "Locale key contract" MUST be present in both dictionaries; every leaf MUST be non-empty and MUST NOT be copied verbatim as a placeholder or shipped as `…`.
- **FR-063**: The compile-time `LocaleKey` derivation from `en.json` MUST include every new key; a key present in a dictionary but absent from the type-level audit MUST fail the suite.
- **FR-064**: The existing dictionary parity test MUST cover every new key and MUST fail when a key, placeholder, plural form, or leaf type exists in only one locale, or when a leaf is empty.
- **FR-065**: A count embedded inside a translated sentence MUST use `i18next` interpolation with a numeric `count` for plural selection and a preformatted `formattedCount` from `formatNumber(count, uiLocale)` for display. Every standalone numeric value MUST be formatted through `formatNumber` next to its translated label.
- **FR-066**: The existing literal audit MUST extend to the new telemetry, export, connection-test, and formatter namespaces, including `src/services/`, so a dictionary sentence copied into source fails the suite.
- **FR-067**: Dates, times, and numbers MUST be localized through `Intl` and the authoritative `settingsStore.uiLocale`, not through translated month or digit tables and not through `i18n.language`.
- **FR-068**: The new UI MUST NOT hardcode a provider name, a language name, a target-language literal, or a user-facing example secret.
- **FR-069**: The Spanish and English strings MUST preserve the product's supportive "compa" register while keeping technical and professional accuracy.
- **FR-070**: A change that leaves any new key missing, empty, mismatched, or hardcoded MUST NOT be reported as complete.

#### F. Integration, privacy, and verification

- **FR-071**: The telemetry, export, and connection-test features MUST reuse Features 001–004 stores, types, validators, error mappings, and download boundaries; they MUST NOT redefine the memory schema, prompt contracts, Drive contracts, or the five typed model error codes.
- **FR-072**: New backends, analytics services, telemetry uploads, and network calls MUST NOT be introduced. Telemetry is computed in the browser and is never transmitted.
- **FR-073**: The Anki export and telemetry MUST NOT include the API key, Drive access token, Google client id, or any secret.
- **FR-074**: The connection test MUST send data only to the learner-configured `baseUrl` and only the minimal ping; it MUST NOT send the Second Brain or learner content.
- **FR-075**: `src/components/` MUST NOT call `fetch`, `Intl` through ad-hoc inline options that bypass the formatter, or Drive endpoints directly; it calls the new pure services and injected ports.
- **FR-076**: All new interactive controls MUST have an accessible name resolved from the dictionaries; icon-only controls MUST provide `aria-label` and mark decorative icons `aria-hidden`.
- **FR-077**: The new UI MUST remain usable at the project's standard desktop and narrow viewport widths; the telemetry grid, export controls, and the new top-bar last-sync label MUST wrap without overlap.
- **FR-078**: The feature MUST pass the full verification gate: all unit and component tests, strict TypeScript compilation with zero errors, and lint with zero warnings.
- **FR-079**: Tests MUST NOT depend on a live model endpoint, real Drive account, real clipboard, filesystem, or a specific host time zone; the transport, clock/time zone, download port, and stores MUST be injectable and stubbed.
- **FR-080**: The feature MUST preserve Feature 004's behaviour when the interface language changes: only chrome copy, formatted dates, formatted numbers, and export controls change; target-language memory, learner content, and exported Anki card labels are not translated or reloaded. Exported Anki card labels are study content and follow `native_language`, not `ui_locale`.

### Normative Technical Contracts

These contracts are normative because Features 001–004 already fix the memory, prompt, model, and Drive boundaries. Normative means a violation fails the verification gate. This feature MUST NOT add support beyond the minimum described here, and MUST NOT redefine the existing memory schema or the five typed model error codes.

#### Formatters (`src/services/formatters.ts`)

```ts
// src/services/formatters.ts
import type { UILocale } from '../types/memory'

export interface DateTimeFormatOptions {
  readonly timeZone?: string
}

export function formatDate(
  iso: string | null | undefined,
  locale: UILocale,
  options?: DateTimeFormatOptions,
): string | null

export function formatDateTime(
  iso: string | null | undefined,
  locale: UILocale,
  options?: DateTimeFormatOptions,
): string | null

export function formatNumber(
  value: number | null | undefined,
  locale: UILocale,
  options?: Intl.NumberFormatOptions,
): string | null
```

Behavioral notes:

- Supported inputs are `YYYY-MM-DD` and full ISO timestamps such as `2026-12-11T14:30:00Z` or `2026-12-11T14:30:00+01:00`.
- The module-private timestamp parser validates that the calendar date is real. `2026-02-30` returns `null`; it does not roll over to March. The parser is not exported; behavior is covered through `formatDate` and `formatDateTime`.
- `formatDate` uses `timeZone: "UTC"` only for date-only `YYYY-MM-DD` values. For full timestamps it uses `options.timeZone` or the client zone. `formatDateTime` uses `options.timeZone` or the client zone, and returns `null` for a date-only value because there is no time component to present.
- `formatDate` uses `dateStyle: "medium"`; `formatDateTime` uses `dateStyle: "medium"` and `timeStyle: "short"`. Neither forces `hour12`.
- Locale tags are `es-ES` and `en-US`, derived from `UILocale`; no month-name or separator table is allowed.
- `formatNumber` passes its options through to `Intl.NumberFormat` unchanged.
- `Intl.DateTimeFormat` and `Intl.NumberFormat` construction MUST be wrapped in `try/catch`; an invalid option returns `null` instead of throwing.

#### Telemetry (`src/services/telemetry.ts`)

```ts
// src/services/telemetry.ts
import type {
  CompAIMemory,
  ErrorCategory,
  ErrorLedgerEntry,
} from '../types/memory'
import type { CorrectionTier } from '../types/llm'

export interface TelemetryTierCount {
  readonly tier: CorrectionTier
  readonly active: number
  readonly resolved: number
  readonly total: number
  readonly share: number
}

export interface MemoryTelemetry {
  readonly recordedCorrections: number
  readonly errorCount: number
  readonly activeErrors: number
  readonly resolvedErrors: number
  readonly tiers: readonly [
    TelemetryTierCount,
    TelemetryTierCount,
    TelemetryTierCount,
  ]
  readonly topPatterns: readonly ErrorLedgerEntry[]
  readonly collocationCount: number
  readonly masteredCollocations: number
}

export function tierForCategory(category: ErrorCategory): CorrectionTier

export function computeTelemetry(
  memory: CompAIMemory | null,
): MemoryTelemetry
```

##### Category-to-tier mapping (normative)

The memory schema stores six `ErrorCategory` values. The three telemetry tiers are a derived projection, not a schema change.

| Stored `ErrorCategory` | Telemetry tier | Rationale |
|---|---|---|
| `grammar` | `grammar` | Explicit grammatical accuracy |
| `orthography` | `grammar` | Written-form accuracy belongs with grammar |
| `lexis` | `domain_precision` | Word choice and terminology precision |
| `register` | `naturalness` | Social appropriateness and idiomatic tone |
| `pragmatics` | `naturalness` | Contextual and interactional naturalness |
| `pronunciation` | `naturalness` | Spoken delivery and fluency |

The module's private `ERROR_CATEGORY_TIER` MUST be a `Readonly<Record<ErrorCategory, CorrectionTier>>`, so adding a category without a tier is a compile-time error. The three tier rows MUST always be emitted in the order `grammar`, `naturalness`, `domain_precision`. `computeTelemetry` MUST import `compareLedgerEntries` from `src/services/promptBuilder.ts`, filter active entries, sort with that comparator, and `slice(0, 3)` as `topPatterns`; it MUST NOT use the prompt-budget-capped `selectActiveErrors` and MUST NOT define a local comparator or a reduced pattern type.

#### Anki exporter (`src/services/ankiExporter.ts`)

```ts
// src/services/ankiExporter.ts
import type {
  CollocationStatus,
  CompAIMemory,
  UILocale,
} from '../types/memory'
import type { CorrectionTier } from '../types/llm'

export type AnkiExportScope = 'active_errors' | 'collocations' | 'both'
export type AnkiExportFormat = 'csv' | 'tsv'

export interface AnkiLabels {
  readonly tier: Readonly<Record<CorrectionTier, string>>
  readonly collocationStatus: Readonly<Record<CollocationStatus, string>>
  readonly formatOccurrences: (value: number) => string
}

export interface AnkiLabelDictionaries {
  readonly es: AnkiLabels
  readonly en: AnkiLabels
}

export function resolveAnkiLabels(
  nativeLanguageCode: string | null,
  uiLocale: UILocale,
  dictionaries: AnkiLabelDictionaries,
): AnkiLabels

export interface AnkiCard {
  readonly front: string
  readonly back: string
  readonly tags: string
}

export interface AnkiExportOptions {
  readonly scope: AnkiExportScope
  readonly format: AnkiExportFormat
  readonly labels: AnkiLabels
}

export interface AnkiExport {
  readonly content: string
  readonly fileName: string
  readonly cardCount: number
  readonly mimeType:
    | 'text/csv;charset=utf-8'
    | 'text/tab-separated-values;charset=utf-8'
}

export function buildAnkiCards(
  memory: CompAIMemory,
  scope: AnkiExportScope,
  labels: AnkiLabels,
): readonly AnkiCard[]

export function serializeAnkiCards(
  cards: readonly AnkiCard[],
  format: AnkiExportFormat,
): string

export function ankiFileName(
  langCode: string,
  scope: AnkiExportScope,
  format: AnkiExportFormat,
): string

export function buildAnkiExport(
  memory: CompAIMemory,
  options: AnkiExportOptions,
): AnkiExport
```

Card construction:

- Error card: `front` is the trimmed `pattern`; `back` is the trimmed `correction`, a newline, then `<tier label> · <labels.formatOccurrences(occurrences)>`; `tags` is `<target_language.code> <tierForCategory(category)>`. The tier label and tag therefore use the same taxonomy.
- Collocation card: `front` is the trimmed `expression`; `back` is the trimmed `meaning`, a newline, then `<collocation status label>`; `tags` is `<target_language.code> collocation`.
- `resolveAnkiLabels` lowercases the native-language primary subtag, chooses `dictionaries.es` or `dictionaries.en` for `es`/`en`, and otherwise returns the dictionary for `uiLocale`. A `null` native-language code uses `uiLocale`, so the null-memory state still has labels and a disabled download. `SecondBrainWikiView` builds the two label sets from the loaded `studio.tier.*` and `wiki.collocations.status.*` leaves, with `formatOccurrences` bound to that dictionary's locale via `formatNumber`, and passes the resolved `AnkiLabels` to the panel. The resolver stays in `ankiExporter.ts` while it remains label-only.
- An entry whose `front` or `back` trims to empty is skipped.
- `active_errors` and the error portion of `both` include only `status = "active"`. `collocations` and the collocation portion of `both` include every stored collocation.
- Stored order is preserved within each group; errors precede collocations.

Serialization:

- `serializeAnkiCards` joins fields with the delimiter and cards with `\n`, emits no header row, and emits no trailing newline.
- The module-private field escaper quotes a field only when it contains the delimiter, `"`, `\r`, or `\n`; it doubles each internal `"`. It is not exported; behavior is covered through `serializeAnkiCards` and `buildAnkiExport`.
- `buildAnkiExport` uses the private field escaper for every field and never concatenates unescaped values.
- `ankiFileName("zh-CN", "both", "csv")` is `compai_anki_zh-CN_both.csv`. The function calls `assertLanguageCode` from `src/config/languagePresets.ts`; an invalid code throws the existing `TypeError` and no fallback name is produced.

#### Download port extension (`src/types/ui.ts`)

```ts
// src/types/ui.ts
export interface DownloadPort {
  (fileName: string, content: string, mimeType?: string): Promise<void>
}
```

The existing JSON backup call remains valid with two arguments. `downloadTextFile` is the default `DownloadPort` implementation at `src/services/downloadTextFile.ts`; it MUST use the supplied MIME type, or `application/json` when none is supplied, so Anki downloads are `text/csv;charset=utf-8` or `text/tab-separated-values;charset=utf-8`.

#### Model client extension (`src/types/llm.ts`, `src/services/llmClient.ts`)

```ts
// src/types/llm.ts
export interface LLMRequest {
  readonly messages: readonly LLMMessage[]
  readonly maxTokens?: number
}

export interface LLMClient {
  readonly config: LLMClientConfig
  complete(request: LLMRequest): Promise<LLMResponse>
  completeJSON<T>(
    request: LLMRequest,
    validate: (value: unknown) => value is T,
  ): Promise<T>
  probe(): Promise<void>
}

// src/services/llmClient.ts
const CONNECTION_TEST_MAX_TOKENS = 5

export interface LLMConnectionTestDeps extends LLMClientDeps {
  readonly createClient?: (config: LLMClientConfig) => LLMClient
}

export async function testLLMConnection(
  config: LLMClientConfig,
  deps?: LLMConnectionTestDeps,
): Promise<LLMClientResult<void>>
```

Behavioural notes:

- `complete` adds `max_tokens: request.maxTokens` to the JSON body only when `maxTokens` is defined. When it is absent, the body remains exactly `{ model, messages, stream: false }`.
- `maxTokens` must be a positive finite integer; otherwise `complete` rejects with `TypeError("invalid_llm_request: maxTokens ...")` before calling the transport. Request-shape failures use the documented `invalid_llm_request` catalog; configuration failures keep `invalid_llm_config`.
- `LLMClient.probe()` sends one request with `messages = [{ role: "user", content: "ping" }]` and `maxTokens = 5`, then accepts HTTP 2xx JSON with a `choices` array regardless of `finish_reason: "length"`, `content: null`, empty content, or content parts. It resolves `void` on that path. On HTTP 400 it retries exactly once without `max_tokens`; a successful fallback also resolves `void`. If the fallback also fails, `probe()` rejects with the final typed error.
- `testLLMConnection` uses `deps.createClient ?? createLLMClient` and calls `client.probe()`. An injected `createClient` MUST enforce the same configuration validation as `createLLMClient`; the Settings UI also validates before calling.
- The ping message is a protocol literal, not user-facing copy. It is not localized and must never contain learner content.
- The probe has three explicit channels: (1) a resolved `{ ok: false, error }` for the five typed `LLMError` codes; (2) a rejection with `TypeError` for invalid configuration, which the Settings UI prevents by validating first; (3) an unexpected rejection for non-`LLMError` failures, which the UI maps to `settings.connection.error`.
- If both the capped request and the fallback fail and the final error is `NETWORK_ERROR` with `httpStatus: 400`, the UI maps it to the generic `settings.connection.rejected` message.
- Invalid client configuration is rejected before any request. The Settings UI validates first and shows translated field errors.
- Transport failures resolve through `settle` to `{ ok: false, error }` with the existing five `LLMErrorCode` values and `llm.errors.*` keys.
- Feature 005 amends Feature 002's explicit exclusion of `max_tokens` by adding the optional `LLMRequest.maxTokens` field used only for this probe. All other request-shape guarantees in Feature 002 remain unchanged.

#### Component contracts

The component blocks below omit pre-existing type imports for brevity. These types come from:

| Type | Source |
|---|---|
| `ReactElement` | `react` |
| `StoreApi`, `UseBoundStore` | `zustand` |
| `MemoryStore` | `src/store/useMemoryStore.ts` |
| `SettingsStore` | `src/store/useSettingsStore.ts` |
| `SyncStatus`, `DriveNoticeKey` | `src/store/useMemoryStore.ts` |
| `DriveErrorI18nKey`, `DriveResult`, `DriveTokenInfo` | `src/types/drive.ts` |
| `LocaleKey` | `src/types/i18n.ts` |
| `ErrorLedgerEntry`, `ErrorStatus`, `UILocale` | `src/types/memory.ts` |
| `DownloadPort` | `src/types/ui.ts` |
| `AnkiLabels` | `src/services/ankiExporter.ts` (this feature) |
| `SelectOption` | `src/components/ui/Select.tsx` |
| `LLMClient`, `LLMClientConfig`, `LLMClientDeps`, `LLMMessage`, `LLMClientResult` | `src/types/llm.ts` |

```tsx
// src/components/wiki/TelemetrySummary.tsx
import type { ReactElement } from 'react'
import type { CompAIMemory, UILocale } from '../../types/memory'

export interface TelemetrySummaryProps {
  readonly memory: CompAIMemory | null
  readonly uiLocale: UILocale
}

export function TelemetrySummary(
  props: TelemetrySummaryProps,
): ReactElement | null

// src/components/wiki/AnkiExportPanel.tsx
import type { ReactElement } from 'react'
import type { CompAIMemory, UILocale } from '../../types/memory'
import type { DownloadPort } from '../../types/ui'
import type { AnkiLabels } from '../../services/ankiExporter'

export interface AnkiExportPanelProps {
  readonly memory: CompAIMemory | null
  readonly download: DownloadPort
  readonly uiLocale: UILocale
  readonly labels: AnkiLabels
}

export function AnkiExportPanel(
  props: AnkiExportPanelProps,
): ReactElement

// src/components/views/SecondBrainWikiView.tsx
export interface SecondBrainWikiViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly downloadBackup: DownloadPort
  readonly now: () => Date
}

export function SecondBrainWikiView(
  props: SecondBrainWikiViewProps,
): ReactElement

// src/components/wiki/LedgerTable.tsx
export interface LedgerTableProps {
  readonly entries: readonly ErrorLedgerEntry[]
  readonly uiLocale: UILocale
  readonly onSetStatus: (id: string, status: ErrorStatus) => void
  readonly onDelete: (id: string) => void
}

// src/components/layout/AppShell.tsx
export interface AppShellProps {
  readonly memoryStore?: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore?: UseBoundStore<StoreApi<SettingsStore>>
  readonly requestToken?: (
    clientId: string,
  ) => Promise<DriveResult<DriveTokenInfo>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
  readonly clipboard?: ClipboardPort
  readonly downloadBackup?: DownloadPort
  readonly now?: () => Date
  readonly timeZone?: string
}

// src/components/layout/TopBar.tsx
export interface TopBarProps {
  readonly targetLanguage: string
  readonly targetOptions: readonly SelectOption[]
  readonly onTargetLanguageChange: (code: string) => void
  readonly uiLocale: UILocale
  readonly onUiLocaleChange: (locale: UILocale) => void
  readonly timeZone?: string
  readonly sync: SyncBadgeModel
  readonly onConnectDrive: () => void
  readonly connecting: boolean
  readonly onOpenSettings: () => void
  readonly className?: string
}

// src/components/settings/SettingsForm.tsx
export interface SettingsFormProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
}

// src/components/views/SettingsView.tsx
export interface SettingsViewProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
}

// src/components/hooks/useSyncBadge.ts
export interface SyncBadgeModel {
  readonly state: SyncStatus
  readonly statusKey: LocaleKey
  readonly errorKey: DriveErrorI18nKey | null
  readonly noticeKey: DriveNoticeKey | null
  readonly canConnect: boolean
  readonly lastSyncedAt: string | null
}
```

`AppShell` MUST accept one optional `downloadBackup` port, the existing `createClient` factory, and the optional `timeZone`, and MUST forward `timeZone` to `TopBar`. It MUST pass the same `createClient` factory to the Studio, Voice Bridge, and Settings views. It MUST NOT add a second download port or an independent connection-test seam. `SecondBrainWikiView` MUST pass its single `downloadBackup` port to both the backup panel and `AnkiExportPanel`; `AnkiExportPanel` MUST receive it as `download`. `TopBar` MUST read the last-sync value from `sync.lastSyncedAt`; it MUST NOT receive a second `lastSyncedAt` prop. `deriveSyncBadge` MUST include `lastSyncedAt` in its returned model, and `TopBar` MUST NOT subscribe to the store for it. `SecondBrainWikiView` MUST read `uiLocale` from `settingsStore` and pass it to `LedgerTable`, `TelemetrySummary`, and `AnkiExportPanel`. It MUST build the `es`/`en` `AnkiLabels` dictionaries from the loaded resources, resolve them with `resolveAnkiLabels(memory?.language_config.native_language.code ?? null, uiLocale, dictionaries)`, and pass the result to `AnkiExportPanel`. `TelemetrySummary` MUST return `null` when `memory` is `null`.

#### Locale key contract

Both dictionaries MUST contain this structure with non-empty, comparable user-facing translations. `…` marks a localized leaf; it is not literal content. Existing keys are shown only where this feature changes their use.

```json
{
  "common": {
    "unknownDate": "…"
  },
  "topbar": {
    "drive": {
      "lastSynced": "…"
    }
  },
  "wiki": {
    "ledger": {
      "lastSeen": "…"
    },
    "telemetry": {
      "title": "…",
      "subtitle": "…",
      "recordedCorrections": "…",
      "errors": "…",
      "activeErrors": "…",
      "masteredErrors": "…",
      "collocations": "…",
      "masteredCollocations": "…",
      "tiers": "…",
      "patterns": "…",
      "noPatterns": "…",
      "patternOccurrences": "…",
      "empty": "…"
    },
    "export": {
      "title": "…",
      "description": "…",
      "scope": "…",
      "scopeActiveErrors": "…",
      "scopeCollocations": "…",
      "scopeBoth": "…",
      "format": "…",
      "formatCsv": "…",
      "formatTsv": "…",
      "download": "…",
      "downloading": "…",
      "success": "…",
      "error": "…",
      "empty": "…",
      "cardCount": "…"
    }
  },
  "settings": {
    "connection": {
      "title": "…",
      "description": "…",
      "test": "…",
      "testing": "…",
      "ok": "…",
      "rejected": "…",
      "error": "…",
      "hint": "…"
    }
  }
}
```

The telemetry labels reuse existing keys: `studio.tier.*`, `wiki.ledger.status.{active,resolved}`, and `wiki.collocations.status.mastered`. No duplicate `wiki.telemetry.tier.*`, `wiki.telemetry.active`, `wiki.telemetry.resolved`, or `wiki.telemetry.mastered` leaves are allowed.

Interpolation requirements:

- `topbar.drive.lastSynced` MUST contain `{{date}}`.
- `wiki.ledger.lastSeen` MUST contain `{{date}}`.
- `wiki.ledger.occurrences`, `wiki.telemetry.patternOccurrences`, `wiki.export.success`, and `wiki.export.cardCount` MUST contain `{{formattedCount}}` and MUST be called with both a numeric `count` for plural selection and `formattedCount = formatNumber(count, uiLocale)` for display.
- Those four count keys MUST define `_one` and `_other` plural forms in both dictionaries.
- `settings.connection.ok` MUST contain `{{model}}`.
- Keys MUST NOT contain a raw ISO format, a provider name, or a hardcoded language pair.
- The parity audit MUST reject the literal `…` placeholder in either dictionary.

Locale key consumers:

| Key group | Consumed by |
|---|---|
| `common.unknownDate` | FR-007, FR-008 |
| `topbar.drive.lastSynced` | FR-008 |
| `wiki.ledger.lastSeen`, `wiki.ledger.occurrences` | FR-007, FR-065 |
| `wiki.telemetry.title`, `subtitle` | FR-021, FR-022 |
| `wiki.telemetry.recordedCorrections`, `errors`, `activeErrors`, `masteredErrors` | FR-014, FR-015, FR-022 |
| `wiki.telemetry.collocations`, `masteredCollocations` | FR-019, FR-022 |
| `wiki.telemetry.tiers`, `patterns`, `noPatterns`, `patternOccurrences`, `empty` | FR-016–FR-027 |
| `wiki.export.title`, `description`, `scope*`, `format*`, `download`, `downloading` | FR-042–FR-044 |
| `wiki.export.success`, `error`, `empty`, `cardCount` | FR-043, FR-044 |
| `settings.connection.title`, `description`, `test`, `testing`, `ok`, `rejected`, `error`, `hint` | FR-053–FR-059 |

#### Error-to-presentation mapping

| Typed outcome | Translation key | Offered action |
|---|---|---|
| `AUTH_ERROR` (401/403) | `llm.errors.auth` | Stay in Settings; correct the key or endpoint |
| `RATE_LIMIT` (429) | `llm.errors.rateLimit` | Retry the test |
| `NETWORK_ERROR` | `llm.errors.network` | Retry the test |
| `NETWORK_ERROR` with `httpStatus: 400` after fallback | `settings.connection.rejected` | Check the model, URL, and token settings |
| `TIMEOUT_ERROR` | `llm.errors.timeout` | Retry the test |
| `INVALID_LLM_JSON` | `llm.errors.invalidJson` | Retry the test; no raw output |
| Invalid draft field | `settings.errors.baseUrl` / `settings.errors.model` / `settings.errors.timeout` | Focus the first invalid field; no request |
| Unexpected rejection | `settings.connection.error` | Retry; no raw error text |
| Download rejected | `wiki.export.error` | Retry; panel remains usable |

### Key Entities

- **MemoryTelemetry**: The pure projection of one active `CompAIMemory` containing recorded corrections, error totals by status, three tier rows, up to three active patterns, and collocation totals.
- **TelemetryTierCount**: One row of the telemetry breakdown for a correction tier, carrying active, resolved, total, and proportional-share values.
- **AnkiCard**: One exportable card with `front`, `back`, and `tags`. Front and back are learner content; tags are target-language and tier metadata.
- **AnkiExport**: The serialized card file, its deterministic file name, its card count, and its text MIME type.
- **AnkiExportScope**: One of `active_errors`, `collocations`, or `both`, selecting which stored content becomes cards.

- **AnkiLabels**: The translated tier labels, collocation-status labels, and locale-bound occurrence formatter supplied to the pure exporter so the exporter itself stays language-agnostic. `resolveAnkiLabels` selects the native-language set or the `ui_locale` fallback.

### Verification Plan

The implementation MUST add or extend these deterministic test areas before the feature is reported complete:

- `src/test/formatters.test.ts`: date-only, full ISO, offset timestamps near midnight in both directions, pinned `medium`/`short` styles, invalid and impossible dates, invalid `timeZone`/`currency`/`unit` options, locale differences, numbers, `NaN`, infinities, and null inputs.
- `src/test/telemetry.test.ts`: empty memory, null memory, zero errors, resolved-only entries, tier mapping exhaustiveness, tied ordering, top-three cap, zero-total `share`, recorded-corrections sum, collocation totals, and a pin test that `topPatterns` equals the active entries sorted by `compareLedgerEntries` and sliced to three.
- `src/test/ankiExporter.test.ts`: all scopes, card construction, tier note and localized occurrences, tags, stored order, skipped empty cards, CSV/TSV escaping, CJK preservation, file names, invalid-code rejection, MIME types, `resolveAnkiLabels` `EN`/`es-ES`/`fr-FR` cases, and zero-card output.
- `src/test/llmClient.test.ts` (extended): `maxTokens` body presence and absence, invalid `maxTokens` rejection, `testLLMConnection` request shape, success, injected `createClient` use, `probe` truncation/null-content/parts cases, 400 fallback success, 400 fallback failure mapping, and all five typed error mappings.
- `src/test/components/TelemetrySummary.test.tsx`: labels, formatted numeric values including grouping separators inside interpolated sentences, percent `share` text, zero state, no-patterns state, accessibility, and both locales.
- `src/test/components/LedgerTable.test.tsx`: localized `last_seen`, localized occurrence counts including a value `>= 1000`, and the offset-timestamp day case.
- `src/test/components/AnkiExportPanel.test.tsx`: scope and format selection, disabled states, the single shared download port, resolved labels, success/error announcements, and no file on empty scope.
- `src/test/components/SettingsView.test.tsx` (extended): test button, unsaved draft values, invalid fields, one-in-flight, injected `createClient`, typed errors, `settings.connection.rejected` for 400 with an invalid model and for 400 after fallback, generic error, and unmount/draft-change discard.
- `src/test/components/SecondBrainWikiView.test.tsx` (extended): localized ledger dates including an offset timestamp near midnight, telemetry integration, export integration, single download port, resolved labels, null memory, and zero-error memory.
- `src/test/components/AppShell.test.tsx` (extended): `sync.lastSyncedAt` formatting and locale switch with no memory reload.
- `src/test/i18n.test.ts` and `src/test/localeParity.test.ts` (extended): new key tree, placeholders, `_one`/`_other` forms, `…` placeholder rejection, and parity.
- `src/test/noLiteralAudit.test.ts` (extended): new namespaces and `src/services/`.
- A dedicated display audit that renders the wiki and top bar and asserts that no raw ISO date or timestamp pattern appears in user-facing output.

## Alternatives Considered

### `Intl` vs a date library
`Intl.DateTimeFormat` and `Intl.NumberFormat` are built into the runtime, carry no bundle cost, and already provide `es-ES`/`en-US` output. A date library would add a dependency, a locale-data bundle, and a second formatting policy. Rejected: the feature needs only date, time, and number presentation, and the constitution already treats `Intl` as the stack's localization primitive.

### Derived tier projection vs a persisted tier field
The memory schema stores six `ErrorCategory` values. Persisting a seventh field or remapping the enum would require a schema migration, prompt-compiler changes, and a compatibility path for existing Drive files. The derived mapping is deterministic, documented, and reversible. Rejected: schema churn for a presentation-only classification.

### Native-language card labels vs `ui_locale`-only labels
The user explicitly requires Anki card notes in `native_language`. Anki cards are exported study material, not interface chrome, so they are exempt from the `ui_locale` switch. Rejected: a `ui_locale`-only rule would silently replace the learner's native language with the interface language; the independent `resolveAnkiLabels` seam keeps the distinction testable.

### `max_tokens` vs `max_completion_tokens`
The user explicitly requires a probe capped with `max_tokens: 5`. `max_completion_tokens` is a newer provider-specific spelling and would not be portable across OpenAI-compatible endpoints. A third option — probe with the Studio's existing request shape and no cap — was rejected as the primary path because it can generate a full-priced completion; the HTTP 400 fallback gives the compatibility benefit without that cost. Rejected: vendor-specific parameter names and an unbounded probe.

### Probe inside `llmClient.ts` vs a separate `useConnectionTest` hook
The client owns the endpoint normalization, headers, timeout, and typed errors. A `useConnectionTest` hook would not duplicate that transport boundary; it can call `testLLMConnection(config, { createClient })` and own only the in-flight, stale-result, and success/error state. Rejected: the probe is a single call from Settings, so inline state in `SettingsForm` is smaller today; the hook is the natural extraction if the state grows or a second caller appears.

### One specification vs split specifications
The formatter, telemetry, export, probe, and locale parity all depend on the same memory record and the same locale authority. Splitting them would duplicate the contracts and the key tree. Rejected: one coherent feature specification with a single alternatives/risks section.

## Risks & Mitigations

| Risk | Trigger | Impact | Mitigation | Verification |
|---|---|---|---|---|
| Probe false negative on a reasoning model | Endpoint rejects `max_tokens` with HTTP 400 | Learner sees a broken connection on a working endpoint | `probe` retries once without `max_tokens`; if the fallback also fails, `settings.connection.rejected` explains the model/URL/token settings | `src/test/llmClient.test.ts` 400 fallback success and failure cases |
| Probe false negative on truncated output | Provider returns `finish_reason: "length"`, `content: null`, empty content, or content parts | `INVALID_LLM_JSON` on a healthy endpoint | `probe` accepts any 2xx JSON `choices` array and resolves `void` when no string content exists | `src/test/llmClient.test.ts` truncation cases |
| Wrong calendar day | Full timestamp near midnight forced through UTC | Ledger and top bar disagree on the day | UTC is used only for date-only values; full timestamps use the client zone | `src/test/formatters.test.ts` offset-near-midnight cases |
| Host ICU variance | Browser or Node ICU data differs across environments | Date/number strings differ from the examples | Styles are pinned (`medium`/`short`); tests compare against the runtime's `Intl` output for the pinned options | `src/test/formatters.test.ts` |
| Locale authority drift | One component reads `i18n.language` while another reads `settingsStore.uiLocale` | Panel or export renders in a different locale from the surrounding chrome | FR-002/FR-067 forbid `i18n.language` as a formatting input; `uiLocale` is passed as a prop | component tests for both locales |
| Export leaks settings or secrets | A future caller passes the whole store or a token | Learner secrets leave the browser in a study file | Export accepts `CompAIMemory` only; FR-045/FR-073 and the export tests assert no settings, key, token, diagnostics, or sync metadata | `src/test/ankiExporter.test.ts` |
| Category/tier taxonomy drift | Card text says `orthography`, tag says `grammar` | Learner cannot reconcile Anki tags with card text | Card note and tag both use `tierForCategory(category)` | `src/test/ankiExporter.test.ts` orthography/pragmatics cases |
| Placeholder dictionary leaves | A locale ships the literal `…` | Raw placeholder appears in production | FR-062 and the parity audit reject `…`; the key consumer table maps every leaf | `src/test/i18n.test.ts` / `localeParity` |

## Out of Scope

- Persisting a turn counter, session history, or analytics events to memory, Drive, localStorage, or any server.
- Uploading telemetry to a remote service, crash reporting, or usage dashboards.
- AnkiConnect integration, direct deck synchronization, `.apkg` generation, media files, or deck-option management.
- Exporting resolved errors, filtering collocations by status, or letting the learner hand-edit card text before download.
- Free-text native-language explanations for ledger errors; the schema does not store them.
- Additional interface locales beyond `es` and `en`.
- Custom date/time patterns, relative-time strings ("2 days ago"), or user-selectable time zones in the UI.
- Replacing `Intl` with a date library or adding a charting library.
- Streaming the connection test, token accounting, or model-vendor-specific ping formats.
- Changing the memory schema, the prompt contracts, the Drive contracts, or the five typed model error codes.
- Authentication changes, OAuth token refresh, or background retry behaviour.
- Native mobile applications, offline service workers, and background synchronization.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of rendered wiki and top-bar states, every displayed date and time follows the active locale's conventional localized presentation, and zero raw ISO date or timestamp strings appear.
- **SC-002**: In 100% of locale-switch tests, all dates, numbers, telemetry labels, export controls, and connection-test labels re-render in the new language with zero page reloads and zero memory reloads; exported Anki card labels remain in the memory's native language by design.
- **SC-003**: For any loaded memory, 100% of telemetry values match an independent calculation from the same fixture, including the three tier rows, the top-three ordering, and the collocation totals.
- **SC-004**: In 100% of zero-error and null-memory tests, the telemetry panel and wiki render translated states with zero exceptions, zero `NaN` values, and zero raw ISO echoes.
- **SC-005**: In 100% of export tests, every card has a non-empty front, back, and tags; the selected scope is respected exactly; and no resolved error appears in `active_errors`.
- **SC-006**: In 100% of CSV/TSV round-trip tests with commas, quotes, tabs, CR, LF, Unicode, and CJK, the specified reader (RFC 4180 for CSV; Anki's importer or the Rust `csv` crate with tab delimiter for TSV) recovers the exact original field text.
- **SC-007**: In 100% of scopes with zero matching cards, the download action is disabled and zero files are produced; in 100% of successful downloads, the announced card count equals the serialized card count.
- **SC-008**: In 100% of connection-test cases, the first probe is capped at five completion tokens with no learner content; at most one fallback without `max_tokens` is sent only after HTTP 400; and each typed failure maps to exactly one translated message.
- **SC-009**: In 100% of invalid-configuration tests, the connection test sends zero requests and shows a translated field error; an empty API key still permits the initial keyless request.
- **SC-010**: The locale parity check covers 100% of the new key tree, detects 100% of injected single-locale additions, placeholder mismatches, plural-form mismatches, empty leaves, and `…` placeholders, and reports zero false positives on the shipped dictionaries.
- **SC-011**: The literal audit finds zero shipped user-facing dictionary sentences in the new component, service, and store modules.
- **SC-012**: 100% of new interactive controls have a non-empty accessible name, and 100% of asynchronous outcomes are announced through a live or status region in both locales.
- **SC-013**: 100% of new deterministic logic is unit-tested without a DOM, network, real clock, or real file system.
- **SC-014**: The full verification gate — automated tests, static type checking, and lint — exits with code `0` before this feature is reported complete.

## Assumptions

- The memory schema is unchanged. `CompAIMemory` does not persist a turn log, so `recordedCorrections` is the sum of `error_ledger[].occurrences`, which counts recorded correction events. The UI label says "Corrections recorded", not "session turns". A true practice-volume metric requires a persisted turn log, which is out of scope.
- The memory schema stores six `ErrorCategory` values, while the requested telemetry tiers are the three correction tiers. The normative mapping in this spec is a derived projection: `grammar` and `orthography` map to `grammar`; `lexis` maps to `domain_precision`; `register`, `pragmatics`, and `pronunciation` map to `naturalness`. No memory field, enum, or schema version is changed.
- "Recurring patterns" means the active ledger entries with the highest occurrence counts, not a minimum-frequency threshold. Resolved entries are excluded because they are no longer active practice targets.
- `last_seen` may be stored as a date-only `YYYY-MM-DD` value even though this feature calls it an ISO timestamp. The formatter accepts both date-only and full ISO forms. Date-only values are formatted in UTC to avoid an off-by-one day.
- This feature supersedes Feature 004's assumption that `last_seen` is displayed exactly as stored. Localized formatting is now mandatory.
- Anki cards use the ledger `pattern` as the front because it is the stored error phrase or contextual gap. The schema has no separate "example sentence" field, and adding one is out of scope.
- The error back's note is the localized tier label plus the occurrence count and the corrected form; the schema has no free-text native-language explanation field, so the card does not promise a "why" explanation. A true explanation field is a separate schema feature and is out of scope. The exporter receives `AnkiLabels` resolved by `resolveAnkiLabels` from the UI, so the pure exporter remains language-agnostic.
- The only shipped interface dictionaries are Spanish and English. When the memory's `native_language` primary subtag is `es` or `en`, the export labels use that native dictionary; for any other native language, the active `ui_locale` dictionary is the available fallback. Adding more dictionaries is out of scope for this feature.
- Exported Anki card labels are study material, not interface chrome. They follow `native_language` and are deliberately exempt from the `ui_locale` switch described by US4.4, SC-002, and FR-080. This is the explicit boundary that resolves the competing requirements.
- `collocations` scope exports every stored collocation, both `learning` and `mastered`. Filtering by collocation status is out of scope.
- `both` exports active errors plus all collocations; resolved errors are intentionally excluded from every scope in this release.
- Anki import accepts a headerless three-column CSV/TSV file. The export intentionally omits a header row and uses LF line endings with RFC 4180-style quoting. The conformance oracle for TSV is Anki's importer (or the Rust `csv` crate with `delimiter = '\t'` and default quoting), not a generic “TSV standard.”
- Feature 004 validates the custom-language input, while Feature 003's `memoryFileName` uses `assertLanguageCode` from `src/config/languagePresets.ts` for persisted file names. The exporter repeats that guard as defense in depth; an invalid code throws the existing `TypeError` instead of creating a second normalization policy.
- `testLLMConnection` sends a minimal `"ping"` protocol literal. This is not user-facing copy and is not localized.
- The user brief explicitly requires native-language Anki card notes and a probe capped at `max_tokens: 5`; these are product requirements, not team preferences.
- The probe's HTTP 400 fallback is the only allowed second request and is sent without `max_tokens`, with no learner content.
- The connection test uses the values currently in the Settings form, including unsaved edits. Testing does not save settings; the learner must still press Save.
- Feature 005 amends Feature 002's explicit exclusion of `max_tokens` by adding the optional `LLMRequest.maxTokens` field used only for the connection probe. All other request-shape guarantees in Feature 002 remain unchanged.
- An empty `apiKey` is valid for keyless OpenAI-compatible endpoints, consistent with Features 002 and 004.
- The download port gains an optional MIME type. Existing JSON backup calls remain valid, and no second download abstraction is introduced.
- The telemetry panel uses plain Tailwind CSS v4 layout primitives and inline width percentages for bars. It adds no chart, graph, or icon library beyond the existing `lucide-react` dependency.
- Tests inject the model transport, the download port, the stores, and a fixed time zone. No test depends on a live endpoint, a real Google account, real clipboard permissions, the file system, or the host machine's time zone.
- The pure formatter lives in `src/services/` because the constitution's Directory Boundaries have no `utils/` layer. It imports no React, store, DOM, or i18n runtime and keeps the pure-logic boundary unchanged.
- The governing constitution is `.specify/memory/constitution.md`. This specification conforms to the zero-backend rule, the least-privilege Drive scope, the zero-hardcoded-copy rule, the language- and model-agnostic rules, and the verification gate.
- All success metrics are evaluated by automated tests and source audits, not production telemetry, because the product ships with no backend.

