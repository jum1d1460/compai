import type { ReactElement } from 'react'
import { render, type RenderResult } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { createI18n } from '../../config/i18n'
import { createMemoryStore, useMemoryStore, type MemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore, type SettingsStore } from '../../store/useSettingsStore'
import type { UILocale } from '../../types/memory'
import type { ClipboardPort, DownloadPort } from '../../types/ui'
import type { LLMClient, MemoryUpdates, WrittenStudioResponse } from '../../types/llm'
import { createFakeDrivePort } from './storeHarness'
import { makeMemory } from './memoryFixture'

export { makeMemory }

export interface RenderUiOptions {
  readonly locale?: UILocale
  readonly memoryStore?: ReturnType<typeof createMemoryStore>
  readonly settingsStore?: typeof useSettingsStore
}

export function createTestI18n(locale: UILocale = 'es') {
  return createI18n({ lng: locale })
}

export function renderUi(
  ui: ReactElement,
  options: RenderUiOptions = {},
): RenderResult & { readonly i18n: ReturnType<typeof createTestI18n> } {
  const i18n = createTestI18n(options.locale ?? 'es')
  const result = render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>)
  return { ...result, i18n }
}

export function createTestMemoryStore(): ReturnType<typeof createMemoryStore> {
  return createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
}

export function resetUiStores(): void {
  localStorage.clear()
  useSettingsStore.getState().resetSettings()
  useMemoryStore.getState().reset()
}

export function recordingClipboard(): ClipboardPort & { readonly calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    writeText: async (text: string) => {
      calls.push(text)
    },
  }
}

export function failingClipboard(): ClipboardPort {
  return {
    writeText: async () => {
      throw new Error('clipboard_unavailable')
    },
  }
}

export function recordingDownload(): DownloadPort & {
  readonly calls: Array<{ fileName: string; content: string }>
} {
  const calls: Array<{ fileName: string; content: string }> = []
  const download: DownloadPort & { readonly calls: typeof calls } = Object.assign(
    async (fileName: string, content: string) => {
      calls.push({ fileName, content })
    },
    { calls },
  )
  return download
}

export function stubLLMClient(response: WrittenStudioResponse | MemoryUpdates): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: '', model: 'test', timeoutMs: 1000 },
    complete: async () => ({ content: JSON.stringify(response) }),
    completeJSON: async () => response,
  } as unknown as LLMClient
}

export type { MemoryStore, SettingsStore }
