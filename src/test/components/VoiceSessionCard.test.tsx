import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { VoiceSessionCard } from '../../components/home/VoiceSessionCard'
import { createI18n } from '../../config/i18n'
import { pickDailyRecommendation } from '../../services/sessionRecommender'
import type { ClipboardPort } from '../../types/ui'
import { makeMemory } from '../fixtures/memoryFixture'

const MEMORY = makeMemory({
  error_ledger: [
    {
      id: 'frequent',
      category: 'grammar',
      pattern: 'ich habe gegangen',
      correction: 'ich bin gegangen',
      occurrences: 6,
      status: 'active',
      last_seen: '2026-12-10',
    },
    {
      id: 'second',
      category: 'lexis',
      pattern: 'make a photo',
      correction: 'take a photo',
      occurrences: 3,
      status: 'active',
      last_seen: '2026-12-09',
    },
  ],
  sessions: [
    {
      id: 'ses',
      date: '2026-12-09',
      turns: [{ id: 'turn', role: 'learner', content: 'Ein Thema.' }],
    },
  ],
  pedagogy_config: { domain_context: 'software engineering' },
})

function clipboardSpy(): ClipboardPort & { readonly calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    writeText: async (text: string) => {
      calls.push(text)
    },
  }
}

function renderCard(
  overrides: {
    readonly variant?: number
    readonly clipboard?: ClipboardPort
    readonly onRefreshRecommendation?: () => void
  } = {},
) {
  const i18n = createI18n({ lng: 'en' })
  const variant = overrides.variant ?? 0
  const clipboard = overrides.clipboard ?? clipboardSpy()
  const onRefreshRecommendation = overrides.onRefreshRecommendation ?? vi.fn()
  const view = render(
    <I18nextProvider i18n={i18n}>
      <VoiceSessionCard
        memory={MEMORY}
        recommendation={pickDailyRecommendation(MEMORY, variant)}
        recommendationIndex={variant}
        recommendationCount={4}
        onRefreshRecommendation={onRefreshRecommendation}
        clipboard={clipboard}
      />
    </I18nextProvider>,
  )
  return { ...view, i18n, clipboard, onRefreshRecommendation, variant }
}

describe('VoiceSessionCard', () => {
  it('renders the recommendation, the full prompt, and the primary copy action', () => {
    const { i18n } = renderCard()

    expect(screen.getByRole('heading', { name: i18n.t('today.voice.title') })).toBeInTheDocument()
    expect(screen.getByText(i18n.t('today.voice.recommendation.label'))).toBeInTheDocument()
    expect(
      screen.getByText(i18n.t('today.voice.recommendation.error.title', { category: 'Grammar' })),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        i18n.t('today.voice.recommendation.error.body', {
          pattern: 'ich habe gegangen',
          correction: 'ich bin gegangen',
        }),
      ),
    ).toBeInTheDocument()
    expect(screen.getByText(i18n.t('today.voice.recommendation.counter', { current: 1, total: 4 })))
      .toBeInTheDocument()

    const prompt = screen.getByLabelText(i18n.t('today.voice.prompt.aria'))
    expect(prompt.textContent).toContain("## Today's recommendation")
    expect(prompt.textContent).toContain('ich habe gegangen')
    expect(prompt).toHaveAttribute('tabindex', '0')
  })

  it('copies the exact prompt and confirms immediately', async () => {
    const user = userEvent.setup()
    const { i18n, clipboard } = renderCard()
    const prompt = screen.getByLabelText(i18n.t('today.voice.prompt.aria')).textContent ?? ''

    await user.click(screen.getByRole('button', { name: i18n.t('today.voice.copy.idle') }))

    expect((clipboard as unknown as { calls: string[] }).calls).toHaveLength(1)
    expect((clipboard as unknown as { calls: string[] }).calls[0]).toBe(prompt)
    expect(screen.getByText(i18n.t('today.voice.copy.success'))).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: i18n.t('today.voice.copy.success') }),
    ).toBeInTheDocument()
  })

  it('shows the translated failure when the clipboard rejects', async () => {
    const user = userEvent.setup()
    const clipboard: ClipboardPort = {
      writeText: async () => {
        throw new Error('denied')
      },
    }
    const { i18n } = renderCard({ clipboard })

    await user.click(screen.getByRole('button', { name: i18n.t('today.voice.copy.idle') }))
    expect(await screen.findByText(i18n.t('today.voice.copy.error'))).toBeInTheDocument()
    expect(screen.queryByText(i18n.t('today.voice.copy.success'))).toBeNull()
  })

  it('asks for another recommendation with one activation', async () => {
    const user = userEvent.setup()
    const { i18n, onRefreshRecommendation } = renderCard()

    await user.click(
      screen.getByRole('button', { name: i18n.t('today.voice.recommendation.refresh') }),
    )
    expect(onRefreshRecommendation).toHaveBeenCalledTimes(1)
  })

  it('resets the copy confirmation when the recommendation changes', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const clipboard = clipboardSpy()
    const props = {
      memory: MEMORY,
      recommendationIndex: 0,
      recommendationCount: 4,
      onRefreshRecommendation: vi.fn(),
      clipboard,
    }
    const view = render(
      <I18nextProvider i18n={i18n}>
        <VoiceSessionCard
          {...props}
          recommendation={pickDailyRecommendation(MEMORY, 0)}
        />
      </I18nextProvider>,
    )

    await user.click(screen.getByRole('button', { name: i18n.t('today.voice.copy.idle') }))
    expect(screen.getByText(i18n.t('today.voice.copy.success'))).toBeInTheDocument()

    view.rerender(
      <I18nextProvider i18n={i18n}>
        <VoiceSessionCard
          {...props}
          recommendation={pickDailyRecommendation(MEMORY, 1)}
        />
      </I18nextProvider>,
    )

    expect(screen.queryByText(i18n.t('today.voice.copy.success'))).toBeNull()
    expect(
      screen.getByRole('button', { name: i18n.t('today.voice.copy.idle') }),
    ).toBeInTheDocument()
  })
})
