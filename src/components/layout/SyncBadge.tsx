import { useTranslation } from 'react-i18next'
import { Cloud, CloudOff, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { cn } from '../ui/cn'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'

export interface SyncBadgeProps {
  readonly model: SyncBadgeModel
  readonly compact?: boolean
  readonly showNotice?: boolean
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

export function SyncBadge({ model, compact = false, showNotice = true, className }: SyncBadgeProps) {
  const { t } = useTranslation()
  const Icon = ICONS[model.state]
  const label = t(model.statusKey)

  return (
    <div className={cn('flex min-w-0 flex-col items-start gap-1', className)}>
      <span
        role="status"
        aria-live="polite"
        aria-label={t('topbar.drive.statusAria', { status: label })}
      >
        <Badge tone={TONES[model.state]} className={compact ? 'min-h-8 px-2.5' : undefined}>
          <Icon
            aria-hidden="true"
            className={cn('mr-1 h-3.5 w-3.5', model.state === 'syncing' && 'animate-spin')}
          />
          <span className={compact ? 'max-[480px]:sr-only' : undefined}>{label}</span>
        </Badge>
      </span>
      {model.errorKey === null ? null : (
        <span
          title={t(model.errorKey)}
          className={cn(
            'block max-w-64 truncate text-xs text-danger',
            compact && 'max-[480px]:sr-only',
          )}
        >
          {t(model.errorKey)}
        </span>
      )}
      {model.errorKey === null && showNotice && model.noticeKey !== null ? (
        <span
          title={t(model.noticeKey)}
          className={cn(
            'block max-w-64 truncate text-xs text-ink-soft',
            compact && 'max-[480px]:sr-only',
          )}
        >
          {t(model.noticeKey)}
        </span>
      ) : null}
    </div>
  )
}
