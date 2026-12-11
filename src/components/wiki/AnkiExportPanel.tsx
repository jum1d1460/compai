import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  buildAnkiExport,
  type AnkiExportFormat,
  type AnkiExportScope,
  type AnkiLabels,
} from '../../services/ankiExporter'
import { formatNumber } from '../../services/formatters'
import type { CompAIMemory, UILocale } from '../../types/memory'
import type { DownloadPort } from '../../types/ui'
import { Button } from '../ui/Button'
import { Select } from '../ui/Select'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'

export interface AnkiExportPanelProps {
  readonly memory: CompAIMemory | null
  readonly download: DownloadPort
  readonly uiLocale: UILocale
  readonly labels: AnkiLabels
}

type ExportStatus = 'idle' | 'downloading' | 'success' | 'error'

export function AnkiExportPanel({
  memory,
  download,
  uiLocale,
  labels,
}: AnkiExportPanelProps) {
  const { t } = useTranslation()
  const [scope, setScope] = useState<AnkiExportScope>('active_errors')
  const [format, setFormat] = useState<AnkiExportFormat>('csv')
  const [status, setStatus] = useState<ExportStatus>('idle')
  const [lastCount, setLastCount] = useState(0)

  const cardCount =
    memory === null ? 0 : buildAnkiExport(memory, { scope, format, labels }).cardCount
  const canDownload = memory !== null && cardCount > 0 && status !== 'downloading'

  const handleDownload = async (): Promise<void> => {
    if (memory === null || cardCount === 0 || status === 'downloading') return
    setStatus('downloading')
    try {
      const result = buildAnkiExport(memory, { scope, format, labels })
      await download(result.fileName, result.content, result.mimeType)
      setLastCount(result.cardCount)
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }

  return (
    <section className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-semibold text-slate-900">{t('wiki.export.title')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('wiki.export.description')}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select
          label={t('wiki.export.scope')}
          value={scope}
          onChange={(event) => setScope(event.target.value as AnkiExportScope)}
          options={[
            { value: 'active_errors', label: t('wiki.export.scopeActiveErrors') },
            { value: 'collocations', label: t('wiki.export.scopeCollocations') },
            { value: 'both', label: t('wiki.export.scopeBoth') },
          ]}
        />
        <Select
          label={t('wiki.export.format')}
          value={format}
          onChange={(event) => setFormat(event.target.value as AnkiExportFormat)}
          options={[
            { value: 'csv', label: t('wiki.export.formatCsv') },
            { value: 'tsv', label: t('wiki.export.formatTsv') },
          ]}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => void handleDownload()} disabled={!canDownload} loading={status === 'downloading'}>
          {status === 'downloading' ? t('wiki.export.downloading') : t('wiki.export.download')}
        </Button>
        <span className="text-sm text-slate-500">
          {t('wiki.export.cardCount', {
            count: cardCount,
            formattedCount: formatNumber(cardCount, uiLocale) ?? String(cardCount),
          })}
        </span>
      </div>
      {!canDownload && status !== 'downloading' ? (
        <p className="mt-2 text-sm text-slate-500">{t('wiki.export.empty')}</p>
      ) : null}
      {status === 'success' ? (
        <StatusAnnouncer
          tone="success"
          message={t('wiki.export.success', {
            count: lastCount,
            formattedCount: formatNumber(lastCount, uiLocale) ?? String(lastCount),
          })}
        />
      ) : null}
      {status === 'error' ? (
        <StatusAnnouncer tone="error" message={t('wiki.export.error')} />
      ) : null}
    </section>
  )
}
