import type { ReactNode } from 'react'
import { cn } from './cn'

type Tone = 'neutral' | 'grammar' | 'naturalness' | 'domain' | 'active' | 'resolved' | 'learning' | 'mastered' | 'error'

export interface BadgeProps {
  readonly children: ReactNode
  readonly tone?: Tone
  readonly className?: string
}

const TONES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  grammar: 'bg-sky-50 text-sky-800 ring-sky-200',
  naturalness: 'bg-violet-50 text-violet-800 ring-violet-200',
  domain: 'bg-amber-50 text-amber-800 ring-amber-200',
  active: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  resolved: 'bg-slate-100 text-slate-600 ring-slate-200',
  learning: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  mastered: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  error: 'bg-red-50 text-red-800 ring-red-200',
}

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
