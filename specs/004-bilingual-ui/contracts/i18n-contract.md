# Contract: UI Internationalization

**Feature**: `004-bilingual-ui`
**Applies to**: `src/locales/es.json`, `src/locales/en.json`, `src/types/i18n.ts`, all `src/components/**`

The dictionaries are the only source of user-facing copy. This contract lists every key the UI may render, the copy rules, and the parity/type enforcement. Copy is authored in both locales; tests assert keys, roles, and behavior, not one locale's prose.

## 1. Exact key set

The key set is the specification's Locale Key Contract plus the review additions in §2. The dotted list below is normative.

### Shell and navigation

```text
app.title
app.loading
app.retry
app.notices.invalidLanguage
common.cancel
common.confirm
common.close
common.retry
common.loading
locale.label
locale.es
locale.en
nav.label
nav.studio
nav.voice
nav.wiki
nav.settings
```

### Top bar and Drive

```text
topbar.targetLanguage.label
topbar.targetLanguage.custom
topbar.targetLanguage.customPlaceholder
topbar.targetLanguage.apply
topbar.targetLanguage.invalidCode
topbar.uiLocale.label
topbar.drive.connect
topbar.drive.connecting
topbar.drive.settingsRequired
topbar.drive.openSettings
drive.status.idle
drive.status.syncing
drive.status.saved
drive.status.error
drive.status.offline
drive.errors.tokenExpired
drive.errors.quota
drive.errors.network
drive.errors.api
drive.errors.gisNotLoaded
drive.notices.localMode
drive.notices.cacheFallback
```

### Shared pedagogy and category labels

```text
register.casual
register.neutral
register.formal
strictness.lenient
strictness.balanced
strictness.strict
category.grammar
category.lexis
category.pronunciation
category.register
category.orthography
category.pragmatics
```

### Written Studio

```text
studio.title
studio.subtitle
studio.emptyThread
studio.pedagogy.label
studio.pedagogy.register
studio.pedagogy.domain
studio.pedagogy.domainPlaceholder
studio.pedagogy.strictness
studio.composer.label
studio.composer.placeholder
studio.composer.send
studio.composer.sending
studio.reply.label
studio.corrections.title
studio.corrections.empty
studio.corrections.original
studio.corrections.corrected
studio.corrections.explanation
studio.tier.grammar
studio.tier.naturalness
studio.tier.domain_precision
studio.config.incomplete
studio.config.apiKeyMissing
studio.status.noMemory
studio.errors.sendFailed
studio.errors.retry
studio.errors.openSettings
studio.errors.configRejected
```

### Voice Bridge

```text
voice.title
voice.subtitle
voice.prompt.title
voice.prompt.description
voice.prompt.aria
voice.copy.idle
voice.copy.success
voice.copy.error
voice.debrief.title
voice.debrief.description
voice.debrief.placeholder
voice.debrief.analyze
voice.debrief.analyzing
voice.debrief.previewTitle
voice.debrief.errors
voice.debrief.collocations
voice.debrief.apply
voice.debrief.applied
voice.debrief.noSuggestions
voice.debrief.emptyTranscript
voice.debrief.characterCount
voice.debrief.longWarning
voice.status.noMemory
```

### Second Brain Wiki

```text
wiki.title
wiki.subtitle
wiki.status.noMemory
wiki.ledger.title
wiki.ledger.empty
wiki.ledger.occurrences
wiki.ledger.lastSeen
wiki.ledger.status.active
wiki.ledger.status.resolved
wiki.ledger.markResolved
wiki.ledger.markActive
wiki.ledger.delete
wiki.ledger.deleteConfirm
wiki.collocations.title
wiki.collocations.empty
wiki.collocations.status.learning
wiki.collocations.status.mastered
wiki.backup.title
wiki.backup.export
wiki.backup.exportSuccess
wiki.backup.exportError
wiki.backup.import
wiki.backup.importConfirm
wiki.backup.importApplying
wiki.backup.importSuccess
wiki.backup.importError
wiki.backup.importLanguageMismatch
wiki.backup.importRepaired
wiki.backup.noMemory
```

