import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Languages, Menu, X } from 'lucide-react'
import { resolvePreset } from '../../config/languagePresets'
import { Badge } from '../ui/Badge'
import { cn } from '../ui/cn'
import { CompAILogo } from './CompAILogo'
import { SyncBadge } from './SyncBadge'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'

export interface TopBarProps {
  readonly targetLanguage: string
  readonly sync: SyncBadgeModel
  readonly onOpenMenu: () => void
  readonly menuOpen: boolean
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  readonly className?: string
}

export function TopBar({
  targetLanguage,
  sync,
  onOpenMenu,
  menuOpen,
  triggerRef,
  className,
}: TopBarProps) {
  const { t } = useTranslation()
  const languageLabel = resolvePreset(targetLanguage).label

  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm',
        className,
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-3 sm:px-6">
        <span className="flex min-w-0 items-center gap-2">
          <CompAILogo className="h-9 w-9 shrink-0" />
          <span className="max-[480px]:hidden truncate font-serif text-xl font-semibold tracking-tight text-ink">
            {t('app.title')}
          </span>
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          <span
            role="group"
            aria-label={t('topbar.targetLanguage.current', { language: languageLabel })}
            className="flex min-w-0 items-center"
          >
            <Badge tone="neutral" className="min-h-8 min-w-0 px-2.5">
              <Languages aria-hidden="true" className="mr-1 h-3.5 w-3.5 shrink-0 text-accent" />
              <span
                aria-hidden="true"
                className="max-w-36 truncate max-[480px]:hidden"
              >
                {languageLabel}
              </span>
              <span
                aria-hidden="true"
                className="hidden font-semibold tabular-nums max-[480px]:inline"
              >
                {targetLanguage}
              </span>
            </Badge>
          </span>

          <SyncBadge model={sync} compact showNotice={false} className="min-w-0" />

          <button
            ref={triggerRef}
            type="button"
            aria-label={menuOpen ? t('nav.menu.close') : t('nav.menu.open')}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={onOpenMenu}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:bg-accent-soft active:scale-[0.98]"
          >
            {menuOpen ? (
              <X aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
