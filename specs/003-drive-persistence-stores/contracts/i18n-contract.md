# Contract: Synchronization i18n Keys

12 keys, both dictionaries, identical structure, non-empty leaves. Copy is authored here so the RED step asserts a fixed string rather than whatever the implementation happened to write.

## A. Exact key set

```text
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

Structure:

```json
{
  "drive": {
    "status": { "idle": "", "syncing": "", "saved": "", "error": "", "offline": "" },
    "errors": {
      "tokenExpired": "", "quota": "", "network": "", "api": "", "gisNotLoaded": ""
    },
    "notices": { "localMode": "", "cacheFallback": "" }
  }
}
```

## B. Spanish copy (`src/locales/es.json`)

| Key | Value |
| --- | --- |
| `drive.status.idle` | `Sin cambios pendientes` |
| `drive.status.syncing` | `Guardando en Drive…` |
| `drive.status.saved` | `Guardado en Drive` |
| `drive.status.error` | `No pudimos guardar` |
| `drive.status.offline` | `Solo en este navegador` |
| `drive.errors.tokenExpired` | `Tu sesión de Google caducó. Vuelve a conectar Drive y seguimos donde quedamos.` |
| `drive.errors.quota` | `Drive está limitando las solicitudes. Espera un momento y reintenta.` |
| `drive.errors.network` | `No pudimos hablar con Drive. Revisa tu conexión y reintenta.` |
| `drive.errors.api` | `Drive rechazó la operación. Reintenta o revisa el archivo.` |
| `drive.errors.gisNotLoaded` | `No cargó el acceso de Google. Revisa si el bloqueador del navegador lo está frenando.` |
| `drive.notices.localMode` | `Estás en modo local: lo que hagas se queda en esta pestaña y no se sube a Drive.` |
| `drive.notices.cacheFallback` | `No pudimos alcanzar Drive, así que mostramos la última copia guardada en este navegador.` |

## C. English copy (`src/locales/en.json`)

| Key | Value |
| --- | --- |
| `drive.status.idle` | `No pending changes` |
| `drive.status.syncing` | `Saving to Drive…` |
| `drive.status.saved` | `Saved to Drive` |
| `drive.status.error` | `We couldn't save` |
| `drive.status.offline` | `This browser only` |
| `drive.errors.tokenExpired` | `Your Google session expired. Reconnect Drive and we'll pick up where we left off.` |
| `drive.errors.quota` | `Drive is limiting requests. Wait a moment and try again.` |
| `drive.errors.network` | `We couldn't reach Drive. Check your connection and try again.` |
| `drive.errors.api` | `Drive rejected the operation. Retry or check the file.` |
| `drive.errors.gisNotLoaded` | `Google sign-in didn't load. Check whether your browser blocker is stopping it.` |
| `drive.notices.localMode` | `You're in local mode: what you do stays in this tab and isn't uploaded to Drive.` |
| `drive.notices.cacheFallback` | `We couldn't reach Drive, so we're showing the last copy saved in this browser.` |

Register: informal peer, direct, no blame, no exclamation marks. Neither locale names a provider beyond Google Drive, and neither promises behaviour the store does not implement.

## D. Type union — `src/types/i18n.ts`

`LOCALE_KEYS` grows from 16 to 28 entries by appending the 12 keys above in the order shown in §A. No existing key changes position or spelling.

`src/test/i18n-types.test.ts` must be edited in the same task:

1. `expectTypeOf<LocaleKey>()` gains the 12 literals.
2. `expect(LOCALE_KEYS).toHaveLength(16)` becomes `28`.

This is a planned extension. If the edit is skipped, the test fails by construction, which is the intended signal (plan §R0.1).

## E. Parity rules

- `diffDictionaries(es, en)` reports zero issues after the addition.
- A key present in one file only is a `missing` issue naming the key and the deficient file.
- A non-string leaf is a `type` issue; a blank leaf is an `empty` issue.
- Placeholder sets must match; none of these 12 strings contains a placeholder, so adding one to a single locale must fail.
- `driveI18n.test.ts` walks the 12 dotted paths in both dictionaries and asserts a non-empty trimmed string, mirroring the existing `llm.errors.*` test.
- No second parity mechanism is introduced. No store, service, or component contains any of these sentences.

## F. Usage map

| Store/state value | Key |
| --- | --- |
| `syncStatus: 'idle'` | `drive.status.idle` |
| `syncStatus: 'syncing'` | `drive.status.syncing` |
| `syncStatus: 'saved'` | `drive.status.saved` |
| `syncStatus: 'error'` | `drive.status.error` |
| `syncStatus: 'offline'` | `drive.status.offline` |
| `errorKey === 'drive.errors.tokenExpired'` | `drive.errors.tokenExpired` |
| `errorKey === 'drive.errors.quota'` | `drive.errors.quota` |
| `errorKey === 'drive.errors.network'` | `drive.errors.network` |
| `errorKey === 'drive.errors.api'` | `drive.errors.api` |
| `errorKey === 'drive.errors.gisNotLoaded'` | `drive.errors.gisNotLoaded` |
| `noticeKey === 'drive.notices.localMode'` | `drive.notices.localMode` |
| `noticeKey === 'drive.notices.cacheFallback'` | `drive.notices.cacheFallback` |
