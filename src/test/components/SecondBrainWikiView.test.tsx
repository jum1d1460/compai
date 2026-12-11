import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it } from 'vitest'
import { SecondBrainWikiView } from '../../components/views/SecondBrainWikiView'
import { createI18n } from '../../config/i18n'
import { serializeMemoryForDrive } from '../../services/googleDrive'
import { createMemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { DownloadPort } from '../../types/ui'
import { makeMemory } from '../fixtures/memoryFixture'
import { createFakeDrivePort } from '../fixtures/storeHarness'

const STORE_NOW = () => '2026-12-11'
const WIKI_NOW = () => new Date('2026-12-11T12:00:00.000Z')

describe('SecondBrainWikiView', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('sorts the full ledger, deletes with confirmation, and exports six fields', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0, now: STORE_NOW })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    await memoryStore.getState().replaceMemory(makeMemory())
    const downloads: Array<{ fileName: string; content: string }> = []
    const downloadBackup: DownloadPort = async (fileName, content) => {
      downloads.push({ fileName, content })
    }

    render(
      <I18nextProvider i18n={i18n}>
        <SecondBrainWikiView
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          downloadBackup={downloadBackup}
          now={WIKI_NOW}
        />
      </I18nextProvider>,
    )

    expect(screen.getByText(i18n.t('wiki.telemetry.title'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('wiki.export.title'))).toBeInTheDocument()

    const rows = screen.getAllByRole('row')
    expect(within(rows[1] as HTMLElement).getByText('das Tor')).toBeInTheDocument()
    expect(within(rows[2] as HTMLElement).getByText('der Hund')).toBeInTheDocument()

    const firstDelete = screen.getAllByRole('button', { name: i18n.t('wiki.ledger.delete') })[0]
    await user.click(firstDelete as HTMLElement)
    await user.click(screen.getByRole('button', { name: i18n.t('common.confirm') }))
    await waitFor(() => {
      expect(memoryStore.getState().memory?.error_ledger).toHaveLength(1)
    })

    await user.click(screen.getByRole('button', { name: i18n.t('wiki.backup.export') }))
    await waitFor(() => expect(downloads).toHaveLength(1))
    expect(downloads[0]?.fileName).toBe('compai_memory_de-DE.json')
    const parsed = JSON.parse(downloads[0]?.content ?? '{}') as Record<string, unknown>
    expect(Object.keys(parsed).sort()).toEqual(
      [
        'schema_version',
        'language_config',
        'pedagogy_config',
        'learner_profile',
        'error_ledger',
        'collocations',
        'sessions',
      ].sort(),
    )
  })

  it('rejects an invalid backup without mutating memory', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0, now: STORE_NOW })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    await memoryStore.getState().replaceMemory(makeMemory())
    const before = structuredClone(memoryStore.getState().memory)

    render(
      <I18nextProvider i18n={i18n}>
        <SecondBrainWikiView
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          downloadBackup={async () => undefined}
          now={WIKI_NOW}
        />
      </I18nextProvider>,
    )

    const input = screen.getByLabelText(i18n.t('wiki.backup.import'))
    await user.upload(input, new File(['{}'], 'backup.json', { type: 'application/json' }))
    expect(await screen.findByText(i18n.t('wiki.backup.importError'))).toBeInTheDocument()
    expect(memoryStore.getState().memory).toEqual(before)
  })

  it('confirms and applies a valid backup', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const memoryStore = createMemoryStore({ drive: createFakeDrivePort(), debounceMs: 0, now: STORE_NOW })
    await memoryStore.getState().loadLanguageMemory('de-DE')
    await memoryStore.getState().replaceMemory(makeMemory())
    const backup = serializeMemoryForDrive(
      makeMemory({
        error_ledger: [
          {
            id: 'err-imported',
            category: 'grammar',
            pattern: 'imported pattern',
            correction: 'imported correction',
            occurrences: 9,
            status: 'active',
            last_seen: '2026-12-10',
          },
        ],
      }),
    )

    render(
      <I18nextProvider i18n={i18n}>
        <SecondBrainWikiView
          memoryStore={memoryStore}
          settingsStore={useSettingsStore}
          downloadBackup={async () => undefined}
          now={WIKI_NOW}
        />
      </I18nextProvider>,
    )

    const input = screen.getByLabelText(i18n.t('wiki.backup.import'))
    await user.upload(input, new File([backup], 'backup.json', { type: 'application/json' }))
    expect(await screen.findByText(i18n.t('wiki.backup.importConfirm'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: i18n.t('common.confirm') }))
    await waitFor(() => {
      expect(
        memoryStore.getState().memory?.error_ledger.some((entry) => entry.id === 'err-imported'),
      ).toBe(true)
    })
    expect(await screen.findByText(i18n.t('wiki.backup.importSuccess'))).toBeInTheDocument()
  })
})
