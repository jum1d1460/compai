import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { AppFooter } from '../../components/layout/AppFooter'
import { createI18n } from '../../config/i18n'

function renderFooter() {
  const i18n = createI18n({ lng: 'en' })
  render(
    <I18nextProvider i18n={i18n}>
      <AppFooter />
    </I18nextProvider>,
  )
  return i18n
}

describe('AppFooter', () => {
  it('renders the four documentation destinations in a labelled footer', () => {
    const i18n = renderFooter()
    const footer = screen.getByRole('contentinfo')
    expect(footer).toBeInTheDocument()

    const expected = [
      ['footer.links.quickStart', 'https://github.com/jum1d1460/compai/blob/main/README.md'],
      [
        'footer.links.driveSetup',
        'https://github.com/jum1d1460/compai/blob/main/docs/google-drive-setup.md',
      ],
      ['footer.links.llmSetup', 'https://github.com/jum1d1460/compai/blob/main/docs/llm-setup.md'],
      ['footer.links.repository', 'https://github.com/jum1d1460/compai'],
    ] as const

    for (const [key, href] of expected) {
      const label = i18n.t(key)
      const link = screen.getByRole('link', {
        name: i18n.t('footer.opensInNewTab', { label }),
      })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link.getAttribute('rel')).toContain('noopener')
      expect(link.getAttribute('rel')).toContain('noreferrer')
    }
  })

  it('does not render an in-app documentation viewer', () => {
    renderFooter()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
