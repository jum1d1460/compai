# Phase 1 Data Model — Second Brain Core

**Feature:** `001-second-brain` | **Plan:** [plan.md](./plan.md) | **Spec:** [spec.md](./spec.md)

This file is the single source of truth for the memory shape. The implementation in `src/types/memory.ts` must match it exactly; any change starts here.

---

## 1. Constants and scalar unions

```ts
export const SCHEMA_VERSION = 1;

export type UILocale = 'es' | 'en';
export type Direction = 'ltr' | 'rtl';
export type Register = 'casual' | 'neutral' | 'formal';
export type Strictness = 'lenient' | 'balanced' | 'strict';
export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type FocusArea =
  | 'pronunciation' | 'grammar' | 'vocabulary'
  | 'fluency' | 'register_formality' | 'writing';
export type ErrorCategory =
  | 'grammar' | 'lexis' | 'pronunciation'
  | 'register' | 'orthography' | 'pragmatics';
export type ErrorStatus = 'active' | 'resolved';
export type CollocationStatus = 'learning' | 'mastered';
export type PresetSource = 'dedicated' | 'generic';
```

No scalar union has a runtime enum object; all are erased at compile time, which keeps `erasableSyntaxOnly` happy.

---

## 2. Entities

### LanguageRef

| Field | Type | Rule |
| --- | --- | --- |
| `code` | `string` | Non-empty BCP-47 tag; stored verbatim |
| `label` | `string` | Non-empty endonym |
| `direction` | `Direction` | `ltr` or `rtl` |

### LanguageConfig

| Field | Type | Rule |
| --- | --- | --- |
| `ui_locale` | `UILocale` | Must be `es` or `en` |
| `native_language` | `LanguageRef` | Never `null` |
| `target_language` | `LanguageRef` | `code` must equal the active target language on load |

### PedagogyConfig

| Field | Type | Rule |
| --- | --- | --- |
| `register` | `Register` | Three-value union |
| `domain_context` | `string` | May be `''`; may not be absent |
| `strictness` | `Strictness` | Three-value union |

### LearnerProfile

| Field | Type | Rule |
| --- | --- | --- |
| `current_level` | `CEFRLevel` | One of six |
| `target_level` | `CEFRLevel` | One of six |
| `focus_areas` | `readonly FocusArea[]` | Known tokens only, original order kept |

### ErrorLedgerEntry

| Field | Type | Rule |
| --- | --- | --- |
| `id` | `string` | Non-empty; unique within the array (first wins) |
| `category` | `ErrorCategory` | Six-value union |
| `pattern` | `string` | Non-empty |
| `correction` | `string` | Non-empty |
| `occurrences` | `number` | Integer >= 1 |
| `status` | `ErrorStatus` | `active` or `resolved` |
| `last_seen` | `string` | ISO-8601 date (`YYYY-MM-DD`) |

### CollocationEntry

| Field | Type | Rule |
| --- | --- | --- |
| `id` | `string` | Non-empty; unique within the array (first wins) |
| `expression` | `string` | Non-empty |
| `meaning` | `string` | Non-empty |
| `status` | `CollocationStatus` | `learning` or `mastered` |

### CompAIMemory

| Field | Type | Rule |
| --- | --- | --- |
| `schema_version` | `number` | Integer equal to `SCHEMA_VERSION` after normalization |
| `language_config` | `LanguageConfig` | Required |
| `pedagogy_config` | `PedagogyConfig` | Required |
| `learner_profile` | `LearnerProfile` | Required |
| `error_ledger` | `readonly ErrorLedgerEntry[]` | May be empty |
| `collocations` | `readonly CollocationEntry[]` | May be empty |

No field may be `null`. Unknown top-level keys are dropped. No optional top-level fields.

---

## 3. Transport entities

```ts
export type ReasonCode =
  | 'empty_file' | 'invalid_json' | 'invalid_shape' | 'invalid_version'
  | 'unsupported_future_version' | 'language_mismatch' | 'repaired_field'
  | 'dropped_entries' | 'ui_locale_fallback' | 'generic_preset'
  | 'same_language_pair' | 'invalid_target_language_code';

export interface Diagnostic {
  readonly code: ReasonCode;
  readonly field_path?: string;
  readonly key?: string;
  readonly file?: string;
}

export type MemoryOrigin = 'stored' | 'factory';

export interface FactoryResult {
  readonly memory: CompAIMemory;
  readonly preset_source: PresetSource;
}

export interface LoadResult {
  readonly memory: CompAIMemory;
  readonly origin: MemoryOrigin;
  readonly diagnostics: readonly Diagnostic[];
}

export interface LoadContext {
  readonly activeTargetLanguage: string;
  readonly fileName: string;
  readonly uiLocale: UILocale;
  readonly nativeLanguage: LanguageRef;
  readonly label: string;
  readonly direction: Direction;
  readonly today: string;
}
```

