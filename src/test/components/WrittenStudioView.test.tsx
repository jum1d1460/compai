import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it } from 'vitest'
import { WrittenStudioView } from '../../components/views/WrittenStudioView'
import { createI18n } from '../../config/i18n'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, WrittenStudioResponse } from '../../types/llm'
import { LLMError } from '../../types/llm'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const RESPONSE: WrittenStudioResponse = {
  reply: 'Hallo, willkommen!',
  corrections: [
    {
      original: 'ich habe gegangen',
      corrected: 'ich bin gegangen',
      tier: 'grammar',
      explanation: 'Verbos de movimiento usan sein.',
    },
  ],
  memory_updates: {
    new_errors: [
      { category: 'grammar', pattern: 'ich habe gegangen', correction: 'ich bin gegangen' },
    ],
    suggested_collocations: [],
  },
}

function stubClient(): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: '', model: 'test', timeoutMs: 1000 },
    complete: async () => ({ content: JSON.stringify(RESPONSE) }),
    completeJSON: async () => RESPONSE,
  } as unknown as LLMClient
}

function failingClient(error: LLMError): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: '', model: 'test', timeoutMs: 1000 },
    complete: async () => {
      throw error
    },
    completeJSON: async () => {
      throw error
    },
  } as unknown as LLMClient
}

async function renderStudio(client: LLMClient) {
  const user = userEvent.setup()
  const i18n = createI18n({ lng: 'en' })
  const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
  await memoryStore.getState().loadLanguageMemory('de-DE')
  render(
    <I18nextProvider i18n={i18n}>
      <WrittenStudioView
        memoryStore={memoryStore}
        settingsStore={useSettingsStore}
        createClient={() => client}
      />
    </I18nextProvider>,
  )
  return { user, i18n, memoryStore }
}

describe('WrittenStudioView', () => {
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

  it('sends a turn, renders corrections, and applies memory updates once', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await memoryStore.getState().loadLanguageMemory('de-DE')

    render(
      <I18nextProvider i18n={i18n}>
        <WrittenStudioView
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          createClient={stubClient}
        />
      </I18nextProvider>,
    )

    await user.type(screen.getByLabelText(i18n.t('studio.composer.label')), 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('studio.composer.send') }))

    expect(await screen.findByText('Hallo, willkommen!')).toBeInTheDocument()
    expect(screen.getByText('ich habe gegangen')).toBeInTheDocument()
    expect(screen.getByText('ich bin gegangen')).toBeInTheDocument()
    expect(screen.getAllByText(i18n.t('studio.tier.grammar')).length).toBeGreaterThan(0)

    await waitFor(() => {
      expect(
        memoryStore
          .getState()
          .memory?.error_ledger.some((entry) => entry.pattern === 'ich habe gegangen'),
      ).toBe(true)
    })
  })

  it('shows the empty-API-key advisory before sending and hides it once a key is set', async () => {
    useSettingsStore.getState().setLlmConfig({ apiKey: '' })
    const { i18n } = await renderStudio(stubClient())

    expect(
      await screen.findByText(i18n.t('studio.config.apiKeyMissing')),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: i18n.t('studio.composer.send') })).toBeDisabled()

    act(() => {
      useSettingsStore.getState().setLlmConfig({ apiKey: 'sk-live' })
    })

    await waitFor(() => {
      expect(screen.queryByText(i18n.t('studio.config.apiKeyMissing'))).toBeNull()
    })
    expect(screen.queryByText('Hallo, willkommen!')).toBeNull()
  })

  it('warns about a missing API key but still allows a keyless request', async () => {
    useSettingsStore.getState().setLlmConfig({ apiKey: '' })
    const { user, i18n } = await renderStudio(stubClient())
    await user.type(screen.getByLabelText(i18n.t('studio.composer.label')), 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('studio.composer.send') }))
    expect(await screen.findByText(i18n.t('studio.config.apiKeyMissing'))).toBeInTheDocument()
    expect(await screen.findByText('Hallo, willkommen!')).toBeInTheDocument()
  })

  it('routes a 401 to Settings and a 429 to Retry', async () => {
    const { user, i18n } = await renderStudio(
      failingClient(
        new LLMError({ code: 'AUTH_ERROR', i18nKey: 'llm.errors.auth', httpStatus: 401 }),
      ),
    )
    await user.type(screen.getByLabelText(i18n.t('studio.composer.label')), 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('studio.composer.send') }))
    expect(await screen.findByText(i18n.t('llm.errors.auth'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: i18n.t('studio.errors.openSettings') })).toBeInTheDocument()

    cleanup()
    const second = await renderStudio(
      failingClient(
        new LLMError({ code: 'RATE_LIMIT', i18nKey: 'llm.errors.rateLimit', httpStatus: 429 }),
      ),
    )
    await second.user.type(screen.getByLabelText(second.i18n.t('studio.composer.label')), 'Hallo')
    await second.user.click(
      screen.getByRole('button', { name: second.i18n.t('studio.composer.send') }),
    )
    expect(await screen.findByText(second.i18n.t('llm.errors.rateLimit'))).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: second.i18n.t('studio.errors.retry') }),
    ).toBeInTheDocument()
    expect(second.memoryStore.getState().memory?.error_ledger).toHaveLength(0)
  })
})
