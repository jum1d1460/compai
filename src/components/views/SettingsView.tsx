import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import type { SyncBadgeModel } from '../hooks/useSyncBadge'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import type { UILocale } from '../../types/memory'
import { DriveConnectionCard } from '../layout/DriveConnectionCard'
import { TargetLanguagePicker } from '../layout/TargetLanguagePicker'
import { PedagogyBar } from '../studio/PedagogyBar'
import { Select, type SelectOption } from '../ui/Select'
import { SettingsForm } from '../settings/SettingsForm'

export interface SettingsViewProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
  readonly memoryStore?: UseBoundStore<StoreApi<MemoryStore>>
  readonly sync?: SyncBadgeModel
  readonly connecting?: boolean
  readonly onConnectDrive?: () => void
  readonly onDisconnectDrive?: () => void
  readonly targetLanguage?: string
  readonly targetOptions?: readonly SelectOption[]
  readonly onTargetLanguageChange?: (code: string) => void
  readonly uiLocale?: UILocale
  readonly onUiLocaleChange?: (locale: UILocale) => void
}

interface PedagogySettingsProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
}

function PedagogySettings({ memoryStore }: PedagogySettingsProps) {
  const memory = memoryStore((state) => state.memory)
  const updatePedagogyConfig = memoryStore((state) => state.updatePedagogyConfig)
  if (memory === null) return null
  return <PedagogyBar memory={memory} onPatch={updatePedagogyConfig} />
}

export function SettingsView({
  settingsStore,
  createClient,
  memoryStore,
  sync,
  connecting = false,
  onConnectDrive,
  onDisconnectDrive,
  targetLanguage,
  targetOptions,
  onTargetLanguageChange,
  uiLocale,
  onUiLocaleChange,
}: SettingsViewProps) {
  const { t } = useTranslation()

  const showLearning =
    memoryStore !== undefined ||
    (targetLanguage !== undefined &&
      targetOptions !== undefined &&
      onTargetLanguageChange !== undefined) ||
    (uiLocale !== undefined && onUiLocaleChange !== undefined)
  const showDrive =
    sync !== undefined && onConnectDrive !== undefined && onDisconnectDrive !== undefined

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-line sm:p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('settings.title')}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t('settings.subtitle')}</p>

      <div className="mt-6 flex flex-col gap-8">
        {showLearning ? (
          <section className="flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-semibold text-ink">{t('settings.learning.title')}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t('settings.learning.subtitle')}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {targetLanguage !== undefined &&
              targetOptions !== undefined &&
              onTargetLanguageChange !== undefined ? (
                <TargetLanguagePicker
                  value={targetLanguage}
                  options={targetOptions}
                  onChange={onTargetLanguageChange}
                />
              ) : null}
              {uiLocale !== undefined && onUiLocaleChange !== undefined ? (
                <Select
                  label={t('nav.drawer.language')}
                  value={uiLocale}
                  options={[
                    { value: 'es', label: t('locale.es') },
                    { value: 'en', label: t('locale.en') },
                  ]}
                  onChange={(event) => onUiLocaleChange(event.target.value as UILocale)}
                />
              ) : null}
            </div>
            {memoryStore === undefined ? null : (
              <PedagogySettings memoryStore={memoryStore} />
            )}
          </section>
        ) : null}

        {showDrive ? (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">{t('settings.drive.title')}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t('settings.drive.description')}</p>
            </div>
            <DriveConnectionCard
              sync={sync}
              connecting={connecting}
              onConnect={onConnectDrive}
              onDisconnect={onDisconnectDrive}
            />
          </section>
        ) : null}

        <SettingsForm settingsStore={settingsStore} createClient={createClient} />
      </div>
    </section>
  )
}