### Settings

```text
settings.title
settings.subtitle
settings.llm.title
settings.llm.baseUrl.label
settings.llm.baseUrl.placeholder
settings.llm.baseUrl.help
settings.llm.apiKey.label
settings.llm.apiKey.placeholder
settings.llm.apiKey.help
settings.llm.model.label
settings.llm.model.placeholder
settings.llm.model.help
settings.llm.timeout.label
settings.llm.timeout.help
settings.google.title
settings.google.clientId.label
settings.google.clientId.placeholder
settings.google.clientId.help
settings.save
settings.saved
settings.errors.baseUrl
settings.errors.model
settings.errors.timeout
settings.errors.googleClientId
settings.errors.protocol
settings.security.note
```

### Accessibility and existing infrastructure

```text
a11y.nav
a11y.syncStatus
a11y.correctionTier
a11y.copyPrompt
a11y.close
a11y.confirmDelete
a11y.tabPanel
llm.errors.auth
llm.errors.rateLimit
llm.errors.network
llm.errors.timeout
llm.errors.invalidJson
memory.notices.repaired
memory.notices.dropped
memory.notices.genericPreset
memory.notices.languageMismatch
memory.error.unknown
```

## 2. Review additions to the spec tree

| Key | Why it exists |
| --- | --- |
| `app.notices.invalidLanguage` | Persisted target code is invalid and the shell falls back to `en-US`. |
| `category.*` (six leaves) | Ledger rows and debrief errors need translated error categories. |
| `settings.errors.protocol` | `baseUrl` is not `https` or localhost. |
| `studio.errors.configRejected` | HTTP 400/404 from the model endpoint; not retryable. |
| `voice.debrief.characterCount` | Character-count label for the transcript. |
| `voice.debrief.longWarning` | Soft warning above 12,000 characters. |
| `wiki.backup.importApplying` | Import is reading/validating or applying. |
| `settings.llm.baseUrl.help` | Explains the https/localhost rule. |
| `settings.llm.model.help` | Explains the model identifier expected by the endpoint. |

## 3. Usage map

| UI surface | Key(s) |
| --- | --- |
| App title | `app.title` |
| Initial load | `app.loading` |
| Generic retry | `common.retry` |
| Tabs | `nav.label`, `nav.studio`, `nav.voice`, `nav.wiki`, `nav.settings` |
| Target selector | `topbar.targetLanguage.*` |
| UI locale selector | `topbar.uiLocale.label`, `locale.es`, `locale.en` |
| Drive connect | `topbar.drive.connect`, `topbar.drive.connecting`, `topbar.drive.settingsRequired`, `topbar.drive.openSettings` |
| Sync badge | `drive.status.*`, `drive.errors.*`, `drive.notices.*` |
| Pedagogy bar | `register.*`, `strictness.*`, `studio.pedagogy.*` |
| Composer | `studio.composer.*` |
| Corrections | `studio.corrections.*`, `studio.tier.*`, `a11y.correctionTier` |
| Studio errors | `studio.errors.*`, `llm.errors.*`, `studio.config.*` |
| Voice prompt | `voice.prompt.*`, `a11y.copyPrompt` |
| Voice copy | `voice.copy.*` |
| Voice debrief | `voice.debrief.*`, `category.*` |
| Ledger | `wiki.ledger.*`, `category.*`, `wiki.collocations.*` |
| Backup | `wiki.backup.*` |
| Settings | `settings.*` |
| Load diagnostics | `memory.notices.*` |
| Accessibility | `a11y.*` |

## 4. Copy rules

