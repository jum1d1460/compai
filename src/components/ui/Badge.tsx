import type { ReactNode } from 'react'
import { cn } from './cn'

type Tone = 'neutral' | 'grammar' | 'naturalness' | 'domain' | 'active' | 'resolved' | 'learning' | 'mastered' | 'error'

export interface BadgeProps {
  readonly children: ReactNode
  readonly tone?: Tone
  readonly className?: string
}

const TONES: Record<Tone, string> = {
  neutral: 'bg-paper text-ink-soft ring-line',
  grammar: 'bg-sky-50 text-sky-800 ring-sky-200',
  naturalness: 'bg-violet-50 text-violet-800 ring-violet-200',
  domain: 'bg-signal/10 text-amber-800 ring-amber-200',
  active: 'bg-ok/10 text-ok ring-ok/20',
  resolved: 'bg-paper text-ink-soft ring-line',
  learning: 'bg-accent-soft text-accent-strong ring-accent/20',
  mastered: 'bg-ok/10 text-ok ring-ok/20',
  error: 'bg-danger/5 text-danger ring-red-200',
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
