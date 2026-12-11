import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import type { StoreApi, UseBoundStore } from 'zustand'
import { formatFullDate, localDateKey } from '../../services/sessionCalendar'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { CompAIMemory, SessionTurn } from '../../types/memory'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { SessionCalendar } from '../calendar/SessionCalendar'
import { Composer } from '../studio/Composer'
import { ConversationThread } from '../studio/ConversationThread'
import { PedagogyDisclosure } from '../studio/PedagogyDisclosure'
import { StudioBanner } from '../studio/StudioBanner'
import { useStudioTurn } from '../hooks/useStudioTurn'

export interface HomeSessionViewProps {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly onOpenSettings?: () => void
  readonly now?: () => Date
  readonly timeZone?: string
}

interface StudioSurfaceProps {
  readonly memory: CompAIMemory
  readonly today: string
  readonly initialTurns: readonly SessionTurn[]
  readonly resolveToday: () => string
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly onOpenSettings: () => void
}

function StudioSurface({
  memory,
  today,
  initialTurns,
  resolveToday,
  memoryStore,
  settingsStore,
  createClient,
  onOpenSettings,
}: StudioSurfaceProps) {
  const updatePedagogyConfig = memoryStore((state) => state.updatePedagogyConfig)
  const applyTurnUpdates = memoryStore((state) => state.applyTurnUpdates)
  const appendSessionTurns = memoryStore((state) => state.appendSessionTurns)

  const thread = useStudioTurn({
    memory,
    language: memory.language_config.target_language.code,
    today,
    initialTurns,
    resolveToday,
    settingsStore,
    createClient,
    applyTurnUpdates,
    appendSessionTurns,
  })

  const sending = thread.request.status === 'sending'
  const error = thread.request.status === 'failed' ? thread.request.error : null
  const action = thread.request.status === 'failed' ? thread.request.action : null

  return (
    <div className="flex flex-col gap-3">
      <PedagogyDisclosure
        memory={memory}
        onPatch={updatePedagogyConfig}
        disabled={sending}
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
      <ConversationThread turns={thread.turns} sending={sending} />
      <Composer
        value={thread.composer}
        onChange={thread.setComposer}
        onSend={() => {
          void thread.send()
        }}
        sending={sending}
        disabled={false}
        autoFocus
      />
    </div>
  )
}

export function HomeSessionView({
  memoryStore,
  settingsStore,
  createClient,
  onOpenSettings = () => undefined,
  now = () => new Date(),
  timeZone,
}: HomeSessionViewProps) {
  const { t } = useTranslation()
  const memory = memoryStore((state) => state.memory)
  const uiLocale = settingsStore((state) => state.uiLocale)
  const today = localDateKey(now(), timeZone)
  const language = memory?.language_config.target_language.code ?? null
  const [reviewDate, setReviewDate] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState<string | null>(null)

  const reviewing = reviewDate !== null && reviewDate !== today
  const displayDate = reviewing && reviewDate !== null ? reviewDate : today
  const dateLabel = formatFullDate(displayDate, uiLocale)
  const todaySession = memory?.sessions.find((session) => session.date === today)
  const selectedSession =
    reviewDate === null
      ? todaySession
      : memory?.sessions.find((session) => session.date === reviewDate)

  if (memory === null) {
    return (
      <section aria-labelledby="today-heading" className="flex flex-col gap-4">
        <header>
          <h1
            id="today-heading"
            className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
          >
            {t('today.title')}
          </h1>
        </header>
        <EmptyState title={t('today.status.noMemory')} />
      </section>
    )
  }

  const activityDates = memory.sessions.map((session) => session.date)

  const handleSelectDate = (date: string): void => {
    if (date === today) {
      setReviewDate(null)
      setAnnouncement(t('calendar.announce.today'))
      return
    }
    setReviewDate(date)
    setAnnouncement(
      t('calendar.announce.review', { date: formatFullDate(date, uiLocale) }),
    )
  }

  const handleBackToToday = (): void => {
    setReviewDate(null)
    setAnnouncement(t('calendar.announce.today'))
  }

  return (
    <section aria-labelledby="today-heading" className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft tabular-nums">
            {dateLabel}
          </p>
          <h1
            id="today-heading"
            className="text-balance font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
          >
            {reviewing
              ? t('calendar.reviewTitle', { date: dateLabel })
              : t('today.title')}
          </h1>
          <p className="mt-1 max-w-prose text-pretty text-sm leading-relaxed text-ink-soft">
            {reviewing ? t('today.reviewSubtitle') : t('studio.subtitle')}
          </p>
          {reviewing ? (
            <Badge tone="neutral" className="mt-2">
              {t('today.reviewBadge')}
            </Badge>
          ) : null}
        </div>
        {reviewing ? (
          <Button variant="secondary" onClick={handleBackToToday}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {t('calendar.backToToday')}
          </Button>
        ) : null}
      </header>

      <StatusAnnouncer message={announcement ?? undefined} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <aside className="order-1 min-w-0 lg:order-2">
          <SessionCalendar
            key={today}
            today={today}
            selectedDate={reviewing ? reviewDate : null}
            activityDates={activityDates}
            locale={uiLocale}
            onSelectDate={handleSelectDate}
            className="lg:sticky lg:top-20"
          />
        </aside>

        <div className="order-2 min-w-0 lg:order-1">
          {reviewing ? (
            selectedSession === undefined ? (
              <EmptyState
                title={t('calendar.empty.title', { date: dateLabel })}
                description={t('calendar.empty.description')}
              />
            ) : (
              <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
                <ConversationThread turns={selectedSession.turns} sending={false} />
              </div>
            )
          ) : (
            <StudioSurface
              key={`${language}:${today}`}
              memory={memory}
              today={today}
              initialTurns={todaySession?.turns ?? []}
              resolveToday={() => localDateKey(now(), timeZone)}
              memoryStore={memoryStore}
              settingsStore={settingsStore}
              createClient={createClient}
              onOpenSettings={onOpenSettings}
            />
          )}
        </div>
      </div>
    </section>
  )
}
