# Contract — LLM Error Copy and Locale Parity

**Feature:** `002-prompt-compiler-llm-client` | **Type:** static JSON resources + type-level key list

Files: `src/locales/es.json`, `src/locales/en.json`, `src/types/i18n.ts`.

---

## 1. Required key structure

Both dictionaries MUST contain this exact structure, inside the existing top-level object:

```json
{
  "llm": {
    "errors": {
      "auth": "…",
      "rateLimit": "…",
      "network": "…",
      "timeout": "…",
      "invalidJson": "…"
    }
  }
}
```

Every leaf is a non-empty string. No placeholders, no arrays, no nesting below `errors`.

## 2. Copy (shipped values)

| Key | `es` | `en` |
| --- | --- | --- |
| `llm.errors.auth` | `No pudimos autenticar con el proveedor. Revisa tu clave de API.` | `We couldn't authenticate with the provider. Check your API key.` |
| `llm.errors.rateLimit` | `El proveedor está limitando las solicitudes. Espera un momento y vuelve a intentarlo.` | `The provider is rate-limiting requests. Wait a moment and try again.` |
| `llm.errors.network` | `El endpoint no pudo completar la solicitud. Revisa la conexión o la configuración.` | `The endpoint could not complete the request. Check your connection or configuration.` |
| `llm.errors.timeout` | `La solicitud tardó demasiado y se canceló. Inténtalo de nuevo.` | `The request took too long and was cancelled. Try again.` |
| `llm.errors.invalidJson` | `La respuesta del modelo no tiene el formato esperado.` | `The model's response does not have the expected format.` |

Copy rules:

- Each leaf names the failure condition in the learner's UI language.
- `network` is cause-neutral: it must not claim a Wi-Fi/DNS problem, because `400`, `404`, `500`, and a CORS failure all map to it.
- No leaf contains a provider name, an HTTP status number, or an API key.
- No leaf contains a `{{placeholder}}`; parity therefore requires none on either side.

## 3. Code ↔ key mapping

| `LLMErrorCode` | `LLMErrorI18nKey` |
| --- | --- |
| `AUTH_ERROR` | `llm.errors.auth` |
| `RATE_LIMIT` | `llm.errors.rateLimit` |
| `NETWORK_ERROR` | `llm.errors.network` |
| `TIMEOUT_ERROR` | `llm.errors.timeout` |
| `INVALID_LLM_JSON` | `llm.errors.invalidJson` |

`src/services/llmClient.ts` exports `ERROR_I18N_KEYS: Readonly<Record<LLMErrorCode, LLMErrorI18nKey>>`. The `Record` type makes the map exhaustive at compile time.

## 4. Type-level key list

`src/types/i18n.ts` appends the five keys in this order after the existing 11:

```ts
'llm.errors.auth',
'llm.errors.rateLimit',
'llm.errors.network',
'llm.errors.timeout',
'llm.errors.invalidJson',
```

`LOCALE_KEYS` length becomes 16. `src/test/i18n-types.test.ts` MUST be updated in the same change:

- `expectTypeOf<LocaleKey>().toEqualTypeOf<… 16 members …>()`
- `expect(LOCALE_KEYS).toHaveLength(16)`
- uniqueness assertion unchanged.

This keeps the closed-set guarantee meaningful. Weakening or deleting the length assertion is prohibited.

## 5. Parity coverage

`src/test/localeParity.test.ts` and `src/services/localeParity.ts` already walk both JSON trees and report `missing`, `type`, `empty`, `placeholder`, and `plural` issues. No change is required; the new keys are covered automatically because they are leaves.

Additional test (`src/test/llmTypes.test.ts`):

1. Every `LLMErrorCode` key exists in `ERROR_I18N_KEYS`.
2. Every mapped key exists in `LOCALE_KEYS`.
3. Every mapped key resolves to a non-empty leaf in both dictionaries (import both JSON files).
4. The five keys exist exactly once in `LOCALE_KEYS`.

## 6. Display rule

No component, store, or service may render a literal error sentence for these failures. The UI resolves `t(error.i18nKey)`. The `LLMError.message` is the key, not human copy; this is intentional so that generic error logging cannot leak provider text or untranslated copy.

## 7. Voice Bridge labels — explicitly not dictionary keys

The nine Voice Bridge prompt section headers (`Role`, `Language pair`, `Learner profile`, `Pedagogy`, `Active error priorities`, `Conversational pacing`, `Oral correction policy`, `Pronunciation and prosody focus`, `Portability`) are module constants in `src/services/promptBuilder.ts`.

Rationale:

- The prompt is an English artifact pasted into an external tool; the spec excludes prompt localization.
- This feature ships no Voice Bridge screen, so any `voiceBridge.*` dictionary keys would be unused surface with no parity consumer.
- Feature 003 (UI) owns the surrounding chrome strings (screen title, copy button, disclosure text) and must add them to both dictionaries with the component that renders them.

Reserved names for that future feature (do not implement here): `voiceBridge.title`, `voiceBridge.copy`, `voiceBridge.copied`, `voiceBridge.disclosure`.
