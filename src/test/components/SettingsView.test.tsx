import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsView } from '../../components/views/SettingsView'
import { createI18n } from '../../config/i18n'
import type { SyncBadgeModel } from '../../components/hooks/useSyncBadge'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import { LLMError, type LLMClient, type LLMClientConfig } from '../../types/llm'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const TARGET_OPTIONS = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'de-DE', label: 'Deutsch' },
]

function syncModel(overrides: Partial<SyncBadgeModel> = {}): SyncBadgeModel {
  return {
    state: 'offline',
    statusKey: 'drive.status.offline',
    errorKey: null,
    noticeKey: null,
    canConnect: true,
    lastSyncedAt: null,
    ...overrides,
  }
}

function clientWithProbe(probe: () => Promise<void>): LLMClient {
  return {
    config: {
      baseUrl: 'https://api.example.com/v1',
      apiKey: '',
      model: 'model-x',
      timeoutMs: 1000,
    },
    complete: async () => ({ content: '' }),
    completeJSON: async () => {
      throw new Error('unused')
    },
    probe,
  }
}

function renderSettings(
  createClient?: (config: LLMClientConfig) => LLMClient,
  overrides: Partial<Parameters<typeof SettingsView>[0]> = {},
) {
  const i18n = createI18n({ lng: 'en' })
  render(
    <I18nextProvider i18n={i18n}>
      <SettingsView
        settingsStore={useSettingsStore}
        createClient={createClient}
        {...overrides}
      />
    </I18nextProvider>,
  )
  return i18n
}

async function fillEndpoint(user: ReturnType<typeof userEvent.setup>, i18n: ReturnType<typeof createI18n>) {
  await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'https://api.example.com/v1')
  await user.type(screen.getByLabelText(i18n.t('settings.llm.model.label')), 'model-x')
}

describe('SettingsView', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('rejects a non-https endpoint and does not save', async () => {
    const user = userEvent.setup()
    const i18n = renderSettings()

    await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'http://example.com')
    await user.type(screen.getByLabelText(i18n.t('settings.llm.model.label')), 'model-x')
    await user.click(screen.getByRole('button', { name: i18n.t('settings.save') }))

    expect(screen.getByText(i18n.t('settings.errors.protocol'))).toBeInTheDocument()
    expect(useSettingsStore.getState().llmConfig.baseUrl).toBe('')
  })

  it('renders the translated LLM and Google section headings', () => {
    const i18n = renderSettings()

    expect(
      screen.getByRole('heading', { name: i18n.t('settings.llm.title') }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: i18n.t('settings.google.title') }),
    ).toBeInTheDocument()
  })

  it('focuses the first invalid field when validation fails', async () => {
    const user = userEvent.setup()
    const i18n = renderSettings()

    await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'ftp://nope')
    await user.click(screen.getByRole('button', { name: i18n.t('settings.save') }))

    expect(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label'))).toHaveFocus()
  })

  it('saves non-secret settings and keeps the API key out of localStorage', async () => {
    const user = userEvent.setup()
    const i18n = renderSettings()

    await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'https://api.example.com/v1')
    await user.type(screen.getByLabelText(i18n.t('settings.llm.model.label')), 'model-x')
    const timeout = screen.getByLabelText(i18n.t('settings.llm.timeout.label'))
    await user.clear(timeout)
    await user.type(timeout, '45000')
    await user.type(screen.getByLabelText(i18n.t('settings.llm.apiKey.label')), 'secret-value')
    await user.type(
      screen.getByLabelText(i18n.t('settings.google.clientId.label')),
      'client-id.apps.googleusercontent.com',
    )
    await user.click(screen.getByRole('button', { name: i18n.t('settings.save') }))

    expect(screen.getByText(i18n.t('settings.saved'))).toBeInTheDocument()
    const state = useSettingsStore.getState()
    expect(state.llmConfig.baseUrl).toBe('https://api.example.com/v1')
    expect(state.llmConfig.model).toBe('model-x')
    expect(state.llmConfig.apiKey).toBe('secret-value')
    expect(state.llmConfig.timeoutMs).toBe(45000)
    expect(state.googleClientId).toBe('client-id.apps.googleusercontent.com')

    const raw = localStorage.getItem('compai_settings_v1') ?? ''
    expect(raw).not.toContain('secret-value')
    expect(raw).not.toContain('apiKey')
  })

  it('tests the connection with the current draft and announces success', async () => {
    const user = userEvent.setup()
    const probe = vi.fn(async () => undefined)
    const createClient = vi.fn(() => clientWithProbe(probe))
    const i18n = renderSettings(createClient)
    await fillEndpoint(user, i18n)

    await user.click(screen.getByRole('button', { name: i18n.t('settings.connection.test') }))

    await waitFor(() => expect(probe).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(i18n.t('settings.connection.ok', { model: 'model-x' }))).toBeInTheDocument()
    expect(useSettingsStore.getState().llmConfig.baseUrl).toBe('')
  })

  it('shows the typed probe error', async () => {
    const user = userEvent.setup()
    const createClient = vi.fn(() =>
      clientWithProbe(async () => {
        throw new LLMError({ code: 'AUTH_ERROR', i18nKey: 'llm.errors.auth', httpStatus: 401 })
      }),
    )
    const i18n = renderSettings(createClient)
    await fillEndpoint(user, i18n)

    await user.click(screen.getByRole('button', { name: i18n.t('settings.connection.test') }))
    expect(await screen.findByText(i18n.t('llm.errors.auth'))).toBeInTheDocument()
  })

  it('shows the generic probe rejection for HTTP 400 after fallback', async () => {
    const user = userEvent.setup()
    const createClient = vi.fn(() =>
      clientWithProbe(async () => {
        throw new LLMError({
          code: 'NETWORK_ERROR',
          i18nKey: 'llm.errors.network',
          httpStatus: 400,
        })
      }),
    )
    const i18n = renderSettings(createClient)
    await fillEndpoint(user, i18n)

    await user.click(screen.getByRole('button', { name: i18n.t('settings.connection.test') }))
    expect(await screen.findByText(i18n.t('settings.connection.rejected'))).toBeInTheDocument()
  })

  it('does not probe when the draft is invalid', async () => {
    const user = userEvent.setup()
    const createClient = vi.fn(() => clientWithProbe(async () => undefined))
    const i18n = renderSettings(createClient)

    await user.click(screen.getByRole('button', { name: i18n.t('settings.connection.test') }))

    expect(createClient).not.toHaveBeenCalled()
    expect(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label'))).toHaveFocus()
  })
})

