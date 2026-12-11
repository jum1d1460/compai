import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from '../../components/layout/AppShell'
import { createI18n } from '../../config/i18n'
import { formatFullDate } from '../../services/sessionCalendar'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, MemoryUpdates } from '../../types/llm'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const TODAY = '2026-12-11'
const PAST = '2026-12-10'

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

interface RenderOptions {
  readonly locale?: 'es' | 'en'
  readonly seedPast?: boolean
  readonly createClient?: () => LLMClient
}

async function renderShell(options: RenderOptions = {}) {
  const i18n = createI18n({ lng: options.locale ?? 'es' })
  useSettingsStore.getState().setUiLocale(options.locale ?? 'es')
  useSettingsStore.getState().setActiveTargetLang('de-DE')
  const drive = createFakeDrivePort()
  const memoryStore = createMemoryStore({
    drive,
    debounceMs: 0,
    now: () => TODAY,
  })
  await memoryStore.getState().loadLanguageMemory('de-DE')
  if (options.seedPast === true) {
    memoryStore.getState().appendSessionTurns(PAST, [
      { id: 'past_1', role: 'learner', content: 'Gestern habe ich gelernt.' },
      { id: 'past_1_reply', role: 'compa', content: 'Gestern war stark.' },
    ])
  }
  const user = userEvent.setup()
  render(
    <I18nextProvider i18n={i18n}>
      <AppShell
        memoryStore={memoryStore}
        settingsStore={useSettingsStore}
        createClient={options.createClient ?? stubClient}
        now={() => new Date(`${TODAY}T12:00:00Z`)}
        timeZone="UTC"
      />
    </I18nextProvider>,
  )
  return { i18n, drive, memoryStore, user }
}

async function openDrawer(user: ReturnType<typeof userEvent.setup>, i18n: ReturnType<typeof createI18n>) {
  await user.click(screen.getByRole('button', { name: i18n.t('nav.menu.open') }))
  return screen.getByRole('dialog', { name: i18n.t('nav.drawer.title') })
}

describe('AppShell', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('opens on Today’s Session with no navigation visible and the footer present', async () => {
    const { i18n } = await renderShell()
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: i18n.t('nav.voice') })).toBeNull()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: i18n.t('nav.menu.open') })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('reaches all four destinations from the hidden drawer and returns to today', async () => {
    const { i18n, user } = await renderShell()

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.voice') }))
    expect(screen.getByRole('heading', { name: i18n.t('voice.title') })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.wiki') }))
    expect(screen.getByRole('heading', { name: i18n.t('wiki.title') })).toBeInTheDocument()

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.settings') }))
    expect(screen.getByRole('heading', { name: i18n.t('settings.title') })).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label'))).toBeInTheDocument()

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.today') }))
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
  })

  it('changes the interface locale from the drawer without reloading the target language', async () => {
    const { i18n, drive, memoryStore, user } = await renderShell({ locale: 'es' })
    const loadsBefore = drive.calls.filter((call) => call.method === 'findOrCreateMemoryFile').length

    await openDrawer(user, i18n)
    const selector = screen.getByLabelText(i18n.t('nav.drawer.language'))
    await user.selectOptions(selector, 'en')

    expect(screen.getByRole('dialog', { name: 'Go to' })).toBeInTheDocument()
    expect(selector).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Today’s Session' })).toBeInTheDocument()
    expect(memoryStore.getState().activeTargetLang).toBe('de-DE')
    expect(drive.calls.filter((call) => call.method === 'findOrCreateMemoryFile')).toHaveLength(
      loadsBefore,
    )
    expect(document.documentElement.lang).toBe('en')
  })

  it('returns to Today when the target language changes', async () => {
    const { i18n, memoryStore, user } = await renderShell()
    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.settings') }))
    expect(screen.getByRole('heading', { name: i18n.t('settings.title') })).toBeInTheDocument()

    await user.selectOptions(
      screen.getByLabelText(i18n.t('topbar.targetLanguage.label')),
      'fr-FR',
    )

    await waitFor(() => expect(memoryStore.getState().activeTargetLang).toBe('fr-FR'))
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
  })

  it('resets review mode after visiting another destination and returning', async () => {
    const { i18n, user } = await renderShell({ seedPast: true })
    const date = formatFullDate(PAST, 'es')
    await user.click(
      screen.getByRole('button', {
        name: i18n.t('calendar.dayLabel', {
          date,
          status: i18n.t('calendar.activity'),
        }),
      }),
    )
    expect(
      screen.getByRole('heading', { name: i18n.t('calendar.reviewTitle', { date }) }),
    ).toBeInTheDocument()

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.voice') }))
    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.today') }))

    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
    expect(screen.queryByText(i18n.t('today.reviewBadge'))).toBeNull()
  })

  it('shows a localized last-sync timestamp from the sync model', async () => {
    const { i18n, memoryStore } = await renderShell({ locale: 'en' })
    memoryStore.setState({ lastSyncedAt: '2026-12-11T14:30:00Z' })

    const date = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date('2026-12-11T14:30:00Z'))
    expect(await screen.findByText(i18n.t('topbar.drive.lastSynced', { date }))).toBeInTheDocument()
    expect(screen.queryByText('2026-12-11T14:30:00Z')).not.toBeInTheDocument()
  })

  it('connects Drive with a direct activation and blocks a missing client id', async () => {
    const i18n = createI18n({ lng: 'en' })
    const user = userEvent.setup()
    const requestToken = vi.fn(async () => ({
      ok: true as const,
      data: { accessToken: 'token', expiresAt: 0, scope: 'scope' },
    }))
    useSettingsStore.getState().setGoogleClientId('client-id')
    useSettingsStore.getState().setUiLocale('en')
    useSettingsStore.getState().setActiveTargetLang('de-DE')
    const memoryStore = createMemoryStore({
      drive: createFakeDrivePort(),
      debounceMs: 0,
      now: () => TODAY,
    })
    await memoryStore.getState().loadLanguageMemory('de-DE')

    render(
      <I18nextProvider i18n={i18n}>
        <AppShell
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          requestToken={requestToken}
          now={() => new Date(`${TODAY}T12:00:00Z`)}
          timeZone="UTC"
        />
      </I18nextProvider>,
    )
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    await waitFor(() => expect(requestToken).toHaveBeenCalledWith('client-id'))

    cleanup()
    useSettingsStore.getState().setGoogleClientId('')
    const secondStore = createMemoryStore({
      drive: createFakeDrivePort(),
      debounceMs: 0,
      now: () => TODAY,
    })
    await secondStore.getState().loadLanguageMemory('de-DE')
    render(
      <I18nextProvider i18n={i18n}>
        <AppShell
          memoryStore={secondStore}
          settingsStore={useSettingsStore}
          requestToken={requestToken}
        />
      </I18nextProvider>,
    )
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    expect(await screen.findByText(i18n.t('topbar.drive.settingsRequired'))).toBeInTheDocument()
    expect(requestToken).toHaveBeenCalledTimes(1)
  })
})
