import { useTranslation } from 'react-i18next'
import { Cloud, CloudOff, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { cn } from '../ui/cn'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'

export interface SyncBadgeProps {
  readonly model: SyncBadgeModel
  readonly className?: string
}

const ICONS = {
  idle: Cloud,
  syncing: LoaderCircle,
  saved: Cloud,
  offline: CloudOff,
  error: TriangleAlert,
} as const

const TONES = {
  idle: 'neutral',
  syncing: 'grammar',
  saved: 'active',
  offline: 'neutral',
  error: 'error',
} as const

export function SyncBadge({ model, className }: SyncBadgeProps) {
  const { t } = useTranslation()
  const Icon = ICONS[model.state]
  return (
    <div className={cn('flex flex-col items-start gap-1', className)}>
      <span role="status" aria-live="polite" aria-label={t('a11y.syncStatus')}>
        <Badge tone={TONES[model.state]}>
          <Icon
            aria-hidden="true"
            className={cn('mr-1 h-3.5 w-3.5', model.state === 'syncing' && 'animate-spin')}
          />
          {t(model.statusKey)}
        </Badge>
      </span>
      {model.errorKey === null ? null : (
        <span className="text-xs text-red-700">{t(model.errorKey)}</span>
      )}
      {model.errorKey === null && model.noticeKey !== null ? (
        <span className="text-xs text-slate-600">{t(model.noticeKey)}</span>
      ) : null}
    </div>
  )
}
