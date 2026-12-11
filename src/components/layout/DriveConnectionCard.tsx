import { useTranslation } from 'react-i18next'
import { Link2, Unplug } from 'lucide-react'
import { Button } from '../ui/Button'
import { cn } from '../ui/cn'
import { SyncBadge } from './SyncBadge'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'

export interface DriveConnectionCardProps {
  readonly sync: SyncBadgeModel
  readonly onConnect: () => void
  readonly onDisconnect: () => void
  readonly connecting?: boolean
  readonly title?: string
  readonly className?: string
}

export function DriveConnectionCard({
  sync,
  onConnect,
  onDisconnect,
  connecting = false,
  title,
  className,
}: DriveConnectionCardProps) {
  const { t } = useTranslation()

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {title === undefined ? null : (
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
      )}
      <SyncBadge model={sync} />
      <div className="flex flex-wrap items-center gap-2">
        {sync.canConnect ? (
          <Button variant="secondary" onClick={onConnect} loading={connecting}>
            <Link2 aria-hidden="true" className="h-4 w-4" />
            {connecting ? t('topbar.drive.connecting') : t('topbar.drive.connect')}
          </Button>
        ) : (
          <Button variant="secondary" onClick={onDisconnect}>
            <Unplug aria-hidden="true" className="h-4 w-4" />
            {t('topbar.drive.disconnect')}
          </Button>
        )}
      </div>
    </div>
  )
}
