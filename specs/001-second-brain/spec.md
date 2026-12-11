# Feature Specification: Second Brain Core & i18n Foundation

**Feature Branch**: `001-second-brain`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Feature 001: Second Brain Core & i18n Foundation. Especifica: (1) el modelo de datos estricto CompAIMemory con schema_version, language_config (ui_locale, native_language, target_language), pedagogy_config (register, domain_context, strictness), learner_profile, error_ledger y collocations; (2) la fábrica de memoria inicial por código de idioma (en-US, de-DE, fr-FR, zh-CN) con valores pedagógicos por defecto desacoplados; (3) el validador y migrador defensivo de JSON al leer archivos desde Google Drive; y (4) la configuración de i18next con diccionarios es.json y en.json verificados por paridad de claves. Incluye criterios de aceptación deterministas en formato Given/When/Then y casos límite negativos."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Memoria aislada por idioma objetivo (Priority: P1)

A learner opens CompAI for a target language they have never studied. The application creates a complete, valid memory record for that target language, with sensible pedagogical defaults, without touching any other language's memory.

**Why this priority**: Every other feature (prompt compilation, error tracking, Voice Bridge) reads from this record. Without a deterministic, isolated memory per target language, no learning session can start and no data can be persisted correctly.

**Independent Test**: Request a new memory for `de-DE` when no file exists; verify a complete record is produced whose `target_language.code` is `de-DE`, whose required fields are all populated, and whose creation does not read or write any `compai_memory_<other>.json` file.

**Acceptance Scenarios**:

1. **Given** no stored memory for target language `en-US`, **When** the learner starts a session for `en-US`, **Then** a memory record is produced with `schema_version` equal to the current schema version, `language_config.target_language.code = "en-US"`, `pedagogy_config` fully populated, a `learner_profile` with a valid current and target level, and empty `error_ledger` and `collocations` arrays.
2. **Given** an existing memory for `de-DE` and no memory for `fr-FR`, **When** the learner starts a session for `fr-FR`, **Then** a new `fr-FR` memory is produced from the `fr-FR` preset and the `de-DE` record is unchanged.
3. **Given** a request for target language `pt-BR`, which has no dedicated preset, **When** the factory builds the memory, **Then** it returns a `FactoryResult` whose `preset_source` is `generic` and whose memory uses the generic neutral preset, the loader reports a `generic_preset` diagnostic, and the factory never throws.
4. **Given** a request for target language code `""` or a non-string value, **When** the factory is invoked, **Then** it throws a `TypeError` whose message contains `invalid_target_language_code` and produces no memory record; the loader catches that error, returns the generic preset memory with `target_language` set to `{ code: "und", label: "Undetermined", direction: "ltr" }`, and reports only `invalid_target_language_code`.

---

### User Story 2 - Lectura defensiva de memoria dañada o incompleta (Priority: P1)

A learner's Drive file was truncated by a failed sync, hand-edited with a typo, or written by a newer version of the app. Instead of a crash or a blank screen, the learner still gets a usable session and a clear, non-blocking notice that defaults were applied.

**Why this priority**: The Drive file is the only persistence layer. A single unhandled parse error would make the product unusable for that learner with no recovery path in a zero-backend architecture.

**Independent Test**: Feed the loader a set of malformed inputs (empty file, invalid JSON, missing fields, wrong types, future schema version) and verify every case returns a usable memory plus a diagnostic reason, with no exception thrown and no destructive write.

**Acceptance Scenarios**:

1. **Given** a Drive file containing invalid JSON, **When** the loader reads it, **Then** it returns the factory memory for the active target language, reports the reason `invalid_json`, and does not overwrite the file.
2. **Given** a file with a valid `language_config` but a `pedagogy_config.strictness` of `"extreme"`, **When** the loader validates it, **Then** only `strictness` is replaced by the preset default, all other valid values are preserved, and the outcome reports the repaired field.
3. **Given** a file whose `schema_version` is greater than the current version, **When** the loader reads it, **Then** it returns the factory memory, reports `unsupported_future_version`, and performs zero writes to Drive.
4. **Given** a legacy file with no `schema_version` but valid known fields, **When** the loader reads it, **Then** it normalizes the record to version 1, preserves every valid known field, fills only the missing ones, and reports one `repaired_field` diagnostic per filled field.
5. **Given** a record already at the current schema version, **When** it is validated, **Then** the output is deeply equal to the input (idempotent) and no `repaired_field` diagnostic is reported.

