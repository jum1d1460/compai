import { useTranslation } from 'react-i18next'
import { RotateCcw, Sparkles } from 'lucide-react'
import type { SessionRecommendation } from '../../services/sessionRecommender'
import { Button } from '../ui/Button'

export interface DailyRecommendationProps {
  readonly recommendation: SessionRecommendation
  readonly current: number
  readonly total: number
  readonly onRefresh: () => void
}

export function DailyRecommendation({
  recommendation,
  current,
  total,
  onRefresh,
}: DailyRecommendationProps) {
  const { t } = useTranslation()

  let title: string
  let body: string
  switch (recommendation.kind) {
    case 'error-focus':
      title = t('today.voice.recommendation.error.title', {
        category:
          recommendation.category === null
            ? ''
            : t(`category.${recommendation.category}`),
      })
      body = t('today.voice.recommendation.error.body', {
        pattern: recommendation.pattern ?? '',
        correction: recommendation.correction ?? '',
      })
      break
    case 'continuity':
      title = t('today.voice.recommendation.continuity.title')
      body = t('today.voice.recommendation.continuity.body', {
        topic: recommendation.topic ?? '',
      })
      break
    case 'domain-focus':
      title = t('today.voice.recommendation.domain.title', {
        domain: recommendation.domain ?? '',
      })
      body = t('today.voice.recommendation.domain.body')
      break
    case 'fresh-start':
      title = t('today.voice.recommendation.fresh.title')
      body = t('today.voice.recommendation.fresh.body')
      break
  }

  return (
    <section
      aria-labelledby="today-recommendation-label"
      className="bg-accent-soft/70 px-3 py-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <div className="min-w-0">
            <p
              id="today-recommendation-label"
              className="text-xs font-semibold uppercase tracking-wide text-accent-strong"
            >
              {t('today.voice.recommendation.label')}
            </p>
            <h3 className="mt-0.5 text-balance font-serif text-base font-semibold text-ink">
              {title}
            </h3>
          </div>
        </div>
        <Button
          variant="ghost"
          onClick={onRefresh}
          aria-label={t('today.voice.recommendation.refresh')}
          className="shrink-0 px-2 text-xs"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t('today.voice.recommendation.refresh')}</span>
        </Button>
      </div>
      <p className="mt-1 text-pretty text-sm leading-relaxed text-ink-soft">{body}</p>
      <p className="mt-2 text-xs tabular-nums text-ink-soft">
        {t('today.voice.recommendation.counter', { current, total })}
      </p>
    </section>
  )
}
