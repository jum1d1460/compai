import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ClipboardCopy } from 'lucide-react'
import { browserClipboard } from '../../services/clipboard'
import { buildVoiceBridgePrompt } from '../../services/promptBuilder'
import type { SessionRecommendation } from '../../services/sessionRecommender'
import type { CompAIMemory } from '../../types/memory'
import type { ClipboardPort } from '../../types/ui'
import { Button } from '../ui/Button'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { DailyRecommendation } from './DailyRecommendation'

export interface VoiceSessionCardProps {
  readonly memory: CompAIMemory
  readonly recommendation: SessionRecommendation
  readonly recommendationIndex: number
  readonly recommendationCount: number
  readonly onRefreshRecommendation: () => void
  readonly clipboard?: ClipboardPort
}

const COPY_RESET_MS = 2000

export function VoiceSessionCard({
  memory,
  recommendation,
  recommendationIndex,
  recommendationCount,
  onRefreshRecommendation,
  clipboard = browserClipboard,
}: VoiceSessionCardProps) {
  const { t } = useTranslation()
  const [copy, setCopy] = useState<{
    readonly key: string
    readonly state: 'idle' | 'copied' | 'failed'
  }>({ key: recommendation.key, state: 'idle' })
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prompt = buildVoiceBridgePrompt(memory, recommendation)
  const copyState = copy.key === recommendation.key ? copy.state : 'idle'

  const clearTimer = (): void => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  useEffect(
    () => () => {
      clearTimer()
    },
    [],
  )

  const copyPrompt = async (): Promise<void> => {
    const copyKey = recommendation.key
    clearTimer()
    try {
      await clipboard.writeText(prompt)
      setCopy({ key: copyKey, state: 'copied' })
    } catch {
      setCopy({ key: copyKey, state: 'failed' })
    }
    timerRef.current = setTimeout(() => {
      setCopy({ key: copyKey, state: 'idle' })
      timerRef.current = null
    }, COPY_RESET_MS)
  }

  const copied = copyState === 'copied'

  return (
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(24,34,45,0.05)] sm:p-5">
      <header>
        <h2 className="text-balance font-serif text-xl font-semibold tracking-tight text-ink">
          {t('today.voice.title')}
        </h2>
        <p className="mt-1 text-pretty text-sm leading-relaxed text-ink-soft">
          {t('today.voice.subtitle')}
        </p>
      </header>

      <DailyRecommendation
        recommendation={recommendation}
        current={(recommendationIndex % recommendationCount) + 1}
        total={recommendationCount}
        onRefresh={onRefreshRecommendation}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
          {t('today.voice.prompt.title')}
        </h3>
        <pre
          aria-label={t('today.voice.prompt.aria')}
          tabIndex={0}
          className="max-h-72 flex-1 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-paper p-3 text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
        >
          {prompt}
        </pre>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          onClick={() => {
            void copyPrompt()
          }}
          className={
            copied
              ? 'w-full bg-ok hover:bg-ok/90 sm:w-auto'
              : 'w-full sm:w-auto'
          }
        >
          {copied ? (
            <Check aria-hidden="true" className="h-4 w-4" />
          ) : (
            <ClipboardCopy aria-hidden="true" className="h-4 w-4" />
          )}
          {copied ? t('today.voice.copy.success') : t('today.voice.copy.idle')}
        </Button>
        <StatusAnnouncer
          message={copyState === 'failed' ? t('today.voice.copy.error') : undefined}
          tone="error"
        />
      </div>
    </article>
  )
}
