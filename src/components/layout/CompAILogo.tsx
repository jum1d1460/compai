import { cn } from '../ui/cn'

export interface CompAILogoProps {
  readonly className?: string
}

/**
 * The CompAI mark: a speech bubble that holds a compass needle.
 * The mark is decorative; the adjacent translated name is the accessible label.
 */
export function CompAILogo({ className }: CompAILogoProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 40 40"
      className={cn('h-9 w-9', className)}
    >
      <path
        d="M8.5 4.5h23A4.5 4.5 0 0 1 36 9v15.5a4.5 4.5 0 0 1-4.5 4.5H18.8l-7.2 6.2v-6.2H8.5A4.5 4.5 0 0 1 4 24.5V9a4.5 4.5 0 0 1 4.5-4.5Z"
        className="fill-ink"
      />
      <circle cx="20" cy="19" r="7.6" className="fill-paper" />
      <path d="M20 12.2 22.4 19h-4.8L20 12.2Z" className="fill-accent" />
      <path d="M20 25.8 17.6 19h4.8L20 25.8Z" className="fill-ink-soft" />
      <circle cx="20" cy="19" r="1.15" className="fill-paper" />
    </svg>
  )
}
