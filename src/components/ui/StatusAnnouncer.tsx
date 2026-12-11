import { cn } from './cn'

export interface StatusAnnouncerProps {
  readonly message?: string
  readonly tone?: 'info' | 'success' | 'error'
  readonly className?: string
}

const TONES = {
  info: 'text-slate-600',
  success: 'text-emerald-700',
  error: 'text-red-700',
} as const

export function StatusAnnouncer({ message, tone = 'info', className }: StatusAnnouncerProps) {
  if (message === undefined || message === '') return null
  return (
    <p role="status" aria-live="polite" className={cn('text-sm', TONES[tone], className)}>
      {message}
    </p>
  )
}
