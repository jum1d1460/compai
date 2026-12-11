import { Button } from './Button'
import { cn } from './cn'

export interface ErrorBannerProps {
  readonly message: string
  readonly actionLabel?: string
  readonly onAction?: () => void
  readonly secondaryLabel?: string
  readonly onSecondary?: () => void
  readonly className?: string
}

export function ErrorBanner({
  message,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  className,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <p>{message}</p>
      <div className="flex flex-wrap gap-2">
        {actionLabel === undefined || onAction === undefined ? null : (
          <Button variant="secondary" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryLabel === undefined || onSecondary === undefined ? null : (
          <Button variant="ghost" onClick={onSecondary}>
            {secondaryLabel}
          </Button>
        )}
      </div>
    </div>
  )
}
