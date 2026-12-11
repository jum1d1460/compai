import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import { buildVoiceBridgePrompt } from '../../services/promptBuilder'
import { pickDailyRecommendation } from '../../services/sessionRecommender'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { ClipboardPort } from '../../types/ui'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import { EmptyState } from '../ui/EmptyState'
import { useVoiceDebrief } from '../hooks/useVoiceDebrief'
import { PromptPreview } from '../voice/PromptPreview'
import { DebriefPanel } from '../voice/DebriefPanel'
import type { VoiceCopyState } from '../voice/types'

export interface VoiceBridgeViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly clipboard: ClipboardPort
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly onOpenSettings?: () => void
  readonly recommendationVariant?: number
}

export function VoiceBridgeView({
  memoryStore,
  settingsStore,
  clipboard,
  createClient,
  onOpenSettings = () => undefined,
  recommendationVariant = 0,
}: VoiceBridgeViewProps) {
  const { t } = useTranslation()
  const memory = memoryStore((state) => state.memory)
  const language = memoryStore((state) => state.activeTargetLang)
  const applyTurnUpdates = memoryStore((state) => state.applyTurnUpdates)
  const [copyState, setCopyState] = useState<VoiceCopyState>('idle')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const debrief = useVoiceDebrief({
    memory,
    language,
    settingsStore,
    createClient,
    applyTurnUpdates,
  })

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current)
    },
    [],
  )

  const prompt =
    memory === null
      ? ''
      : buildVoiceBridgePrompt(memory, pickDailyRecommendation(memory, recommendationVariant))

  const copy = async (): Promise<void> => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    try {
      await clipboard.writeText(prompt)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
    timerRef.current = setTimeout(() => {
      setCopyState('idle')
      timerRef.current = null
    }, 2000)
  }

  if (memory === null) {
    return (
      <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-line sm:p-6">
        <h1 className="text-2xl font-semibold text-ink">{t('voice.title')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('voice.subtitle')}</p>
        <EmptyState className="mt-6" title={t('voice.status.noMemory')} />
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-ink">{t('voice.title')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('voice.subtitle')}</p>
      </div>
      <PromptPreview
        prompt={prompt}
        copyState={copyState}
        onCopy={() => {
          void copy()
        }}
        disabled={memory === null}
      />
      <DebriefPanel controller={debrief} onOpenSettings={onOpenSettings} />
    </section>
  )
}
