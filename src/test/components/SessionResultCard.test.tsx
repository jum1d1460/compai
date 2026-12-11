import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { SessionResultCard } from '../../components/home/SessionResultCard'
import type { SessionResultController } from '../../components/hooks/useSessionResult'
import { createI18n } from '../../config/i18n'
import { LLMError } from '../../types/llm'

function controller(overrides: Partial<SessionResultController> = {}): SessionResultController {
  return {
    transcript: '',
    state: { status: 'idle' },
    notice: null,
    setTranscript: vi.fn(),
    analyzeAndSave: vi.fn(async () => undefined),
    retry: vi.fn(async () => undefined),
    dismissNotice: vi.fn(),
    ...overrides,
  }
}

function renderCard(
  overrides: Partial<SessionResultController> = {},
  onOpenSettings = vi.fn(),
) {
  const i18n = createI18n({ lng: 'en' })
  const control = controller(overrides)
  render(
    <I18nextProvider i18n={i18n}>
      <SessionResultCard controller={control} onOpenSettings={onOpenSettings} />
    </I18nextProvider>,
  )
  return { i18n, control, onOpenSettings }
}

describe('SessionResultCard', () => {
  it('renders the labelled transcript field and analyze action', async () => {
    const user = userEvent.setup()
    const { i18n, control } = renderCard()

    const field = screen.getByLabelText(i18n.t('today.result.label'))
    expect(field).toHaveAttribute('placeholder', i18n.t('today.result.placeholder'))
    await user.click(
      screen.getByRole('button', { name: i18n.t('today.result.analyze') }),
    )
    expect(control.analyzeAndSave).toHaveBeenCalledTimes(1)
  })

  it('shows the in-flight label and blocks the action', () => {
    const { i18n } = renderCard({ state: { status: 'analyzing', requestId: 1 } })
    const button = screen.getByRole('button', { name: i18n.t('today.result.analyzing') })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('announces a saved session and the character count', () => {
    const { i18n } = renderCard({ transcript: 'Hallo', notice: 'saved' })
    expect(screen.getByText(i18n.t('today.result.saved'))).toBeInTheDocument()
    expect(
      screen.getByText(i18n.t('today.result.characterCount', { count: 5 })),
    ).toBeInTheDocument()
  })

  it('shows the empty notice', () => {
    const { i18n } = renderCard({ notice: 'empty' })
    expect(screen.getByText(i18n.t('today.result.empty'))).toBeInTheDocument()
  })

  it('offers Settings for an incomplete configuration', async () => {
    const user = userEvent.setup()
    const onOpenSettings = vi.fn()
    const { i18n } = renderCard({ notice: 'config-incomplete' }, onOpenSettings)

    expect(screen.getByText(i18n.t('studio.config.incomplete'))).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: i18n.t('studio.errors.openSettings') }),
    )
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('shows the API key advisory without blocking the action', () => {
    const { i18n } = renderCard({ notice: 'api-key-missing' })
    expect(screen.getByText(i18n.t('studio.config.apiKeyMissing'))).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: i18n.t('today.result.analyze') }),
    ).not.toBeDisabled()
  })

  it('shows a typed failure with retry and settings actions', async () => {
    const user = userEvent.setup()
    const onOpenSettings = vi.fn()
    const error = new LLMError({
      code: 'NETWORK_ERROR',
      i18nKey: 'llm.errors.network',
      httpStatus: 500,
    })
    const { i18n, control } = renderCard(
      { state: { status: 'failed', error, action: 'retry-or-settings' } },
      onOpenSettings,
    )

    expect(screen.getByText(i18n.t('llm.errors.network'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: i18n.t('studio.errors.retry') }))
    expect(control.retry).toHaveBeenCalledTimes(1)

    await user.click(
      screen.getByRole('button', { name: i18n.t('studio.errors.openSettings') }),
    )
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('warns about a very long transcript', () => {
    const { i18n } = renderCard({ transcript: 'x'.repeat(12_001) })
    expect(screen.getByText(i18n.t('voice.debrief.longWarning'))).toBeInTheDocument()
  })
})
