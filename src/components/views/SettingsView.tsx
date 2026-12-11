import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import type { SettingsStore } from '../../store/useSettingsStore'
import { SettingsForm } from '../settings/SettingsForm'

export interface SettingsViewProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
}

export function SettingsView({ settingsStore }: SettingsViewProps) {
  const { t } = useTranslation()
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
      <h1 className="text-2xl font-semibold text-slate-900">{t('settings.title')}</h1>
      <p className="mt-1 text-sm text-slate-600">{t('settings.subtitle')}</p>
      <div className="mt-6">
        <SettingsForm settingsStore={settingsStore} />
      </div>
    </section>
  )
}
