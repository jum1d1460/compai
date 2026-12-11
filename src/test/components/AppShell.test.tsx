import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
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

  it('keeps the header passive: one menu button, no configuration controls', async () => {
    const { i18n } = await renderShell()
    const header = screen.getAllByRole('banner')[0] as HTMLElement

    expect(within(header).getAllByRole('button')).toHaveLength(1)
    expect(within(header).queryByRole('combobox')).toBeNull()
    expect(
      within(header).queryByRole('button', { name: i18n.t('topbar.drive.connect') }),
    ).toBeNull()
    expect(
      within(header).getByRole('group', {
        name: i18n.t('topbar.targetLanguage.current', { language: 'Deutsch' }),
      }),
    ).toBeInTheDocument()
    expect(within(header).getByText(i18n.t('drive.status.offline'))).toBeInTheDocument()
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

  it('returns to Today when the target language changes from the drawer', async () => {
    const { i18n, memoryStore, user } = await renderShell()
    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.voice') }))
    expect(screen.getByRole('heading', { name: i18n.t('voice.title') })).toBeInTheDocument()

    await openDrawer(user, i18n)
    await user.selectOptions(
      screen.getByLabelText(i18n.t('topbar.targetLanguage.label')),
      'fr-FR',
    )

    await waitFor(() => expect(memoryStore.getState().activeTargetLang).toBe('fr-FR'))
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
  })

  it('keeps Settings open when the target language changes there', async () => {
    const { i18n, memoryStore, user } = await renderShell()
    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.settings') }))
    expect(screen.getByRole('heading', { name: i18n.t('settings.title') })).toBeInTheDocument()

    await user.selectOptions(
      screen.getByLabelText(i18n.t('topbar.targetLanguage.label')),
      'fr-FR',
    )

    await waitFor(() => expect(memoryStore.getState().activeTargetLang).toBe('fr-FR'))
    expect(screen.getByRole('heading', { name: i18n.t('settings.title') })).toBeInTheDocument()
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

  it('does not render the last-sync timestamp in the passive header', async () => {
    const { i18n, memoryStore } = await renderShell({ locale: 'en' })
    memoryStore.setState({ lastSyncedAt: '2026-12-11T14:30:00Z' })

    const date = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date('2026-12-11T14:30:00Z'))
    expect(screen.queryByText(i18n.t('topbar.drive.lastSynced', { date }))).toBeNull()
    expect(screen.queryByText('2026-12-11T14:30:00Z')).not.toBeInTheDocument()
  })

  it('connects Drive from the drawer with a direct activation and blocks a missing client id', async () => {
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
    await openDrawer(user, i18n)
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
          now={() => new Date(`${TODAY}T12:00:00Z`)}
          timeZone="UTC"
        />
      </I18nextProvider>,
    )
    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    expect(await screen.findByText(i18n.t('topbar.drive.settingsRequired'))).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: i18n.t('settings.title') })).toBeInTheDocument()
    expect(requestToken).toHaveBeenCalledTimes(1)
  })

  it('disconnects Drive from Settings', async () => {
    const { i18n, memoryStore, user } = await renderShell({ locale: 'en' })
    memoryStore.setState({ driveSession: { accessToken: 'token' }, syncStatus: 'saved' })

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: i18n.t('nav.settings') }))
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.disconnect') }))

    expect(memoryStore.getState().driveSession).toBeNull()
    expect(screen.getAllByText(i18n.t('drive.status.offline')).length).toBeGreaterThan(0)
  })
})

describe('AppShell language surfaces', () => {
  it('re-renders the header, drawer, Settings and home in the selected language', async () => {
    const { i18n, user } = await renderShell({ locale: 'es' })

    expect(
      screen.getByRole('group', {
        name: i18n.t('topbar.targetLanguage.current', { language: 'Deutsch' }),
      }),
    ).toBeInTheDocument()

    await openDrawer(user, i18n)
    const selector = screen.getByLabelText(i18n.t('nav.drawer.language'))
    await user.selectOptions(selector, 'en')

    expect(screen.getByRole('dialog', { name: 'Go to' })).toBeInTheDocument()
    expect(screen.getByLabelText('Language you\'re learning')).toBeInTheDocument()
    expect(screen.getByText('Connect Drive')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Learning' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Drive connection' })).toBeInTheDocument()

    await openDrawer(user, i18n)
    await user.click(screen.getByRole('button', { name: 'Today’s Session' }))
    expect(screen.getByRole('heading', { name: 'Gemini Live session' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Session result' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Written chat with CompAI' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy prompt' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Analyze and save session' })).toBeInTheDocument()
  })
})
