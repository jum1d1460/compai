import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it } from 'vitest'
import { VoiceBridgeView } from '../../components/views/VoiceBridgeView'
import { createI18n } from '../../config/i18n'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, MemoryUpdates } from '../../types/llm'
import type { ClipboardPort } from '../../types/ui'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const UPDATES: MemoryUpdates = {
  new_errors: [
    { category: 'lexis', pattern: 'make a photo', correction: 'take a photo' },
  ],
  suggested_collocations: [{ expression: 'take a photo', meaning: 'hacer una foto' }],
}

function stubClient(): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: '', model: 'test', timeoutMs: 1000 },
    complete: async () => ({ content: JSON.stringify(UPDATES) }),
    completeJSON: async () => UPDATES,
  } as unknown as LLMClient
}

describe('VoiceBridgeView', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
    useSettingsStore.getState().setLlmConfig({
      baseUrl: 'https://test.invalid/v1',
      apiKey: 'test-key',
      model: 'test',
      timeoutMs: 1000,
    })
  })

  it('copies the prompt and previews then applies a debrief', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    const calls: string[] = []
    const clipboard: ClipboardPort = {
      writeText: async (text) => {
        calls.push(text)
      },
    }

    render(
      <I18nextProvider i18n={i18n}>
        <VoiceBridgeView
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          clipboard={clipboard}
          createClient={stubClient}
        />
      </I18nextProvider>,
    )

    const prompt = screen.getByLabelText(i18n.t('voice.prompt.aria'))
    expect(prompt.textContent).toContain('de-DE')
    await user.click(screen.getByRole('button', { name: i18n.t('a11y.copyPrompt') }))
    expect(calls).toHaveLength(1)
    expect(calls[0]).toContain('de-DE')

    await user.type(
      screen.getByLabelText(i18n.t('voice.debrief.title')),
      'I make a photo yesterday.',
    )
    await user.click(screen.getByRole('button', { name: i18n.t('voice.debrief.analyze') }))

    expect(await screen.findByText('make a photo')).toBeInTheDocument()
    expect(screen.getAllByText('take a photo').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: i18n.t('voice.debrief.apply') }))

    await waitFor(() => {
      expect(
        memoryStore
          .getState()
          .memory?.error_ledger.some((entry) => entry.pattern === 'make a photo'),
      ).toBe(true)
    })
  })

  it('shows a localized error when the clipboard rejects', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    const clipboard: ClipboardPort = {
      writeText: async () => {
        throw new Error('denied')
      },
    }

    render(
      <I18nextProvider i18n={i18n}>
        <VoiceBridgeView
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          clipboard={clipboard}
          createClient={stubClient}
        />
      </I18nextProvider>,
    )

    await user.click(screen.getByRole('button', { name: i18n.t('a11y.copyPrompt') }))
    expect(await screen.findByText(i18n.t('voice.copy.error'))).toBeInTheDocument()
  })
})
