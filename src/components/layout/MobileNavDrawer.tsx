import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Brain, Mic, PenLine, Settings2, X } from 'lucide-react'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'
import type { SelectOption } from '../ui/Select'
import type { UILocale } from '../../types/memory'
import type { ViewId } from '../../types/ui'
import { cn } from '../ui/cn'
import { DriveConnectionCard } from './DriveConnectionCard'
import { TargetLanguagePicker } from './TargetLanguagePicker'

export interface MobileNavDrawerProps {
  readonly open: boolean
  readonly view: ViewId
  readonly onViewChange: (view: ViewId) => void
  readonly onClose: () => void
  readonly uiLocale: UILocale
  readonly onUiLocaleChange: (locale: UILocale) => void
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  readonly targetLanguage?: string
  readonly targetOptions?: readonly SelectOption[]
  readonly onTargetLanguageChange?: (code: string) => void
  readonly sync?: SyncBadgeModel
  readonly connecting?: boolean
  readonly onConnectDrive?: () => void
  readonly onDisconnectDrive?: () => void
}

const DESTINATIONS = [
  { id: 'today', icon: PenLine },
  { id: 'voice', icon: Mic },
  { id: 'wiki', icon: Brain },
  { id: 'settings', icon: Settings2 },
] as const

const FOCUSABLE =
  'button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

export function MobileNavDrawer({
  open,
  view,
  onViewChange,
  onClose,
  uiLocale,
  onUiLocaleChange,
  triggerRef,
  targetLanguage,
  targetOptions,
  onTargetLanguageChange,
  sync,
  connecting = false,
  onConnectDrive,
  onDisconnectDrive,
}: MobileNavDrawerProps) {
  const { t } = useTranslation()
  const dialogRef = useRef<HTMLElement | null>(null)
  const destinationRefs = useRef<Array<HTMLButtonElement | null>>([])

  const close = useCallback((): void => {
    onClose()
    triggerRef.current?.focus()
  }, [onClose, triggerRef])

  useEffect(() => {
    if (!open) return
    destinationRefs.current[0]?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== 'Tab') return

      const dialog = dialogRef.current
      if (dialog === null) return
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.tabIndex >= 0)
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (first === undefined || last === undefined) return

      const active = document.activeElement
      const trigger = triggerRef.current
      if (event.shiftKey) {
        if (active === first || active === dialog) {
          event.preventDefault()
          ;(trigger ?? last).focus()
        } else if (active === trigger) {
          event.preventDefault()
          last.focus()
        }
        return
      }

      if (active === last) {
        event.preventDefault()
        ;(trigger ?? first).focus()
      } else if (active === trigger) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [close, open, triggerRef])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-40">
      <div
        data-drawer-backdrop
        aria-hidden="true"
        onMouseDown={(event) => event.preventDefault()}
        onClick={close}
        className="absolute inset-0 bg-ink/35 motion-safe:animate-[fade-in_180ms_ease-out]"
      />
      <aside
        ref={dialogRef}
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-nav-title"
        className="absolute inset-y-0 right-0 flex w-[min(21rem,calc(100vw-1.5rem))] flex-col overflow-y-auto bg-paper shadow-2xl shadow-ink/20 motion-safe:animate-[drawer-in_240ms_cubic-bezier(0.16,1,0.3,1)]"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2
            id="mobile-nav-title"
            className="font-serif text-lg font-semibold tracking-tight text-ink"
          >
            {t('nav.drawer.title')}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={t('nav.menu.close')}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-ink-soft transition hover:bg-accent-soft hover:text-ink"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label={t('nav.label')} className="flex flex-col gap-1 px-3 py-4">
          {DESTINATIONS.map((destination, index) => {
            const Icon = destination.icon
            const active = destination.id === view
            return (
              <button
                key={destination.id}
                ref={(element) => {
                  destinationRefs.current[index] = element
                }}
                type="button"
                data-destination={destination.id}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  onViewChange(destination.id)
                  close()
                }}
                className={cn(
                  'flex min-h-12 items-center gap-3 rounded-xl border px-3 text-left text-sm font-semibold transition',
                  active
                    ? 'border-accent/30 bg-accent-soft text-accent-strong'
                    : 'border-transparent text-ink-soft hover:border-line hover:bg-surface hover:text-ink',
                )}
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t(`nav.${destination.id}`)}
              </button>
            )
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-4 border-t border-line px-4 py-4">
          {targetLanguage !== undefined &&
          targetOptions !== undefined &&
          onTargetLanguageChange !== undefined ? (
            <TargetLanguagePicker
              value={targetLanguage}
              options={targetOptions}
              onChange={onTargetLanguageChange}
            />
          ) : null}

          <div>
            <label
              htmlFor="drawer-ui-locale"
              className="text-xs font-semibold uppercase tracking-wide text-ink-soft"
            >
              {t('nav.drawer.language')}
            </label>
            <select
              id="drawer-ui-locale"
              aria-label={t('nav.drawer.language')}
              value={uiLocale}
              onChange={(event) => onUiLocaleChange(event.target.value as UILocale)}
              className="mt-2 min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="es">{t('locale.es')}</option>
              <option value="en">{t('locale.en')}</option>
            </select>
          </div>

          {sync !== undefined &&
          onConnectDrive !== undefined &&
          onDisconnectDrive !== undefined ? (
            <DriveConnectionCard
              sync={sync}
              connecting={connecting}
              title={t('nav.drawer.drive')}
              onConnect={onConnectDrive}
              onDisconnect={onDisconnectDrive}
            />
          ) : null}
        </div>
      </aside>
    </div>
  )
}
