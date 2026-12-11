import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it } from 'vitest'
import { HomeSessionView } from '../../components/views/HomeSessionView'
import { createI18n } from '../../config/i18n'
import { formatFullDate } from '../../services/sessionCalendar'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type {
  LLMClient,
  WrittenStudioResponse,
} from '../../types/llm'
import { LLMError } from '../../types/llm'
import type { SessionTurnInput } from '../../types/memory'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const TODAY = '2026-12-11'
const PAST = '2026-12-10'
const EMPTY_DAY = '2026-12-08'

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

const TODAY_LEARNER: SessionTurnInput = {
  id: 'today_1',
  role: 'learner',
  content: 'Heute habe ich geübt.',
}
const TODAY_COMPA: SessionTurnInput = {
  id: 'today_1_reply',
  role: 'compa',
  content: 'Sehr gut! Weiter so.',
}
const PAST_LEARNER: SessionTurnInput = {
  id: 'past_1',
  role: 'learner',
  content: 'Gestern habe ich gelernt.',
}
const PAST_COMPA: SessionTurnInput = {
  id: 'past_1_reply',
  role: 'compa',
  content: 'Gestern war stark.',
  corrections: [
    {
      original: 'ich habe gelernt',
      corrected: 'ich habe gelernt',
      tier: 'naturalness',
      explanation: 'Correcto, pero suena más natural con el contexto.',
    },
  ],
}

function stubClient(response: WrittenStudioResponse = RESPONSE): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: 'test-key', model: 'test', timeoutMs: 1000 },
    complete: async () => ({ content: JSON.stringify(response) }),
    completeJSON: async () => response,
  } as unknown as LLMClient
}

function failingClient(error: LLMError): LLMClient {
  return {
    config: { baseUrl: 'https://test.invalid/v1', apiKey: 'test-key', model: 'test', timeoutMs: 1000 },
    complete: async () => {
      throw error
    },
    completeJSON: async () => {
      throw error
    },
  } as unknown as LLMClient
}

interface SetupOptions {
  readonly client?: LLMClient
  readonly seedToday?: boolean
  readonly seedPast?: boolean
}

async function setup(options: SetupOptions = {}) {
  const i18n = createI18n({ lng: 'en' })
  const memoryStore = createMemoryStore({
    drive: createFakeDrivePort(),
    debounceMs: 0,
    now: () => TODAY,
  })
  await memoryStore.getState().loadLanguageMemory('de-DE')
  if (options.seedToday === true) {
    memoryStore.getState().appendSessionTurns(TODAY, [TODAY_LEARNER, TODAY_COMPA])
  }
  if (options.seedPast !== false) {
    memoryStore.getState().appendSessionTurns(PAST, [PAST_LEARNER, PAST_COMPA])
  }
  useSettingsStore.getState().setLlmConfig({
    baseUrl: 'https://test.invalid/v1',
    apiKey: 'test-key',
    model: 'test',
    timeoutMs: 1000,
  })

  const user = userEvent.setup()
  render(
    <I18nextProvider i18n={i18n}>
      <HomeSessionView
        memoryStore={memoryStore}
        settingsStore={useSettingsStore}
        createClient={() => options.client ?? stubClient()}
        now={() => new Date(`${TODAY}T12:00:00Z`)}
        timeZone="UTC"
      />
    </I18nextProvider>,
  )
  return { user, i18n, memoryStore }
}

function dayButtonName(i18n: ReturnType<typeof createI18n>, date: string, active: boolean): string {
  return i18n.t('calendar.dayLabel', {
    date: formatFullDate(date, 'en'),
    status: i18n.t(active ? 'calendar.activity' : 'calendar.noActivity'),
  })
}