`Diagnostic.field_path` uses dotted paths and array indices: `pedagogy_config.strictness`, `error_ledger[3].occurrences`. It is present on every `repaired_field` and `dropped_entries` diagnostic; `file` is present when the diagnostic concerns a source file.

---

## 4. Preset catalogue

```ts
export interface LanguagePreset {
  readonly code: string;
  readonly label: string;
  readonly direction: Direction;
  readonly register: Register;
  readonly strictness: Strictness;
  readonly currentLevel: CEFRLevel;
  readonly targetLevel: CEFRLevel;
  readonly focusAreas: readonly FocusArea[];
}
```

| Code | Label | Direction | Register | Strictness | Current | Target | Focus areas |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `en-US` | English (US) | ltr | neutral | balanced | B1 | B2 | pronunciation, fluency |
| `de-DE` | Deutsch | ltr | formal | strict | A2 | B1 | register_formality, grammar |
| `fr-FR` | Français | ltr | neutral | balanced | A2 | B1 | pronunciation, vocabulary |
| `zh-CN` | 中文 | ltr | neutral | strict | A1 | A2 | pronunciation, vocabulary |
| *generic* | *the target code* | ltr | neutral | balanced | A1 | A2 | vocabulary |

---

## 5. State transitions

The model has no state machine. Two derived transitions are worth naming:

1. **Load → factory fallback.** Any parse or shape failure replaces the whole record with a factory record. `origin` becomes `factory`.
2. **Load → field repair.** A valid shape with invalid leaves keeps the record, replaces only the invalid leaves, and keeps `origin = stored`.

No transition writes anywhere.

---

## 6. Validation rules and outcomes

Order is contractual. Within a stage, diagnostics follow field declaration order, then array index.

| # | Condition | Record returned | Diagnostics | `origin` |
| --- | --- | --- | --- | --- |
| 1 | `raw === null` or whitespace-only | factory | `empty_file` | `factory` |
| 2 | BOM-stripped text fails `JSON.parse` | factory | `invalid_json` | `factory` |
| 3 | Parsed value is not a plain object | factory | `invalid_shape` | `factory` |
| 4 | `schema_version` is not an integer | factory | `invalid_version` | `factory` |
| 5 | `schema_version > SCHEMA_VERSION` | factory | `unsupported_future_version` | `factory` |
| 6 | `schema_version` missing, `null`, or `0` | stored, normalized to 1 | `repaired_field` per filled gap | `stored` |
| 7 | `target_language.code !== activeTargetLanguage` | factory | `language_mismatch` | `factory` |
| 8 | Any leaf fails its rule | stored, leaf replaced | `repaired_field` + `field_path` | `stored` |
| 9 | Ledger/collocation entry fails, or id duplicates | stored, entry removed | one `dropped_entries` per array + `field_path` | `stored` |
| 10 | `native_language.code === target_language.code` | stored | `same_language_pair` | `stored` |
| 11 | Active target code is empty or non-string | factory with `code: 'und', label: 'Undetermined', direction: 'ltr'` | `invalid_target_language_code` only | `factory` |

Rules that are easy to get wrong:

- `domain_context: ''` is valid. Only absence is invalid.
- `occurrences` must be an integer >= 1; `0`, negative, and `1.5` drop the entry.
- Unknown `focus_areas` tokens are dropped individually; known tokens keep their order; all-unknown yields `[]`.
- Unknown enum values are never coerced or mapped to the nearest match.
- Future schema versions never reach field repair.

---

## 7. Diagnostic mapping

| Spec case | `code` | `field_path` / `file` |
| --- | --- | --- |
| 0-byte or whitespace file | `empty_file` | `file` |
| Truncated or invalid JSON | `invalid_json` | `file` |
| `null`, array, string root | `invalid_shape` | `file` |
| `"1"`, `1.5`, `true` version | `invalid_version` | `schema_version` |
| Version above current | `unsupported_future_version` | `schema_version` |
| Wrong `target_language.code` | `language_mismatch` | `language_config.target_language.code` |
| Any repaired leaf | `repaired_field` | leaf path |
| Dropped entries or duplicates | `dropped_entries` | `error_ledger` or `collocations` |
| Locale fallback | `ui_locale_fallback` | `language_config.ui_locale` |
| Generic preset used | `generic_preset` | `target_language.code` |
| Native equals target | `same_language_pair` | `language_config` |
| Factory rejected code | `invalid_target_language_code` | `target_language.code` |

---

## 8. Invariants

1. The returned `CompAIMemory` is always schema-valid.
2. `diagnostics` is never empty when `origin === 'factory'` and the input was not null in a first-run case — except the `invalid_target_language_code` path, which reports exactly that code.
3. `schema_version === 1` in every returned record.
4. Inputs are never mutated.
5. `LoadResult` contains no functions, no promises, and no shared mutable references to module constants.
6. The same input and context produce deeply equal output and diagnostics.
