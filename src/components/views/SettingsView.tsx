import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import { SettingsForm } from '../settings/SettingsForm'

export interface SettingsViewProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
}

export function SettingsView({ settingsStore, createClient }: SettingsViewProps) {
  const { t } = useTranslation()
  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-line sm:p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('settings.title')}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t('settings.subtitle')}</p>
      <div className="mt-6">
        <SettingsForm settingsStore={settingsStore} createClient={createClient} />
      </div>
    </section>
  )
}
