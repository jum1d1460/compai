import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it } from 'vitest'
import { HomeSessionView } from '../../components/views/HomeSessionView'
import { createI18n } from '../../config/i18n'
import { formatFullDate } from '../../services/sessionCalendar'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, LLMRequest, MemoryUpdates, WrittenStudioResponse } from '../../types/llm'
import { LLMError } from '../../types/llm'
import type { ClipboardPort } from '../../types/ui'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const TODAY = '2026-12-11'
const PAST = '2026-12-10'
const EMPTY_DAY = '2026-12-08'

const WRITTEN: WrittenStudioResponse = {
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

const UPDATES: MemoryUpdates = {
  new_errors: [
    { category: 'lexis', pattern: 'make a photo', correction: 'take a photo' },
  ],
  suggested_collocations: [{ expression: 'take a photo', meaning: 'hacer una foto' }],
}

const VOCE_TRANSCRIPT = 'I make a photo yesterday and we talked about work.'

function client(options: {
  readonly written?: WrittenStudioResponse
  readonly updates?: MemoryUpdates
  readonly fail?: LLMError
  readonly emptyUpdates?: boolean
} = {}): LLMClient {
  const updates = options.emptyUpdates === true
    ? { new_errors: [], suggested_collocations: [] }
    : (options.updates ?? UPDATES)
  return {
    config: {
      baseUrl: 'https://test.invalid/v1',
      apiKey: 'test-key',
      model: 'test',
      timeoutMs: 1000,
    },
    complete: async () => ({ content: JSON.stringify(options.written ?? WRITTEN) }),
    completeJSON: async (request: LLMRequest) => {
      if (options.fail !== undefined) throw options.fail
      const system = request.messages[0]?.content ?? ''
      return system.includes('Debrief instructions') ? updates : (options.written ?? WRITTEN)
    },
  } as unknown as LLMClient
}

function recordingClipboard(): ClipboardPort & { readonly calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    writeText: async (text: string) => {
      calls.push(text)
    },
  }
}

interface SetupOptions {
  readonly client?: LLMClient
  readonly seedToday?: boolean
  readonly seedPast?: boolean
  readonly seedError?: boolean
  readonly domain?: string
  readonly clipboard?: ClipboardPort
  readonly locale?: 'es' | 'en'
}

