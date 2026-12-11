import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Settings2 } from 'lucide-react'
import { isValidLanguageCode } from '../../config/languagePresets'
import { formatDateTime } from '../../services/formatters'
import type { UILocale } from '../../types/memory'
import { Button } from '../ui/Button'
import { Select, type SelectOption } from '../ui/Select'
import { cn } from '../ui/cn'
import { SyncBadge } from './SyncBadge'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'

export interface TopBarProps {
  readonly targetLanguage: string
  readonly targetOptions: readonly SelectOption[]
  readonly onTargetLanguageChange: (code: string) => void
  readonly uiLocale: UILocale
  readonly onUiLocaleChange: (locale: UILocale) => void
  readonly timeZone?: string
  readonly sync: SyncBadgeModel
  readonly onConnectDrive: () => void
  readonly connecting: boolean
  readonly onOpenSettings: () => void
  readonly className?: string
}

const CUSTOM = '__custom__'

export function TopBar({
  targetLanguage,
  targetOptions,
  onTargetLanguageChange,
  uiLocale,
  onUiLocaleChange,
  timeZone,
  sync,
  onConnectDrive,
  connecting,
  onOpenSettings,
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

  return (
    <header className={cn('border-b border-slate-200 bg-white', className)}>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-3 py-3 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label={t('topbar.targetLanguage.label')}
            value={customOpen ? CUSTOM : targetLanguage}
            options={options}
            onChange={(event) => {
              if (event.target.value === CUSTOM) {
                setCustomOpen(true)
                return
              }
              setCustomOpen(false)
              setCustomError(null)
              onTargetLanguageChange(event.target.value)
            }}
            className="min-w-40"
          />
          <Select
            label={t('topbar.uiLocale.label')}
            value={uiLocale}
            options={[
              { value: 'es', label: t('locale.es') },
              { value: 'en', label: t('locale.en') },
            ]}
            onChange={(event) => onUiLocaleChange(event.target.value as UILocale)}
            className="min-w-32"
          />
          {customOpen ? (
            <div className="flex items-end gap-2">
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                {t('topbar.targetLanguage.custom')}
                <input
                  value={customCode}
                  onChange={(event) => setCustomCode(event.target.value)}
                  placeholder={t('topbar.targetLanguage.customPlaceholder')}
                  aria-label={t('topbar.targetLanguage.customPlaceholder')}
                  aria-invalid={customError === null ? undefined : true}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <Button onClick={applyCustom}>{t('topbar.targetLanguage.apply')}</Button>
              {customError === null ? null : (
                <p className="text-sm text-red-700">{customError}</p>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col items-start gap-1">
            <SyncBadge model={sync} />
            {sync.lastSyncedAt === null ? null : (
              <span className="text-xs text-slate-500">
                {t('topbar.drive.lastSynced', {
                  date:
                    formatDateTime(
                      sync.lastSyncedAt,
                      uiLocale,
                      timeZone === undefined ? undefined : { timeZone },
                    ) ?? t('common.unknownDate'),
                })}
              </span>
            )}
          </div>
          {sync.canConnect ? (
            <Button onClick={onConnectDrive} loading={connecting} variant="secondary">
              {connecting ? t('topbar.drive.connecting') : t('topbar.drive.connect')}
            </Button>
          ) : null}
          <Button
            variant="ghost"
            onClick={onOpenSettings}
            aria-label={t('topbar.drive.openSettings')}
          >
            <Settings2 aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">{t('topbar.drive.openSettings')}</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