- Register: informal peer ("compa"), direct, non-condescending, no exclamation marks. Spanish uses `tú`; English uses plain contractions.
- Never blame the learner. Errors describe the condition and the next action.
- Never expose a raw status code, provider name, endpoint URL, API key, token, or file id.
- Spanish and English must be semantically equivalent; neither may promise behavior the store does not implement.
- Placeholders must match exactly. Use `{{count}}` for counts and `{{language}}` for a language code/label.
- No string concatenation in components. Use `t('key', { count })`.
- No user-facing text in `aria-label`, `title`, `placeholder`, or `alt` outside the dictionary.

## 5. Representative copy

| Key | Spanish | English |
| --- | --- | --- |
| `nav.studio` | `Estudio escrito` | `Written Studio` |
| `nav.voice` | `Puente de voz` | `Voice Bridge` |
| `nav.wiki` | `Segundo cerebro` | `Second Brain` |
| `nav.settings` | `Ajustes` | `Settings` |
| `topbar.targetLanguage.label` | `Idioma que practicas` | `Language you're learning` |
| `topbar.uiLocale.label` | `Idioma de la interfaz` | `Interface language` |
| `topbar.drive.connect` | `Conectar Drive` | `Connect Drive` |
| `studio.composer.send` | `Enviar` | `Send` |
| `studio.composer.sending` | `Enviando…` | `Sending…` |
| `studio.corrections.empty` | `Nada que corregir en este turno.` | `Nothing to correct in this turn.` |
| `studio.tier.grammar` | `Gramática` | `Grammar` |
| `studio.tier.naturalness` | `Naturalidad` | `Naturalness` |
| `studio.tier.domain_precision` | `Precisión del dominio` | `Domain precision` |
| `voice.copy.success` | `Prompt copiado.` | `Prompt copied.` |
| `voice.debrief.apply` | `Añadir al segundo cerebro` | `Add to Second Brain` |
| `wiki.ledger.markResolved` | `Marcar como dominado` | `Mark as mastered` |
| `wiki.ledger.delete` | `Eliminar` | `Delete` |
| `wiki.backup.import` | `Importar copia` | `Import backup` |
| `settings.save` | `Guardar ajustes` | `Save settings` |
| `settings.saved` | `Ajustes guardados.` | `Settings saved.` |
| `settings.errors.protocol` | `Usa una dirección https:// o localhost.` | `Use an https:// address or localhost.` |
| `studio.errors.configRejected` | `El endpoint rechazó la solicitud. Revisa el modelo y la URL.` | `The endpoint rejected the request. Check the model and URL.` |
| `app.notices.invalidLanguage` | `El idioma guardado no es válido. Volvemos a English (US).` | `The saved language isn't valid. Switching back to English (US).` |

## 6. Type derivation and parity

`src/types/i18n.ts` derives `LocaleKey` and `LOCALE_KEYS` from `en.json` (R4). The existing parity test must pass:
- same leaf set in `es` and `en`;
- same placeholders per key;
- same plural categories when present;
- only non-empty strings.

`src/test/i18n-types.test.ts` is edited to compare `LOCALE_KEYS` with the runtime flattening of `en.json`, not a hardcoded length. `src/test/quickstart.test.ts` must not pin a literal key count; if it does, it is updated to `LOCALE_KEYS.length`.

## 7. No-literal audit

The existing `noLiteralAudit.test.ts` scans `src/{components,services,store}/**/*.{ts,tsx}` for shipped sentences. Extend its data set with every new leaf in both locales. A literal label, placeholder, title, or aria-label copied into a component fails the suite. The audit is a backstop, not a substitute for the parity test.

## 8. Locale switching

- `settings.setUiLocale(next)` and `i18n.changeLanguage(next)` are called together.
- Every component re-renders through `useTranslation`; no component caches `t`.
- The target language, memory, thread, and model replies do not change.
- Correction explanations remain in the memory's `native_language`.
- A test asserts that all visible navigation labels change after `userEvent.click` on the English option.
