import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it } from 'vitest'
import { AnkiExportPanel } from '../../components/wiki/AnkiExportPanel'
import { createI18n } from '../../config/i18n'
import type { AnkiLabels } from '../../services/ankiExporter'
import type { DownloadPort } from '../../types/ui'
import { makeMemory } from '../fixtures/memoryFixture'

const labels: AnkiLabels = {
  tier: { grammar: 'Grammar', naturalness: 'Naturalness', domain_precision: 'Domain precision' },
  collocationStatus: { learning: 'Learning', mastered: 'Mastered' },
  formatOccurrences: (value) => String(value),
}

function renderPanel(overrides: {
  memory?: ReturnType<typeof makeMemory> | null
  download?: DownloadPort
} = {}) {
  const i18n = createI18n({ lng: 'en' })
  const calls: Array<{ fileName: string; content: string; mimeType?: string }> = []
  const download: DownloadPort = async (fileName, content, mimeType) => {
    calls.push({ fileName, content, ...(mimeType === undefined ? {} : { mimeType }) })
  }
  render(
    <I18nextProvider i18n={i18n}>
      <AnkiExportPanel
        memory={overrides.memory === undefined ? makeMemory() : overrides.memory}
        download={overrides.download ?? download}
        uiLocale="en"
        labels={labels}
      />
    </I18nextProvider>,
  )
  return { i18n, calls, download }
}

describe('AnkiExportPanel', () => {
  it('downloads active errors as CSV by default', async () => {
    const user = userEvent.setup()
    const { i18n, calls } = renderPanel()

    await user.click(screen.getByRole('button', { name: i18n.t('wiki.export.download') }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]?.fileName).toBe('compai_anki_de-DE_active-errors.csv')
    expect(calls[0]?.content).toContain('der Hund')
    expect(calls[0]?.mimeType).toBe('text/csv;charset=utf-8')
    expect(
      await screen.findByText(
        i18n.t('wiki.export.success', { count: 1, formattedCount: '1' }),
      ),
    ).toBeInTheDocument()
  })

  it('switches to collocations and TSV', async () => {
    const user = userEvent.setup()
    const { i18n, calls } = renderPanel()

    await user.selectOptions(
      screen.getByLabelText(i18n.t('wiki.export.scope')),
      'collocations',
    )
    await user.selectOptions(screen.getByLabelText(i18n.t('wiki.export.format')), 'tsv')
    await user.click(screen.getByRole('button', { name: i18n.t('wiki.export.download') }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]?.fileName).toBe('compai_anki_de-DE_collocations.tsv')
    expect(calls[0]?.mimeType).toBe('text/tab-separated-values;charset=utf-8')
  })

  it('disables download when memory is null or the scope is empty', () => {
    const { i18n } = renderPanel({ memory: null })
    expect(screen.getByRole('button', { name: i18n.t('wiki.export.download') })).toBeDisabled()
    expect(screen.getByText(i18n.t('wiki.export.empty'))).toBeInTheDocument()
  })
})
