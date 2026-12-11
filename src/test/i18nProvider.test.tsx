import { render, screen } from '@testing-library/react'
import { useTranslation } from 'react-i18next'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { createI18n } from '../config/i18n'

function Probe() {
  const { t } = useTranslation()
  return <p>{t('nav.studio')}</p>
}

describe('i18n provider', () => {
  it('provides a fresh instance to react-i18next hooks', async () => {
    const i18n = createI18n({ lng: 'es' })
    const spanish = i18n.t('nav.studio')
    render(
      <I18nextProvider i18n={i18n}>
        <Probe />
      </I18nextProvider>,
    )
    expect(screen.getByText(spanish)).toBeInTheDocument()
    await i18n.changeLanguage('en')
    const english = i18n.t('nav.studio')
    expect(english).not.toBe(spanish)
    expect(screen.getByText(english)).toBeInTheDocument()
  })
})