describe('HomeSessionView', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('opens directly on today with the composer focused and pedagogy collapsed', async () => {
    const { user, i18n } = await setup({ seedPast: false })
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
    const composer = screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })
    expect(composer).toHaveFocus()
    expect(screen.queryByLabelText(i18n.t('studio.pedagogy.register'))).toBeNull()

    const disclosure = screen.getByRole('button', { name: i18n.t('studio.pedagogy.show') })
    expect(disclosure).toHaveAttribute('aria-expanded', 'false')

    await user.click(disclosure)
    expect(screen.getByLabelText(i18n.t('studio.pedagogy.register'))).toHaveValue('formal')
    expect(screen.getByLabelText(i18n.t('studio.pedagogy.strictness'))).toHaveValue('strict')
    expect(screen.getByRole('button', { name: i18n.t('studio.pedagogy.hide') })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('writes a pedagogy change through the existing store action', async () => {
    const { user, i18n, memoryStore } = await setup({ seedPast: false })
    await user.click(screen.getByRole('button', { name: i18n.t('studio.pedagogy.show') }))
    await user.selectOptions(
      screen.getByLabelText(i18n.t('studio.pedagogy.register')),
      'casual',
    )

    await waitFor(() => {
      expect(memoryStore.getState().memory?.pedagogy_config.register).toBe('casual')
    })
  })

  it('hydrates today’s stored session at mount', async () => {
    const { i18n } = await setup({ seedToday: true, seedPast: false })
    expect(await screen.findByText(TODAY_LEARNER.content)).toBeInTheDocument()
    expect(screen.getByText(TODAY_COMPA.content)).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })).toHaveValue('')
  })

  it('sends a turn, renders corrections, and appends today’s session exactly once', async () => {
    const { user, i18n, memoryStore } = await setup({ seedPast: false })
    const composer = screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })
    await user.type(composer, 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('studio.composer.send') }))

    expect(await screen.findByText(RESPONSE.reply)).toBeInTheDocument()
    await waitFor(() => {
      const sessions = memoryStore.getState().memory?.sessions ?? []
      expect(sessions).toHaveLength(1)
      expect(sessions[0]?.date).toBe(TODAY)
      expect(sessions[0]?.turns).toHaveLength(2)
      expect(sessions[0]?.turns[0]?.content).toBe('Hallo')
      expect(sessions[0]?.turns[1]?.corrections).toHaveLength(1)
    })
    expect(composer).toHaveValue('')
    expect(memoryStore.getState().memory?.error_ledger).toHaveLength(1)
  })

  it('keeps a failed message in the composer and persists nothing', async () => {
    const { user, i18n, memoryStore } = await setup({
      client: failingClient(
        new LLMError({ code: 'AUTH_ERROR', i18nKey: 'llm.errors.auth', httpStatus: 401 }),
      ),
      seedPast: false,
    })
    const composer = screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })
    await user.type(composer, 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('studio.composer.send') }))

    expect(await screen.findByText(i18n.t('llm.errors.auth'))).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: i18n.t('studio.errors.openSettings') }),
    ).toBeInTheDocument()
    expect(composer).toHaveValue('Hallo')
    expect(memoryStore.getState().memory?.sessions).toEqual([])
  })

  it('reviews a past day read-only and returns to today', async () => {
    const { user, i18n } = await setup({ seedPast: true })
    await user.click(screen.getByRole('button', { name: dayButtonName(i18n, PAST, true) }))

    const date = formatFullDate(PAST, 'en')
    expect(
      screen.getByRole('heading', { name: i18n.t('calendar.reviewTitle', { date }) }),
    ).toBeInTheDocument()
    expect(screen.getByText(PAST_LEARNER.content)).toBeInTheDocument()
    expect(screen.getByText(PAST_COMPA.content)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: i18n.t('studio.composer.label') })).toBeNull()

    await user.click(screen.getByRole('button', { name: i18n.t('calendar.backToToday') }))
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })).toBeInTheDocument()
  })

  it('shows a translated empty state for a day without activity', async () => {
    const { user, i18n } = await setup({ seedPast: true })
    await user.click(screen.getByRole('button', { name: dayButtonName(i18n, EMPTY_DAY, false) }))

    expect(
      screen.getByText(
        i18n.t('calendar.empty.title', { date: formatFullDate(EMPTY_DAY, 'en') }),
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: i18n.t('calendar.backToToday') })).toBeInTheDocument()
  })

  it('never mutates history when reviewing', async () => {
    const { user, i18n, memoryStore } = await setup({ seedPast: true })
    const before = JSON.stringify(memoryStore.getState().memory?.sessions)
    await user.click(screen.getByRole('button', { name: dayButtonName(i18n, PAST, true) }))
    expect(JSON.stringify(memoryStore.getState().memory?.sessions)).toBe(before)
  })

  it('creates no empty session when nothing is sent', async () => {
    const { memoryStore } = await setup({ seedPast: false })
    expect(memoryStore.getState().memory?.sessions).toEqual([])
  })
})
