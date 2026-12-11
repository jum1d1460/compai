import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import { compareLedgerEntries } from '../../services/promptBuilder'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { DownloadPort } from '../../types/ui'
import { EmptyState } from '../ui/EmptyState'
import { useBackup } from '../hooks/useBackup'
import { BackupPanel } from '../wiki/BackupPanel'
import { CollocationList } from '../wiki/CollocationList'
import { LedgerTable } from '../wiki/LedgerTable'

export interface SecondBrainWikiViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly downloadBackup: DownloadPort
  readonly now: () => Date
}

export function SecondBrainWikiView({
  memoryStore,
  settingsStore,
  downloadBackup,
  now,
}: SecondBrainWikiViewProps) {
  const { t } = useTranslation()
  const memory = memoryStore((state) => state.memory)
  const activeTargetLang = memoryStore((state) => state.activeTargetLang)
  const setErrorStatus = memoryStore((state) => state.setErrorStatus)
  const removeError = memoryStore((state) => state.removeError)
  const backup = useBackup({ memoryStore, settingsStore, downloadBackup, now })

  const ledger = memory === null ? [] : [...memory.error_ledger].sort(compareLedgerEntries)
  const collocations = memory?.collocations ?? []

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t('wiki.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('wiki.subtitle')}</p>
      </div>

      {memory === null ? (
        <EmptyState title={t('wiki.status.noMemory')} />
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{t('wiki.ledger.title')}</h2>
            <LedgerTable entries={ledger} onSetStatus={setErrorStatus} onDelete={removeError} />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{t('wiki.collocations.title')}</h2>
            <CollocationList entries={collocations} />
          </section>
        </>
      )}

      <BackupPanel
        controller={backup}
        memoryLoaded={memory !== null}
        canImport={activeTargetLang !== null}
      />
    </section>
  )
}
