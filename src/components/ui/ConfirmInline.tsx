import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Button } from './Button'
import { cn } from './cn'

export interface ConfirmInlineProps {
  readonly question: string
  readonly confirmLabel: string
  readonly cancelLabel: string
  readonly onConfirm: () => void
  readonly onCancel: () => void
  readonly busy?: boolean
  readonly className?: string
}

export function ConfirmInline({
  question,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  className,
}: ConfirmInlineProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const first = containerRef.current?.querySelector<HTMLElement>('button')
    first?.focus()
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = containerRef.current?.querySelectorAll<HTMLElement>('button')
    if (focusable === undefined || focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={question}
      onKeyDown={onKeyDown}
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-800 shadow-sm',
        className,
      )}
    >
      <p>{question}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={onConfirm} loading={busy}>
          {confirmLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  )
}
