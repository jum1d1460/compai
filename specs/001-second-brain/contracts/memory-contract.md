# Contract — Memory Modules

**Feature:** `001-second-brain` | **Type:** internal TypeScript API (no network, no CLI)

This contract is what `tasks.md` tests against. Signatures are normative; bodies are not specified.

---

## Module `src/types/memory.ts`

Exports the constants, unions, entities, and result types listed in [data-model.md](../data-model.md). No runtime code other than `SCHEMA_VERSION`.

**Guarantees**

- Every interface field is `readonly`.
- No exported value is `null`-able.
- `ReasonCode` is a finite union; adding a member is a spec change.

---

## Module `src/config/defaultMemory.ts`

### `createDefaultMemory`

```ts
export function createDefaultMemory(
  targetLanguageCode: string,
  options?: FactoryOptions,
): FactoryResult;
```

**Preconditions**

- `targetLanguageCode` is a string. `''` is rejected; whitespace-only is accepted.
- `options.uiLocale`, when present, is `'es'` or `'en'`.
- `options.nativeLanguage`, when present, has a non-empty `code` and `label` and a valid `direction`.

**Postconditions**

- `memory.schema_version === SCHEMA_VERSION`.
- All six top-level fields present; ledger and collocations are `[]`.
- `preset_source === 'dedicated'` for the four preset codes, `'generic'` otherwise.
- `memory.language_config.target_language.code === targetLanguageCode`.
- Generic `label === targetLanguageCode`; dedicated `label` equals the preset label.
- Returned object is deep-frozen.

**Errors**

| Input | Outcome |
| --- | --- |
| non-string `targetLanguageCode` | throws `TypeError('invalid_target_language_code: ...')` |
| `''` | same `TypeError` |
| valid string | never throws |

**Purity**

- No clock, no random, no I/O.
- Calling twice with the same arguments returns deeply equal results.
- Does not mutate `options`.

---

## Module `src/services/memoryValidator.ts`

### `parseMemoryJson`

```ts
export function parseMemoryJson(raw: string | null): {
  readonly value: unknown;
  readonly diagnostics: readonly Diagnostic[];
};
```

- `null` or whitespace-only → `{ value: null, diagnostics: [empty_file] }`.
- BOM stripped before parsing.
- Invalid JSON → `{ value: null, diagnostics: [invalid_json] }`.
- Non-plain-object root → `{ value: <parsed>, diagnostics: [invalid_shape] }`.
- Success → `{ value, diagnostics: [] }`.
- Never throws.

### `normalizeMemory`

```ts
export function normalizeMemory(value: unknown, ctx: LoadContext): LoadResult;
```

- Applies stages 3–10 of the data-model table.
- Returns a schema-valid record and an ordered diagnostic list.
- Never throws, never mutates `value`, never writes.

### `loadMemory`

```ts
export function loadMemory(raw: string | null, ctx: LoadContext): LoadResult;
```

- Composes `parseMemoryJson` and `normalizeMemory`.
- On parse failure, returns `createDefaultMemory(ctx.activeTargetLanguage, ...).memory` with `origin: 'factory'` and the parse diagnostics.
- On `invalid_target_language_code`, returns the record whose `target_language` is `{ code: 'und', label: 'Undetermined', direction: 'ltr' }` and exactly one diagnostic. No `generic_preset` diagnostic is emitted on this path; FR-011 needs that explicit exception (see plan.md, open conflict C3).
- Never throws.

**Diagnostic ordering**

1. Record-level parse diagnostics.
2. Version diagnostics.
3. `language_mismatch`.
4. Field repairs in declaration order: `schema_version`, `language_config.*`, `pedagogy_config.*`, `learner_profile.*`.
5. Entry drops by array, then index.
6. `same_language_pair`.

**Purity**

- No access to `Date`, `crypto`, `fetch`, `localStorage`, or React.
- `ctx.today` is the only date source.

---

## Module `src/services/uiLocale.ts`

```ts
export interface LocaleSources {
  readonly cached: string | null;
  readonly browser: readonly string[] | null;
  readonly stored: string | null;
}

export function resolveUiLocale(sources: LocaleSources): {
  readonly locale: UILocale;
  readonly fallback: boolean;
};
```

- Order: supported `cached` → supported `stored` → first supported `browser` entry → `'es'`.
- Exact `es`/`en` or primary-subtag match (`en-GB` → `en`); case-insensitive.
- `fallback === true` when the result is not the cached value.
- Pure; no `navigator` access.

---

## Contract tests

Each function gets a test file covering: the happy path, every error row above, determinism (two calls deep-equal), and non-mutation (frozen or snapshot-compared input).
