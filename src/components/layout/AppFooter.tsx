import { useTranslation } from 'react-i18next'
import { ExternalLink } from 'lucide-react'
import { DOCUMENTATION_LINKS } from '../../config/links'
import { cn } from '../ui/cn'

export interface AppFooterProps {
  readonly className?: string
}

const LINKS = [
  { key: 'footer.links.quickStart', href: DOCUMENTATION_LINKS.quickStart },
  { key: 'footer.links.driveSetup', href: DOCUMENTATION_LINKS.driveSetup },
  { key: 'footer.links.llmSetup', href: DOCUMENTATION_LINKS.llmSetup },
  { key: 'footer.links.repository', href: DOCUMENTATION_LINKS.repository },
] as const

export function AppFooter({ className }: AppFooterProps) {
  const { t } = useTranslation()

  return (
    <footer className={cn('mt-auto border-t border-line bg-paper', className)}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-xs text-ink-soft sm:px-6">
        <span className="font-semibold uppercase tracking-wide text-ink-soft">
          {t('footer.label')}
        </span>
        <nav aria-label={t('footer.label')} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {LINKS.map(({ key, href }) => {
            const label = t(key)
            return (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('footer.opensInNewTab', { label })}
                className="inline-flex min-h-11 items-center gap-1 rounded-md px-1 underline decoration-line underline-offset-4 transition hover:text-accent hover:decoration-accent"
              >
                {label}
                <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              </a>
            )
          })}
        </nav>
      </div>
    </footer>
  )
}
