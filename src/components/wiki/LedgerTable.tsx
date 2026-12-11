import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '../../services/formatters'
import type { ErrorLedgerEntry, ErrorStatus, UILocale } from '../../types/memory'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ConfirmInline } from '../ui/ConfirmInline'
import { EmptyState } from '../ui/EmptyState'

export interface LedgerTableProps {
  readonly entries: readonly ErrorLedgerEntry[]
  readonly uiLocale: UILocale
  readonly onSetStatus: (id: string, status: ErrorStatus) => void
  readonly onDelete: (id: string) => void
}

export function LedgerTable({ entries, uiLocale, onSetStatus, onDelete }: LedgerTableProps) {
  const { t } = useTranslation()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  if (entries.length === 0) {
    return <EmptyState title={t('wiki.ledger.empty')} />
  }

  return (
    <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200">
      <table className="min-w-full text-left text-sm">
        <caption className="sr-only">{t('wiki.ledger.title')}</caption>
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-3 py-2">{t('studio.corrections.original')}</th>
            <th scope="col" className="px-3 py-2">{t('studio.corrections.corrected')}</th>
            <th scope="col" className="px-3 py-2">{t('wiki.ledger.category')}</th>
            <th scope="col" className="px-3 py-2">{t('wiki.ledger.occurrences')}</th>
            <th scope="col" className="px-3 py-2">{t('wiki.ledger.statusLabel')}</th>
            <th scope="col" className="px-3 py-2">{t('wiki.ledger.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className="border-t border-slate-100 align-top">
              <td className="px-3 py-2 font-medium text-slate-900">{entry.pattern}</td>
              <td className="px-3 py-2 text-emerald-800">{entry.correction}</td>
              <td className="px-3 py-2">
                <Badge tone="grammar">{t(`category.${entry.category}`)}</Badge>
              </td>
              <td className="px-3 py-2">
                <div>
                  {t('wiki.ledger.occurrences', {
                    count: entry.occurrences,
                    formattedCount: formatNumber(entry.occurrences, uiLocale) ?? String(entry.occurrences),
                  })}
                </div>
                <div className="text-xs text-slate-500">
                  {t('wiki.ledger.lastSeen', {
                    date: formatDate(entry.last_seen, uiLocale) ?? t('common.unknownDate'),
                  })}
                </div>
              </td>
              <td className="px-3 py-2">
                <Badge tone={entry.status}>{t(`wiki.ledger.status.${entry.status}`)}</Badge>
              </td>
              <td className="px-3 py-2">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={() =>
                      onSetStatus(entry.id, entry.status === 'active' ? 'resolved' : 'active')
                    }
                  >
                    {entry.status === 'active'
                      ? t('wiki.ledger.markResolved')
                      : t('wiki.ledger.markActive')}
                  </Button>
                  <Button variant="danger" onClick={() => setConfirmId(entry.id)}>
                    {t('wiki.ledger.delete')}
                  </Button>
                </div>
                {confirmId === entry.id ? (
                  <ConfirmInline
                    className="mt-2"
                    question={t('wiki.ledger.deleteConfirm')}
                    confirmLabel={t('common.confirm')}
                    cancelLabel={t('common.cancel')}
                    onConfirm={() => {
                      onDelete(entry.id)
                      setConfirmId(null)
                    }}
                    onCancel={() => setConfirmId(null)}
                  />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
