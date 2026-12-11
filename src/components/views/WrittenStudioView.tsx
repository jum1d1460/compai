import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import { EmptyState } from '../ui/EmptyState'
import { Composer } from '../studio/Composer'
import { ConversationThread } from '../studio/ConversationThread'
import { PedagogyBar } from '../studio/PedagogyBar'
import { StudioBanner } from '../studio/StudioBanner'
import { useStudioTurn } from '../hooks/useStudioTurn'

export interface WrittenStudioViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly onOpenSettings?: () => void
}

export function WrittenStudioView({
  memoryStore,
  settingsStore,
  createClient,
  onOpenSettings = () => undefined,
}: WrittenStudioViewProps) {
  const { t } = useTranslation()
  const memory = memoryStore((state) => state.memory)
  const language = memoryStore((state) => state.activeTargetLang)
  const updatePedagogyConfig = memoryStore((state) => state.updatePedagogyConfig)
  const applyTurnUpdates = memoryStore((state) => state.applyTurnUpdates)

  const thread = useStudioTurn({
    memory,
    language,
    settingsStore,
    createClient,
    applyTurnUpdates,
  })

  const error = thread.request.status === 'failed' ? thread.request.error : null
  const action = thread.request.status === 'failed' ? thread.request.action : null

  if (memory === null) {
    return (
      <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <h1 className="text-2xl font-semibold text-slate-900">{t('studio.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('studio.subtitle')}</p>
        <EmptyState className="mt-6" title={t('studio.status.noMemory')} />
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-slate-100 p-3 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t('studio.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('studio.subtitle')}</p>
      </div>
      <PedagogyBar
        key={memory.pedagogy_config.domain_context}
        memory={memory}
        onPatch={(patch) => updatePedagogyConfig(patch)}
        disabled={thread.request.status === 'sending'}
      />
      <StudioBanner
        notice={thread.notice}
        error={error}
        action={action}
        onRetry={() => {
          void thread.retry()
        }}
        onSettings={onOpenSettings}
      />
      <ConversationThread
        turns={thread.turns}
        sending={thread.request.status === 'sending'}
      />
      <Composer
        value={thread.composer}
        onChange={thread.setComposer}
        onSend={() => {
          void thread.send()
        }}
        sending={thread.request.status === 'sending'}
        disabled={false}
      />
    </section>
  )
}
