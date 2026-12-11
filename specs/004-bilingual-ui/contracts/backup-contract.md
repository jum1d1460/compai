# Contract: JSON Backup Export and Import

**Feature**: `004-bilingual-ui`
**Applies to**: `src/services/memoryBackup.ts`, `src/services/downloadTextFile.ts`, `src/store/useMemoryStore.ts`, `SecondBrainWikiView`

## 1. Goals

- Export the active language's record as a file named `compai_memory_<langCode>.json` containing exactly the six `CompAIMemory` fields.
- Import a backup only when it is structurally complete, belongs to the active language, and either validates or has only field-level repairs.
- Never replace a real record with a factory default because of a truncated, empty, or foreign file.
- Persist an accepted import even when the previous load failed and the Drive file id is unknown.

## 2. Public types

```ts
// src/services/memoryBackup.ts
import type { CompAIMemory, Diagnostic, LanguageRef, UILocale } from '../types/memory'

export interface BackupOptions {
  readonly langCode: string
  readonly uiLocale: UILocale
  readonly nativeLanguage: LanguageRef
  readonly today: string
}

export type BackupValidation =
  | {
      readonly outcome: 'valid' | 'repaired'
      readonly memory: CompAIMemory
      readonly diagnostics: readonly Diagnostic[]
    }
  | {
      readonly outcome: 'invalid' | 'language_mismatch'
      readonly memory: null
      readonly diagnostics: readonly Diagnostic[]
    }

export function validateBackup(raw: string, options: BackupOptions): BackupValidation
```

Export and file naming use the existing Drive helpers directly: `serializeMemoryForDrive` and `memoryFileName`. No second serializer or file-name rule is introduced.

## 3. Structural precheck

Before calling `loadMemory`, parse the JSON and require a plain object with:

1. `schema_version` is a number.
2. `language_config` is an object.
3. `language_config.target_language` is an object.
4. `language_config.target_language.code` is a non-empty string.
5. All six top-level fields are present: `schema_version`, `language_config`, `pedagogy_config`, `learner_profile`, `error_ledger`, `collocations`.

If the JSON is empty, malformed, a non-object, an array, or misses any of the above, return:
```ts
{ outcome: 'invalid', memory: null, diagnostics: [{ code: 'invalid_shape' }] }
```

This precheck is what prevents `{}` from being repaired into a factory record.

## 4. Validation outcomes

| Condition | Outcome | Memory |
| --- | --- | --- |
| Structural precheck fails | `invalid` | `null` |
| `parseMemoryJson` reports `empty_file` or `invalid_json` | `invalid` | `null` |
| `loadMemory` reports `invalid_version` or `unsupported_future_version` | `invalid` | `null` |
| `loadMemory` reports `invalid_target_language_code` | `invalid` | `null` |
| Target code is a non-empty string and differs from `options.langCode` | `language_mismatch` | `null` |
| Only `repaired_field` and/or `dropped_entries` diagnostics | `repaired` | repaired record |
| No diagnostics | `valid` | loaded record |

`same_language_pair`, `ui_locale_fallback`, and `generic_preset` are warnings. They do not make the backup `repaired`; the confirmation may show them as notices.

## 5. Import payload semantics

An accepted backup replaces the **learning payload** of the active record:
- `pedagogy_config`
- `learner_profile`
- `error_ledger`
- `collocations`

It preserves the active record's `language_config`, including `ui_locale` and `native_language`. This prevents an import from silently changing the language of correction explanations or the interface locale.

```ts
const imported: CompAIMemory = {
  ...currentMemory,
  pedagogy_config: candidate.memory.pedagogy_config,
  learner_profile: candidate.memory.learner_profile,
  error_ledger: candidate.memory.error_ledger,
  collocations: candidate.memory.collocations,
  schema_version: candidate.memory.schema_version,
}
```

If `currentMemory` is null (failed load), the backup's `language_config` is used only after the target code has been positively matched to the active language.

## 6. Export

```ts
import { memoryFileName, serializeMemoryForDrive } from './googleDrive'

const content = serializeMemoryForDrive(memory)
const fileName = memoryFileName(activeTargetLang)
await downloadBackup(fileName, content)
```

`downloadTextFile`:
```ts
export async function downloadTextFile(fileName: string, content: string): Promise<void> {
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    anchor.click()
  } finally {
    URL.revokeObjectURL(url)
  }
}
```

Tests inject a recording `downloadBackup` and never touch `URL.createObjectURL`.

## 7. Store action

```ts
replaceMemory(memory: CompAIMemory): Promise<void>
```

Rules:
1. Reject a target-language mismatch with `TypeError('invalid_memory_replace')`; no state change.
2. Reject a value missing the six fields with `TypeError('invalid_memory_replace')`; no state change.
3. If no Drive session: commit locally and set `syncStatus: 'offline'`.
4. If a Drive session exists with a `driveFileId`: commit and schedule one debounced save.
5. If a Drive session exists but `driveFileId` is null: call `connectDrive({ accessToken })` first, which performs discovery/create, then commit and save.
6. A failed discovery leaves the imported record in memory, sets `syncStatus: 'error'`, and sets `errorKey`; it does not discard the import.

## 8. UI flow

1. User selects a `.json` file. `input type="file" accept="application/json,.json"`.
2. View reads `await file.text()` and calls `validateBackup`.
3. `invalid` → `wiki.backup.importError`; no mutation.
4. `language_mismatch` → `wiki.backup.importLanguageMismatch`; no mutation.
5. `valid` → `wiki.backup.importConfirm` with counts; confirm.
6. `repaired` → `wiki.backup.importConfirm` plus `wiki.backup.importRepaired` with `{{count}}`; confirm.
7. On confirm, call `replaceMemory(imported)`.
8. Success → `wiki.backup.importSuccess`; the table re-renders from the store.
9. Failure → `wiki.backup.importError`; the existing record remains.

The confirmation is an inline `ConfirmInline` panel (no `window.confirm`). Import is available whenever a target language is active, even if `memory` is null. Export is disabled when `memory` is null.

## 9. Security and privacy

- A backup contains no settings, API key, access token, diagnostics, sync metadata, or timestamps.
- The import path never writes a file to Drive directly; it goes through the memory store.
- The file name is derived from the validated active language code; the user-supplied file name is ignored.
- Error messages never include the file contents or a raw exception message.

## 10. Tests

- `memoryBackup.test.ts`: empty string, `{}`, `[]`, missing fields, invalid JSON, future schema, foreign language, repaired field, dropped entries, valid record.
- `useMemoryStore.test.ts` additions: `replaceMemory` language mismatch, six-field check, local mode, session with file id, session without file id, failed discovery.
- `SecondBrainWikiView.test.tsx`: export disabled without memory; export calls the port with the exact file name and six-field content; import rejection for invalid/mismatch; confirm for valid/repaired; success/failure announcements.