async function setup(options: SetupOptions = {}) {
  const i18n = createI18n({ lng: options.locale ?? 'en' })
  const memoryStore = createMemoryStore({
    drive: createFakeDrivePort(),
    debounceMs: 0,
    now: () => TODAY,
  })
  await memoryStore.getState().loadLanguageMemory('de-DE')
  if (options.seedToday === true) {
    memoryStore.getState().appendSessionTurns(TODAY, [
      { id: 'today_1', role: 'learner', content: 'Heute habe ich geübt.' },
      { id: 'today_1_reply', role: 'compa', content: 'Sehr gut! Weiter so.' },
    ])
  }
  if (options.seedPast !== false) {
    memoryStore.getState().appendSessionTurns(PAST, [
      { id: 'past_1', role: 'learner', content: 'Gestern habe ich gelernt.' },
      { id: 'past_1_reply', role: 'compa', content: 'Gestern war stark.' },
    ])
  }
  if (options.seedError === true) {
    memoryStore.getState().applyTurnUpdates({
      new_errors: [
        { category: 'grammar', pattern: 'ich habe gegangen', correction: 'ich bin gegangen' },
      ],
      suggested_collocations: [],
    })
  }
  if (options.domain !== undefined) {
    await memoryStore.getState().updatePedagogyConfig({ domain_context: options.domain })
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
        createClient={() => options.client ?? client()}
        clipboard={options.clipboard ?? recordingClipboard()}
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

function promptText(i18n: ReturnType<typeof createI18n>): string {
  return screen.getByLabelText(i18n.t('today.voice.prompt.aria')).textContent ?? ''
}

describe('HomeSessionView', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('opens on the compact calendar, then the two-column voice loop, then written practice', async () => {
    const { i18n } = await setup({ seedPast: false })
    const strip = document.querySelector('[data-calendar-strip]')
    expect(strip).not.toBeNull()

    const voiceHeading = screen.getByRole('heading', { name: i18n.t('today.voice.title') })
    const resultHeading = screen.getByRole('heading', { name: i18n.t('today.result.title') })
    const writtenHeading = screen.getByRole('heading', { name: i18n.t('today.written.title') })

    expect(
      (strip as HTMLElement).compareDocumentPosition(voiceHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      voiceHeading.compareDocumentPosition(writtenHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    const grid = voiceHeading.closest('article')?.parentElement
    expect(grid).toHaveClass('lg:grid-cols-2')
    expect(resultHeading.closest('article')).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: i18n.t('studio.pedagogy.show') })).toBeNull()
    expect(screen.queryByLabelText(i18n.t('studio.pedagogy.register'))).toBeNull()
    expect(screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })).not.toHaveFocus()
  })

  it('shows the recommendation from the ledger and rotates the prompt', async () => {
    const { user, i18n } = await setup({
      seedError: true,
      domain: 'software engineering',
      seedPast: false,
    })
    expect(
      screen.getByText(
        i18n.t('today.voice.recommendation.error.body', {
          pattern: 'ich habe gegangen',
          correction: 'ich bin gegangen',
        }),
      ),
    ).toBeInTheDocument()
    expect(promptText(i18n)).toContain('ich habe gegangen')
    expect(promptText(i18n)).toContain("## Today's recommendation")
    expect(
      screen.getByText(i18n.t('today.voice.recommendation.counter', { current: 1, total: 2 })),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: i18n.t('today.voice.recommendation.refresh') }),
    )

    expect(
      screen.getByText(i18n.t('today.voice.recommendation.counter', { current: 2, total: 2 })),
    ).toBeInTheDocument()
    expect(
      screen.getByText(i18n.t('today.voice.recommendation.domain.title', { domain: 'software engineering' })),
    ).toBeInTheDocument()
    expect(promptText(i18n)).toContain('software engineering')
  })

  it('copies the full prompt and confirms immediately', async () => {
    const clipboard = recordingClipboard()
    const { user, i18n } = await setup({ clipboard, seedError: true })
    const prompt = promptText(i18n)

    await user.click(screen.getByRole('button', { name: i18n.t('today.voice.copy.idle') }))

    expect(clipboard.calls).toHaveLength(1)
    expect(clipboard.calls[0]).toBe(prompt)
    expect(screen.getByText(i18n.t('today.voice.copy.success'))).toBeInTheDocument()
  })

  it('shows the copy failure without a false success', async () => {
    const failing: ClipboardPort = {
      writeText: async () => {
        throw new Error('denied')
      },
    }
    const { user, i18n } = await setup({ clipboard: failing })
    await user.click(screen.getByRole('button', { name: i18n.t('today.voice.copy.idle') }))

    expect(await screen.findByText(i18n.t('today.voice.copy.error'))).toBeInTheDocument()
    expect(screen.queryByText(i18n.t('today.voice.copy.success'))).toBeNull()
  })

  it('analyzes and saves the voice transcript into today’s session', async () => {
    const { user, i18n, memoryStore } = await setup({ client: client(), seedPast: false })

    await user.type(screen.getByLabelText(i18n.t('today.result.label')), VOCE_TRANSCRIPT)
    await user.click(screen.getByRole('button', { name: i18n.t('today.result.analyze') }))

    expect(await screen.findByText(i18n.t('today.result.saved'))).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('today.result.label'))).toHaveValue('')
    await waitFor(() => {
      const sessions = memoryStore.getState().memory?.sessions ?? []
      expect(sessions).toHaveLength(1)
      expect(sessions[0]?.date).toBe(TODAY)
      expect(sessions[0]?.turns).toHaveLength(1)
      expect(sessions[0]?.turns[0]?.role).toBe('learner')
      expect(sessions[0]?.turns[0]?.content).toBe(VOCE_TRANSCRIPT)
    })
    expect(
      memoryStore.getState().memory?.error_ledger.some((entry) => entry.pattern === 'make a photo'),
    ).toBe(true)
    expect(
      memoryStore.getState().memory?.collocations.some((entry) => entry.expression === 'take a photo'),
    ).toBe(true)
  })

  it('saves the transcript even when the analysis learns nothing new', async () => {
    const { user, i18n, memoryStore } = await setup({
      client: client({ emptyUpdates: true }),
      seedPast: false,
    })

    await user.type(screen.getByLabelText(i18n.t('today.result.label')), 'Nur ein Satz.')
    await user.click(screen.getByRole('button', { name: i18n.t('today.result.analyze') }))

    expect(await screen.findByText(i18n.t('today.result.saved'))).toBeInTheDocument()
    await waitFor(() => {
      expect(memoryStore.getState().memory?.sessions[0]?.turns).toHaveLength(1)
    })
  })

  it('makes no model call and writes nothing for an empty transcript', async () => {
    const { user, i18n, memoryStore } = await setup({ seedPast: false })
    await user.click(screen.getByRole('button', { name: i18n.t('today.result.analyze') }))

    expect(await screen.findByText(i18n.t('today.result.empty'))).toBeInTheDocument()
    expect(memoryStore.getState().memory?.sessions).toEqual([])
  })

  it('shows the configuration notice and does not write when the endpoint is incomplete', async () => {
    const { user, i18n, memoryStore } = await setup({ seedPast: false })
    useSettingsStore.getState().setLlmConfig({ baseUrl: '', apiKey: '', model: '', timeoutMs: 0 })

    await user.type(screen.getByLabelText(i18n.t('today.result.label')), 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('today.result.analyze') }))

    expect(await screen.findByText(i18n.t('studio.config.incomplete'))).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: i18n.t('studio.errors.openSettings') }).length,
    ).toBeGreaterThan(0)
    expect(memoryStore.getState().memory?.sessions).toEqual([])
  })

  it('keeps the transcript and writes nothing when the analysis fails', async () => {
    const error = new LLMError({
      code: 'AUTH_ERROR',
      i18nKey: 'llm.errors.auth',
      httpStatus: 401,
    })
    const { user, i18n, memoryStore } = await setup({
      client: client({ fail: error }),
      seedPast: false,
    })

    await user.type(screen.getByLabelText(i18n.t('today.result.label')), VOCE_TRANSCRIPT)
    await user.click(screen.getByRole('button', { name: i18n.t('today.result.analyze') }))

    expect(await screen.findByText(i18n.t('llm.errors.auth'))).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('today.result.label'))).toHaveValue(VOCE_TRANSCRIPT)
    expect(memoryStore.getState().memory?.sessions).toEqual([])
  })

  it('reviews a past day read-only, hides the voice loop, and returns to today', async () => {
    const { user, i18n } = await setup({ seedPast: true })
    await user.click(screen.getByRole('button', { name: dayButtonName(i18n, PAST, true) }))

    const date = formatFullDate(PAST, 'en')
    expect(
      screen.getByRole('heading', { name: i18n.t('calendar.reviewTitle', { date }) }),
    ).toBeInTheDocument()
    expect(screen.getByText('Gestern habe ich gelernt.')).toBeInTheDocument()
    expect(screen.getByText('Gestern war stark.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: i18n.t('today.voice.title') })).toBeNull()
    expect(screen.queryByRole('heading', { name: i18n.t('today.result.title') })).toBeNull()
    expect(screen.queryByRole('heading', { name: i18n.t('today.written.title') })).toBeNull()
    expect(screen.queryByRole('textbox', { name: i18n.t('studio.composer.label') })).toBeNull()

    await user.click(screen.getByRole('button', { name: i18n.t('calendar.backToToday') }))
    expect(screen.getByRole('heading', { name: i18n.t('today.title') })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: i18n.t('today.voice.title') })).toBeInTheDocument()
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

  it('keeps the written chat below the voice loop and persists its turns', async () => {
    const { user, i18n, memoryStore } = await setup({ seedPast: false })
    const composer = screen.getByRole('textbox', { name: i18n.t('studio.composer.label') })
    await user.type(composer, 'Hallo')
    await user.click(screen.getByRole('button', { name: i18n.t('studio.composer.send') }))

    expect(await screen.findByText(WRITTEN.reply)).toBeInTheDocument()
    expect(screen.getByText('ich habe gegangen')).toBeInTheDocument()
    await waitFor(() => {
      const sessions = memoryStore.getState().memory?.sessions ?? []
      expect(sessions).toHaveLength(1)
      expect(sessions[0]?.turns[0]?.content).toBe('Hallo')
      expect(sessions[0]?.turns[1]?.role).toBe('compa')
    })
    expect(screen.queryByRole('button', { name: i18n.t('studio.pedagogy.show') })).toBeNull()
  })

  it('shows a fresh-start suggestion for a brand new memory', async () => {
    const { i18n } = await setup({ seedPast: false })
    expect(
      screen.getByText(i18n.t('today.voice.recommendation.fresh.title')),
    ).toBeInTheDocument()
    expect(
      screen.getByText(i18n.t('today.voice.recommendation.counter', { current: 1, total: 1 })),
    ).toBeInTheDocument()
    expect(promptText(i18n)).toContain('Anchor: open topic.')
  })

  it('renders the Spanish surface with translated labels', async () => {
    const { i18n } = await setup({ locale: 'es', seedPast: false })
    expect(screen.getByRole('heading', { name: i18n.t('today.voice.title') })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: i18n.t('today.voice.recommendation.refresh') }),
    ).toBeInTheDocument()
    expect(screen.getByText(i18n.t('today.written.title'))).toBeInTheDocument()
    expect(screen.queryByText('Today’s recommendation')).toBeNull()
  })
})
