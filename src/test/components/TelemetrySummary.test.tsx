import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { TelemetrySummary } from '../../components/wiki/TelemetrySummary'
import { createI18n } from '../../config/i18n'
import { makeMemory } from '../fixtures/memoryFixture'

function renderSummary(locale: 'es' | 'en') {
  const i18n = createI18n({ lng: locale })
  const memory = makeMemory({
    error_ledger: [
      {
        id: 'a',
        category: 'grammar',
        pattern: 'Der Hund',
        correction: 'Den Hund',
        occurrences: 7,
        status: 'active',
        last_seen: '2026-11-20',
      },
      {
        id: 'b',
        category: 'pragmatics',
        pattern: 'Bitte',
        correction: 'Bitte sehr',
        occurrences: 7,
        status: 'active',
        last_seen: '2026-12-06',
      },
      {
        id: 'c',
        category: 'lexis',
        pattern: 'make a photo',
        correction: 'take a photo',
        occurrences: 3,
        status: 'active',
        last_seen: '2026-12-01',
      },
      {
        id: 'd',
        category: 'register',
        pattern: 'Hey',
        correction: 'Hello',
        occurrences: 4,
        status: 'resolved',
        last_seen: '2026-11-01',
      },
    ],
  })
  const result = render(
    <I18nextProvider i18n={i18n}>
      <TelemetrySummary memory={memory} uiLocale={locale} />
    </I18nextProvider>,
  )
  return { ...result, i18n, memory }
}

describe('TelemetrySummary', () => {
  it('renders counts, tiers, top patterns, and collocations', () => {
    const { i18n } = renderSummary('en')
    expect(screen.getByText(i18n.t('wiki.telemetry.recordedCorrections'))).toBeInTheDocument()
    expect(screen.getByText('21')).toBeInTheDocument()
    expect(screen.getByText(i18n.t('wiki.telemetry.activeErrors'))).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText(i18n.t('wiki.telemetry.masteredErrors'))).toBeInTheDocument()
    expect(screen.getByText('Bitte')).toBeInTheDocument()
    expect(screen.getByText('Der Hund')).toBeInTheDocument()
    expect(screen.getByText('make a photo')).toBeInTheDocument()
    expect(screen.getByText(i18n.t('studio.tier.grammar'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('studio.tier.naturalness'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('studio.tier.domain_precision'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('wiki.telemetry.collocations'))).toBeInTheDocument()
  })

  it('renders the empty message and zeros for an empty memory', () => {
    const i18n = createI18n({ lng: 'en' })
    render(
      <I18nextProvider i18n={i18n}>
        <TelemetrySummary
          memory={makeMemory({ error_ledger: [], collocations: [] })}
          uiLocale="en"
        />
      </I18nextProvider>,
    )
    expect(screen.getByText(i18n.t('wiki.telemetry.empty'))).toBeInTheDocument()
    expect(screen.getAllByText('0').length).toBeGreaterThan(0)
  })

  it('does not render for null memory', () => {
    const i18n = createI18n({ lng: 'en' })
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <TelemetrySummary memory={null} uiLocale="en" />
      </I18nextProvider>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders in Spanish without raw keys', () => {
    renderSummary('es')
    expect(screen.queryByText(/wiki\.telemetry\./)).not.toBeInTheDocument()
  })
})
