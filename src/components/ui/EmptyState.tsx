import type { ReactNode } from 'react'
import { cn } from './cn'

export interface EmptyStateProps {
  readonly title: string
  readonly description?: string
  readonly children?: ReactNode
  readonly className?: string
}

export function EmptyState({ title, description, children, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-dashed border-line bg-surface/70 p-6 text-center',
        className,
      )}
    >
      <p className="text-balance text-sm font-semibold text-ink">{title}</p>
      {description === undefined ? null : (
        <p className="mt-1 text-pretty text-sm text-ink-soft">{description}</p>
      )}
      {children === undefined ? null : <div className="mt-3">{children}</div>}
    </div>
  )
}