---

### User Story 3 - Interfaz completamente traducible con paridad garantizada (Priority: P2)

A learner switches the interface language between Spanish and English. Every label, button, placeholder, error message, and accessible name changes immediately. No screen shows a raw key, a blank label, or text in the wrong language.

**Why this priority**: The product's agnosticism promise is visible first in the interface. A missing translation is an immediate, user-facing defect and a signal that hardcoded copy has leaked into components.

**Independent Test**: Load both dictionaries, assert identical key structures and placeholder sets, render the application shell in each locale, and verify every visible string resolves to a non-empty value in the selected locale.

**Acceptance Scenarios**:

1. **Given** the dictionaries `es` and `en` contain the same key set, **When** the parity check runs, **Then** it passes with zero differences.
2. **Given** a key exists only in `es`, **When** the parity check runs, **Then** it fails and names the missing key and the file that lacks it.
3. **Given** a key `studio.emptyState` exists in both files but `es` uses the interpolation placeholder `{{count}}` and `en` omits it, **When** the parity check runs, **Then** it fails and names the key and the placeholder mismatch.
4. **Given** the stored `ui_locale` is `en`, **When** the application renders, **Then** every user-visible string is the English value and no string is the literal key path.
5. **Given** the stored `ui_locale` is an unsupported value such as `"xx"`, **When** the application initializes, **Then** it resolves the locale through the FR-031 order (browser preference if supported, else Spanish), reports the fallback, and continues rendering.
6. **Given** the learner switches `ui_locale` from `es` to `en`, **When** the switch completes, **Then** visible copy updates without a page reload and the memory record's learning data is unchanged.

---

### User Story 4 - Perfiles pedagógicos por idioma sin tocar código (Priority: P3)

A learner starts German and gets formal register and strict correction by default, while a French learner gets a neutral, balanced baseline. Adding a new language later requires only a new preset entry, not changes to screens or prompts.

**Why this priority**: It differentiates the product from a single-language tutor and proves that pedagogy values are data, not code. It depends on the memory model and factory being in place.

**Independent Test**: Build the factory memory for each of `en-US`, `de-DE`, `fr-FR`, and `zh-CN` and verify each matches its declared preset exactly, with no preset value appearing as a literal in any other layer.

**Acceptance Scenarios**:

1. **Given** the preset catalogue, **When** the factory builds `de-DE`, **Then** `register = "formal"` and `strictness = "strict"` exactly as declared by the German preset.
2. **Given** the preset catalogue, **When** the factory builds `zh-CN`, **Then** `pedagogy_config.strictness = "strict"`, `current_level = "A1"`, and the language direction is `ltr`.
3. **Given** a learner edits `pedagogy_config.domain_context` to `"software engineering"` and saves, **When** the memory is reloaded, **Then** the edited value survives and is not replaced by the preset default.
4. **Given** a learner clears `domain_context` to the empty string, **When** the memory is validated, **Then** the empty string is accepted as a valid "no domain" value rather than treated as a missing field.

---

### Edge Cases

Negative and boundary cases that MUST be handled without throwing and without data loss beyond the explicitly repaired field:

