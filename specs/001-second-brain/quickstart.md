# Quickstart — Validating the Second Brain Foundation

**Feature:** `001-second-brain` | **Plan:** [plan.md](./plan.md)

A run guide, not an implementation. It proves the four modules behave as [data-model.md](./data-model.md), [contracts/memory-contract.md](./contracts/memory-contract.md), and [contracts/i18n-contract.md](./contracts/i18n-contract.md) specify.

---

## Prerequisites

1. `pnpm` installed. This repo uses `pnpm` only.
2. Dependencies installed: `pnpm install`.
3. **Fix repository drift first** (plan prerequisite R0). The gate cannot pass until:
   - `tsconfig.app.json` adds `"strict": true`;
   - the Vite major is aligned to the constitution (6) or the constitution is amended;
   - `tsc --noEmit` is replaced with a command that actually checks the projects (`tsc -b --noEmit`).

Verify: `pnpm tsc -b --noEmit` exits `0`.

---

## Verify the feature

Run from the repository root:

```bash
pnpm test:run          # unit tests + parity test
pnpm tsc -b --noEmit   # strict type check
pnpm oxlint            # zero warnings
```

Expected: three exit codes `0`, no skipped tests.

---

## Scenario checklist

Each row is one Vitest case. The expected outcome is the record and the diagnostic list, in order.

| # | Input | Expected |
| --- | --- | --- |
| 1 | `createDefaultMemory('de-DE')` | `register: 'formal'`, `strictness: 'strict'`, levels `A2`/`B1`, focus `['register_formality','grammar']`, `preset_source: 'dedicated'` |
| 2 | `createDefaultMemory('zh-CN')` | `label: '中文'`, `direction: 'ltr'`, levels `A1`/`A2` |
| 3 | `createDefaultMemory('pt-BR')` | generic preset, `label: 'pt-BR'`, `preset_source: 'generic'` |
| 4 | `createDefaultMemory('')` | throws `TypeError` containing `invalid_target_language_code` |
| 5 | `loadMemory(null, ctx('de-DE'))` | factory record for `de-DE`, `origin: 'factory'`, `[empty_file]` |
| 6 | `loadMemory('   ', ctx)` | same as 5 |
| 7 | `loadMemory('{"a":', ctx)` | factory record, `[invalid_json]` |
| 8 | `loadMemory('[]', ctx)` | factory record, `[invalid_shape]` |
| 9 | record with `schema_version: 2` | factory record, `[unsupported_future_version]` |
| 10 | record with `schema_version: '1'` | factory record, `[invalid_version]` |
| 11 | record with no `schema_version`, otherwise valid | stored record normalized to 1, `repaired_field` per gap |
| 12 | record whose target code is `fr-FR` loaded as `de-DE` | factory `de-DE`, `[language_mismatch]` |
| 13 | `strictness: 'extreme'` | stored record, `strictness` from preset, `[repaired_field]` at `pedagogy_config.strictness` |
| 14 | ledger entry with `occurrences: 0` | entry removed, `[dropped_entries]` at `error_ledger` |
| 15 | two ledger entries with the same `id` | first kept, second removed, `[dropped_entries]` |
| 16 | native and target both `de-DE` | stored record, `[same_language_pair]` |
| 17 | `resolveUiLocale({ cached: null, browser: ['en-GB'], stored: null })` | `{ locale: 'en', fallback: true }` |
| 18 | `resolveUiLocale({ cached: 'xx', browser: ['es-MX'], stored: null })` | `{ locale: 'es', fallback: true }` |
| 19 | locale parity test on shipped files | passes with zero differences |
| 20 | injected missing key in `en.json` only | parity test fails, names the key and the file |

Scenario 11 also proves idempotence: a second `normalizeMemory` call returns a deeply equal record with no diagnostics.

---

## Determinism checks

Run twice and compare:

```bash
pnpm test:run -- --reporter=dot
```

- Same inputs produce deeply equal `LoadResult` values.
- No test depends on the wall clock, `Math.random`, network, or `localStorage`.
- Freeze the fixture objects and re-run; no mutation error should surface.

---

## Audit for hardcoded copy

After the tests pass, scan the source surface:

```bash
rg -n "[\"'][A-Z][a-z]+ [a-z]" src/components src/store src/services src/config
```

Any hit that is user-visible and not a dictionary key is a defect (`FR-027`, `SC-008`).

---

## What is intentionally absent

- No Drive client, no OAuth, no network call.
- No React components or stores.
- No write path of any kind.
- No migration registry.
- No third locale.

If a validation step needs any of these, the step is out of scope for this feature.
