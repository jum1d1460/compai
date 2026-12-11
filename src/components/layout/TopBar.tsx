import { useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Languages, Link2, Menu, Settings2, X } from 'lucide-react'
import { isValidLanguageCode } from '../../config/languagePresets'
import { formatDateTime } from '../../services/formatters'
import type { UILocale } from '../../types/memory'
import { Button } from '../ui/Button'
import { cn } from '../ui/cn'
import type { SelectOption } from '../ui/Select'
import { CompAILogo } from './CompAILogo'
import { SyncBadge } from './SyncBadge'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'

export interface TopBarProps {
  readonly targetLanguage: string
  readonly targetOptions: readonly SelectOption[]
  readonly onTargetLanguageChange: (code: string) => void
  readonly uiLocale: UILocale
  readonly timeZone?: string
  readonly sync: SyncBadgeModel
  readonly onConnectDrive: () => void
  readonly connecting: boolean
  readonly onOpenSettings: () => void
  readonly onOpenMenu: () => void
  readonly menuOpen: boolean
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  readonly className?: string
}

const CUSTOM = '__custom__'

export function TopBar({
  targetLanguage,
  targetOptions,
  onTargetLanguageChange,
  uiLocale,
  timeZone,
  sync,
  onConnectDrive,
  connecting,
  onOpenSettings,
  onOpenMenu,
  menuOpen,
  triggerRef,
  className,
}: TopBarProps) {
  const { t } = useTranslation()
  const [customOpen, setCustomOpen] = useState(false)
  const [customCode, setCustomCode] = useState('')
  const [customError, setCustomError] = useState<string | null>(null)

  const options: SelectOption[] = [...targetOptions]
  if (!options.some((option) => option.value === targetLanguage)) {
    options.push({ value: targetLanguage, label: targetLanguage })
  }
  options.push({ value: CUSTOM, label: t('topbar.targetLanguage.custom') })

  const current = options.find((option) => option.value === targetLanguage)
  const currentLabel = current?.label ?? targetLanguage

  const applyCustom = (): void => {
    const code = customCode.trim()
    if (!isValidLanguageCode(code)) {
      setCustomError(t('topbar.targetLanguage.invalidCode'))
      return
    }
    setCustomError(null)
    setCustomOpen(false)
    setCustomCode('')
    onTargetLanguageChange(code)
  }

  const lastSync =
    sync.lastSyncedAt === null
      ? null
      : (formatDateTime(
          sync.lastSyncedAt,
          uiLocale,
          timeZone === undefined ? undefined : { timeZone },
        ) ?? t('common.unknownDate'))

  return (
    <header
      className={cn(
        'sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm',
        className,
      )}
    >
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:px-6">
        <div
          inert={menuOpen}
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-clip"
        >
          <span className="flex min-w-0 items-center gap-2">
            <CompAILogo className="h-9 w-9 shrink-0" />
            <span className="max-[480px]:hidden truncate font-serif text-xl font-semibold tracking-tight text-ink">
              {t('app.title')}
            </span>
          </span>

          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            <div className="relative flex min-h-11 min-w-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm shadow-[0_1px_0_rgba(24,34,45,0.04)]">
              <Languages aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
              <span className="hidden max-[480px]:inline font-semibold tabular-nums text-ink">
                {targetLanguage}
              </span>
              <span className="max-[480px]:hidden max-w-36 truncate text-ink-soft">
                {currentLabel}
              </span>
              <select
                aria-label={t('topbar.targetLanguage.label')}
                value={customOpen ? CUSTOM : targetLanguage}
                onChange={(event) => {
                  const value = event.target.value
                  if (value === CUSTOM) {
                    setCustomOpen(true)
                    setCustomError(null)
                    return
                  }
                  setCustomOpen(false)
                  setCustomError(null)
                  onTargetLanguageChange(value)
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 items-center gap-1.5">
              <SyncBadge model={sync} compact />
              {sync.canConnect ? (
                <Button
                  variant="secondary"
                  onClick={onConnectDrive}
                  loading={connecting}
                  aria-label={t('topbar.drive.connect')}
                  className="min-h-11 min-w-11 px-2.5"
                >
                  <Link2 aria-hidden="true" className="h-4 w-4" />
                  <span className="hidden lg:inline">{t('topbar.drive.connect')}</span>
                </Button>
              ) : null}
              {sync.state === 'error' ? (
                <Button
                  variant="ghost"
                  onClick={onOpenSettings}
                  aria-label={t('topbar.drive.openSettings')}
                  className="min-h-11 min-w-11 px-2.5"
                >
                  <Settings2 aria-hidden="true" className="h-4 w-4" />
                </Button>
              ) : null}
              {lastSync === null ? null : (
                <span className="hidden max-w-44 truncate text-xs text-ink-soft xl:inline">
                  {t('topbar.drive.lastSynced', { date: lastSync })}
                </span>
              )}
            </div>
          </div>
        </div>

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

      {customOpen ? (
        <div
          inert={menuOpen}
          className="absolute inset-x-3 top-full z-40 rounded-xl border border-line bg-surface p-3 shadow-lg shadow-ink/5 sm:left-auto sm:right-6 sm:w-80"
        >
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">
            {t('topbar.targetLanguage.custom')}
            <input
              value={customCode}
              onChange={(event) => setCustomCode(event.target.value)}
              placeholder={t('topbar.targetLanguage.customPlaceholder')}
              aria-label={t('topbar.targetLanguage.customPlaceholder')}
              aria-invalid={customError === null ? undefined : true}
              className="min-h-11 rounded-lg border border-line bg-paper px-3 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:outline-none"
            />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button onClick={applyCustom}>{t('topbar.targetLanguage.apply')}</Button>
            <Button
              variant="ghost"
              onClick={() => {
                setCustomOpen(false)
                setCustomError(null)
              }}
            >
              {t('common.cancel')}
            </Button>
          </div>
          {customError === null ? null : (
            <p role="alert" className="mt-2 text-sm text-danger">
              {customError}
            </p>
          )}
        </div>
      ) : null}
    </header>
  )
}
