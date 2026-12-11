import { useTranslation } from 'react-i18next'
import type { CollocationEntry } from '../../types/memory'
import { Badge } from '../ui/Badge'
import { EmptyState } from '../ui/EmptyState'

export interface CollocationListProps {
  readonly entries: readonly CollocationEntry[]
}

export function CollocationList({ entries }: CollocationListProps) {
  const { t } = useTranslation()
  if (entries.length === 0) {
    return <EmptyState title={t('wiki.collocations.empty')} />
  }
  return (
    <ul className="flex flex-col gap-2">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-col gap-1 rounded-lg bg-white p-3 text-sm ring-1 ring-slate-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="font-medium text-slate-900">{entry.expression}</p>
            <p className="text-slate-600">{entry.meaning}</p>
          </div>
          <Badge tone={entry.status}>{t(`wiki.collocations.status.${entry.status}`)}</Badge>
        </li>
      ))}
    </ul>
  )
}
