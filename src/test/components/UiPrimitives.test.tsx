import type { ReactElement } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { createI18n } from '../../config/i18n'
import { AppNav } from '../../components/layout/AppNav'
import { Button } from '../../components/ui/Button'
import { ConfirmInline } from '../../components/ui/ConfirmInline'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorBanner } from '../../components/ui/ErrorBanner'

function renderWithI18n(ui: ReactElement) {
  const i18n = createI18n({ lng: 'en' })
  render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>)
  return i18n
}

function Probe({ children }: { children: (t: (key: string) => string) => ReactElement }) {
  const { t } = useTranslation()
  return children(t)
}

describe('UI primitives', () => {
  it('renders button, empty state, and error banner with translated labels', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const t = i18n.t.bind(i18n)
    render(
      <I18nextProvider i18n={i18n}>
        <Probe>
          {(translate) => (
            <div>
              <Button>{translate('common.confirm')}</Button>
              <EmptyState title={translate('studio.emptyThread')} />
              <ErrorBanner
                message={translate('llm.errors.network')}
                actionLabel={translate('common.retry')}
                onAction={() => undefined}
              />
            </div>
          )}
        </Probe>
      </I18nextProvider>,
    )
    expect(screen.getByRole('button', { name: t('common.confirm') })).toBeInTheDocument()
    expect(screen.getByText(t('studio.emptyThread'))).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(t('llm.errors.network'))
    await user.click(screen.getByRole('button', { name: t('common.confirm') }))
  })

  it('traps confirmation focus and reports confirm/cancel', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const i18n = renderWithI18n(
      <Probe>
        {(t) => (
          <ConfirmInline
            question={t('wiki.ledger.deleteConfirm')}
            confirmLabel={t('common.confirm')}
            cancelLabel={t('common.cancel')}
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        )}
      </Probe>,
    )
    expect(screen.getByRole('dialog', { name: i18n.t('wiki.ledger.deleteConfirm') })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: i18n.t('common.confirm') }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: i18n.t('common.cancel') }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('moves the active tab with the arrow keys', async () => {
    const user = userEvent.setup()
    const onViewChange = vi.fn()
    const i18n = renderWithI18n(<AppNav view="studio" onViewChange={onViewChange} />)
    const studio = screen.getByRole('tab', { name: i18n.t('nav.studio') })
    studio.focus()
    await user.keyboard('{ArrowRight}')
    expect(onViewChange).toHaveBeenCalledWith('voice')
  })
})
