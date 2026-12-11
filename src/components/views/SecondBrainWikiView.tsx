import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import { buildOccurrenceFormatter, resolveAnkiLabels, type AnkiLabels } from '../../services/ankiExporter'
import { compareLedgerEntries } from '../../services/promptBuilder'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { UILocale } from '../../types/memory'
import type { DownloadPort } from '../../types/ui'
import { EmptyState } from '../ui/EmptyState'
import { useBackup } from '../hooks/useBackup'
import { AnkiExportPanel } from '../wiki/AnkiExportPanel'
import { BackupPanel } from '../wiki/BackupPanel'
import { CollocationList } from '../wiki/CollocationList'
import { LedgerTable } from '../wiki/LedgerTable'
import { TelemetrySummary } from '../wiki/TelemetrySummary'

export interface SecondBrainWikiViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly downloadBackup: DownloadPort
  readonly now: () => Date
}

function makeLabels(i18n: ReturnType<typeof useTranslation>['i18n'], locale: UILocale): AnkiLabels {
  const fixed = i18n.getFixedT(locale)
  return {
    tier: {
      grammar: fixed('studio.tier.grammar'),
      naturalness: fixed('studio.tier.naturalness'),
      domain_precision: fixed('studio.tier.domain_precision'),
    },
    collocationStatus: {
      learning: fixed('wiki.collocations.status.learning'),
      mastered: fixed('wiki.collocations.status.mastered'),
    },
    formatOccurrences: buildOccurrenceFormatter(locale),
  }
}

export function SecondBrainWikiView({
  memoryStore,
  settingsStore,
  downloadBackup,
  now,
}: SecondBrainWikiViewProps) {
  const { t, i18n } = useTranslation()
  const memory = memoryStore((state) => state.memory)
  const activeTargetLang = memoryStore((state) => state.activeTargetLang)
  const uiLocale = settingsStore((state) => state.uiLocale)
  const setErrorStatus = memoryStore((state) => state.setErrorStatus)
  const removeError = memoryStore((state) => state.removeError)
  const backup = useBackup({ memoryStore, settingsStore, downloadBackup, now })

  const labels = useMemo(() => {
    const dictionaries = { es: makeLabels(i18n, 'es'), en: makeLabels(i18n, 'en') }
    return resolveAnkiLabels(
      memory?.language_config.native_language.code ?? null,
      uiLocale,
      dictionaries,
    )
  }, [i18n, memory, uiLocale])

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
          <TelemetrySummary memory={memory} uiLocale={uiLocale} />
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{t('wiki.ledger.title')}</h2>
            <LedgerTable
              entries={ledger}
              uiLocale={uiLocale}
              onSetStatus={setErrorStatus}
              onDelete={removeError}
            />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{t('wiki.collocations.title')}</h2>
            <CollocationList entries={collocations} />
          </section>
        </>
      )}

      <AnkiExportPanel
        memory={memory}
        download={downloadBackup}
        uiLocale={uiLocale}
        labels={labels}
      />

      <BackupPanel
        controller={backup}
        memoryLoaded={memory !== null}
        canImport={activeTargetLang !== null}
      />
    </section>
  )
}