- **Empty file** (0 bytes): factory memory, reason `empty_file`, no write.
- **Whitespace-only file**: factory memory, reason `empty_file`, no write.
- **File containing `null`**, a bare array, or a bare string instead of an object: factory memory, reason `invalid_shape`, no write.
- **Invalid JSON** (trailing comma, truncated object, unescaped quote): factory memory, reason `invalid_json`, no write.
- **UTF-8 BOM prefix**: parsed normally; BOM is not treated as invalid JSON.
- **Duplicate JSON keys**: the last occurrence wins deterministically; no exception.
- **`schema_version` missing or `null`**: treated as legacy version 0 and normalized to version 1; each filled gap is reported as `repaired_field`.
- **`schema_version` not an integer** (`"1"`, `1.5`, `true`): factory memory, reason `invalid_version`; no coercion.
- **`schema_version` greater than current**: factory memory, reason `unsupported_future_version`, zero writes.
- **`schema_version` negative**: factory memory, reason `invalid_version`.
- **Unknown extra top-level keys**: ignored on load and not persisted on save (strict model).
- **`language_config.target_language.code` differs from the active target language**: file content is rejected, factory memory is returned, reason `language_mismatch`; the file is left untouched.
- **Missing `language_config` entirely**: language configuration is rebuilt from the active target code and preset; the rest of the valid record is preserved.
- **`native_language` and `target_language` are identical**: accepted, reported as a non-blocking warning `same_language_pair`.
- **Invalid `direction`** (anything other than `ltr`/`rtl`): replaced by the preset direction; the language code itself is preserved.
- **`focus_areas` containing unknown tokens**: unknown tokens are dropped, known tokens preserved, order preserved; if all tokens are unknown the result is an empty array.
- **`error_ledger` entry missing a required field** (`id`, `category`, `pattern`, `correction`): that entry is dropped entirely; sibling entries are preserved.
- **Duplicate `error_ledger` ids**: the first occurrence in array order is kept, later duplicates are dropped, and the drop is reported.
- **`error_ledger` `occurrences` = 0, negative, or non-integer**: entry dropped.
- **`collocations` entry missing `expression` or `meaning`**: entry dropped.
- **Unsupported `ui_locale`** (`"xx"`, `""`, non-string): resolved through the FR-031 order (browser preference if supported, else Spanish); report `ui_locale_fallback`.
- **Key missing from the active dictionary but present in the fallback dictionary**: fallback value is rendered; a diagnostic is reported.
- **Key missing from both dictionaries**: the key path is rendered and a diagnostic is reported; no exception.
- **Locale file with a non-string leaf** (number, object, array): parity check fails and names the offending key.
- **Empty string leaf in either locale**: parity check fails and names the offending key.

## Requirements *(mandatory)*

### Functional Requirements

#### A. Memory data model

