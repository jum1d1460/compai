import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { CollocationList } from '../../components/wiki/CollocationList'
import { createI18n } from '../../config/i18n'
import { makeMemory } from '../fixtures/memoryFixture'

describe('CollocationList', () => {
  it('shows expressions, meanings, and translated statuses', () => {
    const i18n = createI18n({ lng: 'en' })
    const memory = makeMemory()
    render(
      <I18nextProvider i18n={i18n}>
        <CollocationList entries={memory.collocations} />
      </I18nextProvider>,
    )
    expect(screen.getByText('ins Kino gehen')).toBeInTheDocument()
    expect(screen.getByText('ir al cine')).toBeInTheDocument()
    expect(screen.getByText(i18n.t('wiki.collocations.status.learning'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('wiki.collocations.status.mastered'))).toBeInTheDocument()
  })
})
