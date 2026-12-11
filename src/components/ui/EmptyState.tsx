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
        'rounded-xl border border-dashed border-slate-300 bg-white/60 p-6 text-center',
        className,
      )}
    >
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description === undefined ? null : (
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      )}
      {children === undefined ? null : <div className="mt-3">{children}</div>}
    </div>
  )
}