- **FR-001**: The system MUST define a single strict memory record type, `CompAIMemory`, composed of exactly six top-level fields—`schema_version` plus five content sections: `language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, and `collocations`—with no optional top-level field.
- **FR-002**: `schema_version` MUST be an integer. The current version MUST be `1`, exposed as a single named constant used by validation, normalization, and the factory.
- **FR-003**: `language_config` MUST contain `ui_locale` (a supported UI locale token: `es` or `en`) and `native_language` and `target_language`, each a language reference with `code` (BCP-47 string), `label` (human-readable endonym), and `direction` (`ltr` or `rtl`).
- **FR-004**: `pedagogy_config` MUST contain `register` (one of `casual`, `neutral`, `formal`), `domain_context` (a string that MAY be empty), and `strictness` (one of `lenient`, `balanced`, `strict`).
- **FR-005**: `learner_profile` MUST contain `current_level` and `target_level` (each one of `A1`, `A2`, `B1`, `B2`, `C1`, `C2`) and `focus_areas` (an ordered array drawn from `pronunciation`, `grammar`, `vocabulary`, `fluency`, `register_formality`, `writing`).
- **FR-006**: `error_ledger` MUST be an array of error entries, each with `id` (non-empty unique string), `category` (one of `grammar`, `lexis`, `pronunciation`, `register`, `orthography`, `pragmatics`), `pattern` (non-empty string), `correction` (non-empty string), `occurrences` (integer greater than or equal to 1), `status` (`active` or `resolved`), and `last_seen` (ISO-8601 date string).
- **FR-007**: `collocations` MUST be an array of entries, each with `id` (non-empty unique string), `expression` (non-empty string), `meaning` (non-empty string), and `status` (`learning` or `mastered`).
- **FR-008**: The system MUST NOT store `null` for any field listed above; absence is represented by omission only for optional fields, and by an empty string or empty array where the field is defined as a collection or free-text value.

#### B. Memory factory and language presets

- **FR-009**: The system MUST expose a memory factory that, given a non-empty string target language code, returns a `FactoryResult` containing a complete, valid `CompAIMemory` with zero missing required values. A non-string or empty code MUST throw a `TypeError` whose message contains `invalid_target_language_code` and MUST produce no record.
- **FR-010**: The system MUST provide dedicated presets for `en-US`, `de-DE`, `fr-FR`, and `zh-CN`, each declaring register, strictness, current level, target level, focus areas, direction, and the target-language endonym as `label`. Presets MUST conform to the following exact defaults:

| Target code | Register | Strictness | Current level | Target level | Focus areas | Direction |
|-------------|----------|------------|---------------|--------------|-------------|-----------|
| `en-US` | `neutral` | `balanced` | `B1` | `B2` | `pronunciation`, `fluency` | `ltr` |
| `de-DE` | `formal` | `strict` | `A2` | `B1` | `register_formality`, `grammar` | `ltr` |
| `fr-FR` | `neutral` | `balanced` | `A2` | `B1` | `pronunciation`, `vocabulary` | `ltr` |
| `zh-CN` | `neutral` | `strict` | `A1` | `A2` | `pronunciation`, `vocabulary` | `ltr` |

Target-language labels MUST be `English (US)` for `en-US`, `Deutsch` for `de-DE`, `Français` for `fr-FR`, and `中文` for `zh-CN`. The default native language (`es`) MUST carry the label `Español`.

- **FR-011**: For any target code without a dedicated preset, the factory MUST use a generic neutral preset (`neutral`, `balanced`, `A1`, `A2`, `vocabulary`, `ltr`) whose `label` is the target code itself, and the loader MUST report a `generic_preset` diagnostic.
- **FR-012**: The factory MUST initialize `error_ledger` and `collocations` to empty arrays and `domain_context` to an empty string, and MUST NOT invent learner history.
- **FR-013**: The factory MUST accept an optional native language reference and an optional UI locale. When `ui_locale` is absent it MUST use the locale resolver defined in FR-031. When the native language is absent it MUST default to Spanish with direction `ltr`. These defaults MUST live only in the preset/configuration layer, and the terminal `es` literal MUST appear only inside the FR-031 resolver.
- **FR-014**: Preset values MUST NOT be duplicated as literals in screens, prompts, stores, or services; every consumer MUST read them from the memory record.

#### C. Defensive validation, normalization, and loading

- **FR-015**: Every load MUST return a result containing a usable `CompAIMemory`, the origin of that memory (`stored` or `factory`), and an ordered list of diagnostics, each with a stable machine-readable reason code. Each diagnostic MUST conform to the `Diagnostic` entity defined in Key Entities. The loader accepts the active target-language code and an injectable read boundary that returns the raw text of `compai_memory_<code>.json` or a not-found result. The loader performs no network call; tests inject the boundary.
- **FR-016**: Loading MUST never throw for malformed content. Missing, empty, unparseable, wrongly shaped, or partially valid content MUST degrade to the factory memory or to a field-level repair, never to an unhandled error.
- **FR-017**: The loader MUST distinguish and report at least these reason codes: `empty_file`, `invalid_json`, `invalid_shape`, `invalid_version`, `unsupported_future_version`, `language_mismatch`, `repaired_field`, `dropped_entries`, `ui_locale_fallback`, `generic_preset`, `same_language_pair`, `invalid_target_language_code`.
- **FR-018**: Field-level repair MUST be surgical: an invalid field is replaced by its preset/factory value while every other valid value in the record is preserved.
- **FR-019**: The validator MUST NOT coerce types. A numeric string MUST NOT become a number, a number MUST NOT become a string, and a partially valid enum MUST NOT be mapped to its closest match.
- **FR-020**: A record whose `schema_version` exceeds the current version MUST be treated as unsupported: the loader MUST return the factory memory and MUST NOT write to the source file.
- **FR-021**: A record with a missing, `null`, or `0` `schema_version` MUST be treated as legacy version 0 and normalized to version 1: every valid known field is preserved, genuine gaps are filled from the preset, and each filled field is reported as `repaired_field`.
- **FR-022**: Normalization MUST be a pure function: deterministic, side-effect free, non-mutating of its input, and idempotent at version 1.
- **FR-023**: Normalization MUST preserve every valid known field; it MUST fill only genuinely missing fields and MUST record each filled field as a `repaired_field` diagnostic.
- **FR-024**: This feature ships no versioned migration registry. A future schema version MUST add its own explicit migration step; if that step is unavailable, the loader MUST return the factory memory with reason `invalid_version`.
- **FR-025**: A stored record whose `target_language.code` does not match the active target language MUST be rejected as `language_mismatch` without being modified.
- **FR-026**: A rejected or repaired record MUST NOT be written back to Drive as part of the load operation; persistence is a separate, explicit user action.

#### D. Interface localization and dictionary parity

- **FR-027**: Every user-visible string MUST resolve from the locale dictionaries; the system MUST contain no literal user-facing copy in components, stores, or services, including `aria-label`, `alt`, placeholder, tooltip, and error text.
- **FR-028**: The system MUST ship exactly the UI locales `es` and `en`, each as a nested dictionary of non-empty string leaves.
- **FR-029**: The two dictionaries MUST have identical key structures: the same set of leaf paths, the same interpolation placeholder sets per key, and the same plural categories per pluralized key. Plural-category comparison applies only to keys that carry i18next plural suffixes; the shipped dictionaries contain none in this feature.
- **FR-030**: A parity check MUST fail, naming the key and the offending file, when a key exists in only one dictionary, when a placeholder differs, when a plural category differs, when a leaf is not a string, or when a leaf is an empty string. A plural-category mismatch is reported only for keys that carry plural suffixes.
- **FR-031**: On initialization, the UI locale MUST be resolved in this order: a supported `ui_locale` cached in local settings, else the browser's preferred language if it matches a supported locale, else `es`. After the active memory loads, a supported stored `ui_locale` wins and updates the cached value; if it differs from the pre-load locale, the UI switches without a reload (FR-033). An unsupported stored value is treated as absent, so the browser preference is consulted before the `es` fallback, and the fallback is reported as `ui_locale_fallback`. A browser language matches only on an exact `es`/`en` tag or a regional tag whose primary subtag is `es`/`en` (for example `en-GB` resolves to `en`). This resolver MUST be the only place that names a default locale, and the implementation MUST configure i18next (`fallbackLng`, `missingKeyHandler`) to deliver this order; a parallel locale resolver MUST NOT be built.
- **FR-032**: When a key is missing from the active dictionary but present in the fallback dictionary (the terminal locale of the FR-031 resolver), the fallback value MUST be rendered and a diagnostic reported. When missing from both, the key path MUST be rendered and a diagnostic reported. Missing-key rendering MUST use the i18next missing-key hook; a parallel lookup MUST NOT be built.
- **FR-033**: Changing `ui_locale` MUST update all visible copy without a page reload and MUST NOT alter learning data in the memory record.
- **FR-034**: Locale files MUST be the single source of truth for copy; Markdown or Wiki documentation displayed in the product MUST also resolve from the dictionaries.
- **FR-035**: The parity check MUST be a test in the existing Vitest suite, so `pnpm test:run` fails when parity is broken; no separate build script is introduced.

### Key Entities

- **CompAIMemory**: The root learning record for one target language. Contains the schema version, language configuration, pedagogy configuration, learner profile, error ledger, and collocations. One record per target language, isolated by language.
- **LanguageConfig**: The language triple: interface locale, native language, and target language. Each language is identified by code, label, and writing direction.
- **LanguageRef**: A language identifier with `code`, `label`, and `direction`.
- **PedagogyConfig**: The pedagogical contract: `register`, `domain_context`, and `strictness`. Drives tone and correction severity downstream.
- **LearnerProfile**: Current level, target level, and ordered focus areas.
- **ErrorLedgerEntry**: One recurring learner error with category, pattern, correction, occurrence count, status, and last-seen date.
- **CollocationEntry**: One target-language collocation with expression, native-language meaning, and learning status.
- **LanguagePreset**: A named set of default pedagogy and profile values keyed by target language code, plus a generic neutral fallback.
- **LoadResult**: The outcome of a defensive read: usable memory, origin, and ordered diagnostics.
- **FactoryResult**: The factory's return value: `{ memory, preset_source }`, where `preset_source` is `dedicated` or `generic`.
- **ActiveTargetLanguage**: The target-language code the learner selected for the current session. The caller passes it to the loader; it selects the preset, the memory file, and the `language_mismatch` comparison.
- **Diagnostic**: One load observation: `{ code, field_path?, key?, file? }`, where `code` is a FR-017 reason code and the optional fields locate the repaired field, dictionary key, or source file.
- **LocaleDictionary**: A nested map of stable keys to non-empty localized strings for one UI locale.

### Out of Scope

- Writing or syncing memory files to Google Drive. The real Drive client (OAuth, file discovery) is a later feature; this spec covers only the injectable read boundary defined in FR-015.
- Prompt compilation for the Written Studio or Voice Bridge.
- Error-ledger update rules produced by model feedback.
- Languages beyond the four presets plus the generic fallback.
- Third UI locale beyond `es` and `en`.
- Conflict resolution across multiple devices.
- Visual design, layout, or styling of the screens that consume these strings.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the malformed-input cases for every reason code in FR-017 that the input can produce, including every negative case in Edge Cases, yield a usable memory record and a diagnostic, with zero unhandled errors; the loader exposes no write path.
- **SC-002**: A learner can start a session for any of the four preset languages with a complete record on the first attempt, with zero missing required fields, in 100% of attempts.
- **SC-003**: Switching the interface language updates 100% of visible strings, with zero raw keys, zero blank labels, and zero strings left in the previous language.
- **SC-004**: The dictionary parity check detects 100% of injected single-side key additions, placeholder mismatches, plural-category mismatches, non-string leaves, and empty leaves, and reports zero false positives on the shipped dictionaries.
- **SC-005**: Re-validating an already-current memory produces a deeply equal record and reports no `repaired_field`, in 100% of cases (idempotence).
- **SC-006**: A record with a future schema version is returned as an unsupported record while the loader exposes no write path, with zero data loss on the original file, verified for 100% of tested future versions.
- **SC-007**: Adding a new language requires creating one preset entry and zero edits to screens, prompts, or stores, demonstrated by a review of the changed files for one new language.
- **SC-008**: A repository audit finds zero user-visible string literals outside the locale dictionaries in the covered interface surface.

## Assumptions

- Only `es` and `en` are in scope as interface locales; `ui_locale` therefore accepts only those two tokens, while native and target languages accept any valid BCP-47 code. The FR-031 resolver is the single source of the default locale.
- The current schema version is `1`; the only legacy shape that must be normalized is the unversioned/`0` shape. Versioned migration starts with the second schema version.
- Target language study levels are normalized to the `A1`–`C2` scale for every language, including `zh-CN`, to keep one comparison space; a language-specific level system is out of scope.
- Error and collocation identifiers are expected to be unique by construction; when they are not, first-occurrence-wins is the defined behavior.
- Dates in the ledger are ISO-8601 date strings without timezone normalization at this stage.
- The memory file naming convention `compai_memory_<lang_code>.json` is fixed by the project constitution and is treated as an external contract.
- The governing constitution is `AGENTS.md` at the repository root; this specification conforms to §4.A (i18n dictionaries) and §4.B (Drive persistence).
- The Google Drive read boundary is injectable and stubbed in tests; no test depends on a real Drive account or network.
- The i18n runtime, test runner, and type system are fixed by the project constitution; this specification constrains behavior, not those choices.
- The locale cache lives in browser-local settings and is not part of the memory record's learning data. It exists so the first paint can be localized before the Drive read completes.
- Empty `domain_context` means "no specialized domain" and is valid; only the absence of the field is invalid.
- Metrics are evaluated by automated tests and a repository audit, not by production telemetry, because the product ships with no backend.
