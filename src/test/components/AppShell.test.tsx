import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '../../components/layout/AppShell'
import { createI18n } from '../../config/i18n'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, MemoryUpdates } from '../../types/llm'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const UPDATES: MemoryUpdates = {
  new_errors: [],
  suggested_collocations: [{ expression: 'take a photo', meaning: 'hacer una foto' }],
}

function stubClient(): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: '', model: 'test', timeoutMs: 1000 },
    complete: async () => ({ content: JSON.stringify(UPDATES) }),
    completeJSON: async () => UPDATES,
  } as unknown as LLMClient
}

function renderShell(options: { readonly createClient?: () => LLMClient } = {}) {
  const i18n = createI18n({ lng: 'es' })
  const drive = createFakeDrivePort()
  const memoryStore = createMemoryStore({ drive, debounceMs: 0 })
  const view = render(
    <I18nextProvider i18n={i18n}>
      <AppShell
        memoryStore={memoryStore}
        settingsStore={useSettingsStore}
        createClient={options.createClient}
      />
    </I18nextProvider>,
  )
  return { i18n, drive, memoryStore, view }
}

function panel(id: 'studio' | 'voice' | 'wiki' | 'settings'): HTMLElement {
  const element = document.getElementById(`panel-${id}`)
  if (element === null) throw new Error(`missing panel-${id}`)
  return element
}

describe('AppShell', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('loads the resolved language once and exposes the four translated tabs', async () => {
    const { i18n, memoryStore } = renderShell()
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())

    expect(memoryStore.getState().activeTargetLang).toBe('en-US')
    expect(memoryStore.getState().syncStatus).toBe('offline')
    expect(screen.getByRole('tab', { name: i18n.t('nav.studio') })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tab', { name: i18n.t('nav.voice') })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: i18n.t('nav.wiki') })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: i18n.t('nav.settings') })).toBeInTheDocument()
  })

  it('switches interface locale without reloading the target language', async () => {
    const user = userEvent.setup()
    const { i18n, drive, memoryStore } = renderShell()
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())
    const loadsBefore = drive.calls.filter((call) => call.method === 'findOrCreateMemoryFile').length

    await user.selectOptions(screen.getByLabelText(i18n.t('topbar.uiLocale.label')), 'en')

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Written Studio' })).toBeInTheDocument()
    })
    expect(memoryStore.getState().activeTargetLang).toBe('en-US')
    expect(drive.calls.filter((call) => call.method === 'findOrCreateMemoryFile')).toHaveLength(
      loadsBefore,
    )
  })

  it('keeps the document title and lang in sync with the interface locale', async () => {
    const user = userEvent.setup()
    useSettingsStore.getState().setUiLocale('es')
    const { i18n, memoryStore } = renderShell()
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())

    expect(document.documentElement.lang).toBe('es')
    expect(document.title).toBe(i18n.t('app.title'))

    await user.selectOptions(screen.getByLabelText(i18n.t('topbar.uiLocale.label')), 'en')

    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(document.title).toBe(i18n.t('app.title'))
  })

  it('switches target language and requests the new language', async () => {
    const user = userEvent.setup()
    const { i18n, memoryStore } = renderShell()
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())

    await user.selectOptions(
      screen.getByLabelText(i18n.t('topbar.targetLanguage.label')),
      'de-DE',
    )

    await waitFor(() => expect(memoryStore.getState().activeTargetLang).toBe('de-DE'))
    expect(memoryStore.getState().memory?.language_config.target_language.code).toBe('de-DE')
  })

  it('navigates to Settings and shows the translated form', async () => {
    const user = userEvent.setup()
    const { i18n, memoryStore } = renderShell()
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())

    await user.click(screen.getByRole('tab', { name: i18n.t('nav.settings') }))

    expect(screen.getByRole('heading', { name: i18n.t('settings.title') })).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label'))).toBeInTheDocument()
  })

  it('opens Settings from the Written Studio empty-API-key advisory', async () => {
    const user = userEvent.setup()
    useSettingsStore.getState().setLlmConfig({
      baseUrl: 'https://test.invalid/v1',
      model: 'test',
      timeoutMs: 1000,
      apiKey: '',
    })
    const { i18n, memoryStore } = renderShell({ createClient: stubClient })
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())

    const studio = panel('studio')
    const advisory = await within(studio).findByText(i18n.t('studio.config.apiKeyMissing'))
    const shortcut = advisory.closest('[role="status"]')?.querySelector('button')
    expect(shortcut).not.toBeNull()

    await user.click(shortcut as HTMLButtonElement)

    expect(panel('settings').hasAttribute('hidden')).toBe(false)
    expect(screen.getByRole('tab', { name: i18n.t('nav.settings') })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('opens Settings from the Voice Bridge debrief advisory', async () => {
    const user = userEvent.setup()
    useSettingsStore.getState().setLlmConfig({
      baseUrl: 'https://test.invalid/v1',
      model: 'test',
      timeoutMs: 1000,
      apiKey: '',
    })
    const { i18n, memoryStore } = renderShell({ createClient: stubClient })
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())

    await user.click(screen.getByRole('tab', { name: i18n.t('nav.voice') }))
    const voice = panel('voice')
    await user.type(within(voice).getByLabelText(i18n.t('voice.debrief.title')), 'Hallo')
    await user.click(within(voice).getByRole('button', { name: i18n.t('voice.debrief.analyze') }))

    await within(voice).findByText(i18n.t('studio.config.apiKeyMissing'))
    await user.click(
      within(voice).getByRole('button', { name: i18n.t('studio.errors.openSettings') }),
    )

    expect(panel('settings').hasAttribute('hidden')).toBe(false)
  })

  it('shows a localized last-sync timestamp from the sync model', async () => {
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    render(
      <I18nextProvider i18n={i18n}>
        <AppShell
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          timeZone="UTC"
        />
      </I18nextProvider>,
    )
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())
    memoryStore.setState({ lastSyncedAt: '2026-12-11T14:30:00Z' })

    const date = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date('2026-12-11T14:30:00Z'))
    expect(await screen.findByText(i18n.t('topbar.drive.lastSynced', { date }))).toBeInTheDocument()
    expect(screen.queryByText('2026-12-11T14:30:00Z')).not.toBeInTheDocument()
  })

  it('connects Drive with a token and blocks a missing client id', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const drive = createFakeDrivePort()
    const memoryStore = createMemoryStore({ drive, debounceMs: 0 })
    const requestToken = vi.fn(async () => ({
      ok: true as const,
      data: { accessToken: 'token', expiresAt: 0, scope: 'scope' },
    }))
    useSettingsStore.getState().setGoogleClientId('client-id')
    render(
      <I18nextProvider i18n={i18n}>
        <AppShell
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          requestToken={requestToken}
        />
      </I18nextProvider>,
    )
    await waitFor(() => expect(memoryStore.getState().memory).not.toBeNull())
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    await waitFor(() => expect(requestToken).toHaveBeenCalledWith('client-id'))
    expect(memoryStore.getState().driveSession?.accessToken).toBe('token')

    cleanup()
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
    const secondStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0 })
    render(
      <I18nextProvider i18n={i18n}>
        <AppShell memoryStore={secondStore} settingsStore={useSettingsStore} requestToken={requestToken} />
      </I18nextProvider>,
    )
    await waitFor(() => expect(secondStore.getState().memory).not.toBeNull())
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    expect(await screen.findByText(i18n.t('topbar.drive.settingsRequired'))).toBeInTheDocument()
    expect(requestToken).toHaveBeenCalledTimes(1)
  })
})