describe('SettingsView learning and Drive sections', () => {
  it('hosts the target language, interface locale and pedagogy controls', async () => {
    const user = userEvent.setup()
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    const onTargetLanguageChange = vi.fn()
    const onUiLocaleChange = vi.fn()
    const i18n = renderSettings(undefined, {
      memoryStore,
      targetLanguage: 'de-DE',
      targetOptions: TARGET_OPTIONS,
      onTargetLanguageChange,
      uiLocale: 'en',
      onUiLocaleChange,
    })

    expect(
      screen.getByRole('heading', { name: i18n.t('settings.learning.title') }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))).toHaveValue('de-DE')
    expect(screen.getByLabelText(i18n.t('nav.drawer.language'))).toHaveValue('en')
    expect(screen.getByLabelText(i18n.t('studio.pedagogy.register'))).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(i18n.t('studio.pedagogy.register')), 'casual')
    await waitFor(() => {
      expect(memoryStore.getState().memory?.pedagogy_config.register).toBe('casual')
    })

    await user.selectOptions(screen.getByLabelText(i18n.t('topbar.targetLanguage.label')), 'en-US')
    expect(onTargetLanguageChange).toHaveBeenCalledWith('en-US')

    await user.selectOptions(screen.getByLabelText(i18n.t('nav.drawer.language')), 'es')
    expect(onUiLocaleChange).toHaveBeenCalledWith('es')
  })

  it('connects and disconnects Drive from Settings', async () => {
    const user = userEvent.setup()
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    const onConnectDrive = vi.fn()
    const onDisconnectDrive = vi.fn()
    const i18n = renderSettings(undefined, {
      memoryStore,
      sync: syncModel(),
      onConnectDrive,
      onDisconnectDrive,
    })

    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    expect(onConnectDrive).toHaveBeenCalledTimes(1)
  })

  it('shows Disconnect when a Drive session is active', async () => {
    const user = userEvent.setup()
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    const onDisconnectDrive = vi.fn()
    const i18n = renderSettings(undefined, {
      memoryStore,
      sync: syncModel({
        state: 'saved',
        statusKey: 'drive.status.saved',
        canConnect: false,
      }),
      onConnectDrive: vi.fn(),
      onDisconnectDrive,
    })

    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.disconnect') }))
    expect(onDisconnectDrive).toHaveBeenCalledTimes(1)
  })
})
