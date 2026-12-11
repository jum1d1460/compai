# Contract — i18n Foundation

**Feature:** `001-second-brain` | **Type:** internal module + static JSON resources

---

## Dictionary files

`src/locales/es.json` and `src/locales/en.json` are nested JSON objects. Every leaf is a non-empty string. No arrays, numbers, booleans, or nulls.

**Key groups shipped in this phase (shell only):**

| Key | Purpose |
| --- | --- |
| `app.title` | Product name in the shell |
| `app.loading` | Pre-load state |
| `app.retry` | Retry action |
| `locale.label` | Language switcher label |
| `locale.es` | Spanish option |
| `locale.en` | English option |
| `memory.notices.repaired` | Notice template for repaired fields, uses `{{count}}` |
| `memory.notices.dropped` | Notice template for dropped entries, uses `{{count}}` |
| `memory.notices.genericPreset` | Notice when a generic preset was used |
| `memory.notices.languageMismatch` | Notice when the stored file is for another language |
| `memory.error.unknown` | Fallback error text |

Rules:

- Both files share the exact key set.
- A key with `{{name}}` in one file has the identical placeholder set in the other.
- Plural suffixes (`_one`, `_other`, and any future categories) match wherever used. This phase ships none.
- No markdown or wiki prose in these files.
- No key is an empty string.

---

## Module `src/config/i18n.ts`

```ts
import type { i18n as I18nInstance } from 'i18next';
import type { UILocale } from '../types/memory';

export const FALLBACK_LOCALE: UILocale;

export interface CreateI18nOptions {
  readonly lng?: UILocale;
  readonly onMissingKey?: (locale: string, key: string) => void;
}

export function createI18n(options?: CreateI18nOptions): I18nInstance;
```

**Initialization contract**

- `resources`: `{ es: { translation: es }, en: { translation: en } }`.
- `lng`: `options.lng ?? FALLBACK_LOCALE`.
- `fallbackLng`: `FALLBACK_LOCALE`.
- `parseMissingKeyHandler`: returns the key path.
- `missingKeyHandler`: calls `options.onMissingKey` when provided; otherwise no-op.
- `interpolation.escapeValue`: `false`.
- `returnNull`: `false`.
- `initImmediate`: `false` so tests can assert synchronously after `init`.

**Behavior**

| Situation | Result |
| --- | --- |
| Key present in active locale | Active value |
| Key missing in active, present in fallback | Fallback value; hook fires |
| Key missing in both | Key path rendered; hook fires |
| Unsupported `lng` | Fallback locale used; caller reports `ui_locale_fallback` |

**Purity boundary**

`createI18n` is the one stateful constructor in this phase: it calls `i18next.createInstance()` and returns a fresh instance, so no module-level singleton is shared. It performs no I/O and does not read `navigator`, `localStorage`, or the DOM. Callers supply `lng` from `resolveUiLocale`.

---

## Parity test contract

`src/test/localeParity.test.ts` must fail when any of these is injected into one file only:

1. A new leaf key.
2. A changed `{{placeholder}}`.
3. A changed plural category for a pluralized key.
4. A non-string leaf.
5. An empty-string leaf.

The test must pass on the shipped files with zero differences (`SC-004` false-positive check).
