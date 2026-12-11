import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { LedgerTable } from '../../components/wiki/LedgerTable'
import { createI18n } from '../../config/i18n'
import type { ErrorLedgerEntry } from '../../types/memory'

const entry: ErrorLedgerEntry = {
  id: 'err-1',
  category: 'grammar',
  pattern: 'der Hund',
  correction: 'den Hund',
  occurrences: 1234,
  status: 'active',
  last_seen: '2026-12-01',
}

describe('LedgerTable localization', () => {
  it('formats last_seen and occurrences without raw ISO or ungrouped numbers', () => {
    const i18n = createI18n({ lng: 'en' })
    render(
      <I18nextProvider i18n={i18n}>
        <LedgerTable
          entries={[entry]}
          uiLocale="en"
          onSetStatus={() => undefined}
          onDelete={() => undefined}
        />
      </I18nextProvider>,
    )
    expect(screen.queryByText('2026-12-01')).not.toBeInTheDocument()
    expect(
      screen.getByText(i18n.t('wiki.ledger.lastSeen', { date: 'Dec 1, 2026' })),
    ).toBeInTheDocument()
    expect(screen.getByText('1,234 times')).toBeInTheDocument()
  })
})
