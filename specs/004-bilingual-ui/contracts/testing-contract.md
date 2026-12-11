# Contract: Deterministic UI Testing

**Feature**: `004-bilingual-ui`
**Applies to**: `vitest.config.ts`, `src/test/setup.ts`, `src/test/fixtures/uiHarness.tsx`, `package.json`

## 1. Runner configuration

Keep the existing runner:
```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    clearMocks: true,
    restoreMocks: true,
    css: false,
  },
})
```

- `jsdom` is the chosen DOM. `happy-dom` is not added.
- `globals: true` lets Testing Library auto-register matchers and cleanup; `src/test/setup.ts` still calls `cleanup` explicitly after each test.
- `css: false` avoids loading Tailwind during component tests; tests assert roles, names, and text, not computed styles.
- No test touches the network, a real Google account, the real clipboard, `URL.createObjectURL`, or the file system.

## 2. Setup file

```ts
// src/test/setup.ts
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}
```

## 3. UI harness

`src/test/fixtures/uiHarness.tsx` exports:

```ts
export interface RenderUiOptions {
  readonly locale?: UILocale
  readonly memoryStore?: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore?: UseBoundStore<StoreApi<SettingsStore>>
  readonly clipboard?: ClipboardPort
  readonly downloadBackup?: DownloadPort
  readonly requestToken?: (clientId: string) => Promise<DriveResult<DriveTokenInfo>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
}

export function createTestI18n(locale: UILocale): i18n
export function renderUi(ui: ReactElement, options?: RenderUiOptions): RenderResult
export function resetUiStores(): void
export function makeMemory(overrides?: Partial<CompAIMemory>): CompAIMemory
export function recordingClipboard(): ClipboardPort & { readonly calls: string[] }
export function failingClipboard(message?: string): ClipboardPort
export function recordingDownload(): DownloadPort & { readonly calls: Array<{ fileName: string; content: string }> }
export function stubLLMClient(response: WrittenStudioResponse | MemoryUpdates): LLMClient
export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void }
```

`renderUi` wraps the tree in `I18nextProvider` with a fresh instance. It never uses a module singleton. Tests that need a different locale render again with `locale: 'en'`.

## 4. Store isolation

- `useSettingsStore` is a singleton with persistence. `resetUiStores()` calls `resetSettings()` and clears `localStorage`.
- `useMemoryStore` is a singleton. For unit-level store tests, prefer `createMemoryStore(deps)` from Feature 003. For component tests that need a fake Drive port, create a store with `createMemoryStore({ drive: fakeDrive, debounceMs: 0, now })` and pass it as the `memoryStore` prop to `renderUi`. Do not attempt to replace the singleton's dependencies at runtime.
- No test relies on test order or a previous test's locale, memory, or clipboard.

## 5. Fake ports

### Clipboard

```ts
export function recordingClipboard(): ClipboardPort & { calls: string[] }
export function failingClipboard(): ClipboardPort
```

### Download

```ts
export function recordingDownload(): DownloadPort & { calls: Array<{ fileName: string; content: string }> }
```

### LLM client

`stubLLMClient(response)` returns:
```ts
{
  config: { baseUrl: 'https://test.invalid/v1', apiKey: '', model: 'test', timeoutMs: 1000 },
  complete: async () => ({ content: JSON.stringify(response) }),
  completeJSON: async () => response,
}
```
For failure tests, use `createLLMClient(config, { fetchImpl: vi.fn() })` with a stubbed `Response`, or inject a client whose `completeJSON` rejects with the exact `LLMError`.

### Drive token

`requestToken` returns a `DriveResult<DriveTokenInfo>`; tests cover success, `GIS_NOT_LOADED`, and `DRIVE_API_ERROR`.

### Timers

Use `vi.useFakeTimers()` for:
- the 2,000 ms copy reset;
- the Feature 003 debounce (store-level tests use `debounceMs: 0` or fake timers);
- any deferred response ordering.

Do not use real sleeps.

## 6. Required test files

| File | Covers |
| --- | --- |
| `src/test/components/AppShell.test.tsx` | startup load, one-shot guard, invalid persisted language, tabs, locale switch |
| `src/test/components/TopBar.test.tsx` | target selector, custom code validation, sync badge, connect flow, missing client id |
| `src/test/components/WrittenStudioView.test.tsx` | pedagogy, send, corrections, errors, retry, empty ledger, language switch, stale response |
| `src/test/components/VoiceBridgeView.test.tsx` | prompt preview, copy success/failure/timer, debrief analyze/preview/apply/no-updates |
| `src/test/components/SecondBrainWikiView.test.tsx` | sort, mark resolved/active, delete confirm, collocations, export/import outcomes |
| `src/test/components/SettingsView.test.tsx` | draft validation, protocol rule, save, apiKey empty after reload, no network |
| `src/test/components/CorrectionCard.test.tsx` | tier label, original/corrected/explanation, text marker |
| `src/test/components/ConfirmInline.test.tsx` | focus trap, cancel, confirm |
| `src/test/memoryBackup.test.ts` | structural precheck, valid/repaired/invalid/mismatch |
| `src/test/useMemoryStore.test.ts` | new `setErrorStatus`, `removeError`, `replaceMemory` behaviors |
| `src/test/promptBuilder.test.ts` | debrief prompt determinism and empty transcript guard |
| `src/test/llmTypes.test.ts` | `isMemoryUpdates` |
| `src/test/i18n-types.test.ts` | derived key union and parity |

## 7. Commands

```bash
pnpm test:run
pnpm tsc --noEmit
pnpm oxlint
```

All three must exit `0`. Component tests must not depend on Tailwind CSS being compiled.

## 8. Determinism rules

- Freeze `now` in every test that touches `last_seen` or `today`.
- Use `vi.stubGlobal('fetch', ...)` only in client tests; UI tests inject the client.
- Use `await userEvent.click` / `userEvent.type`, not `fireEvent`, except for file inputs where `fireEvent.change` is acceptable.
- Assert accessible roles and names (`getByRole('tab', { name: ... })`), not class names.
- A language-switch test must resolve the old request after the switch and assert zero stale DOM changes.
- A StrictMode test must assert one Drive-boundary load per resolved language.
