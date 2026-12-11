import { useTranslation } from 'react-i18next'
import type { CorrectionTier } from '../../types/llm'
import type { StudioTurn } from '../hooks/useStudioTurn'
import { EmptyState } from '../ui/EmptyState'
import { CorrectionCard } from './CorrectionCard'

export interface ConversationThreadProps {
  readonly turns: readonly StudioTurn[]
  readonly sending: boolean
}

const TIERS: readonly CorrectionTier[] = ['grammar', 'naturalness', 'domain_precision']

export function ConversationThread({ turns, sending }: ConversationThreadProps) {
  const { t } = useTranslation()

  if (turns.length === 0) {
    return <EmptyState title={t('studio.emptyThread')} description={t('studio.subtitle')} />
  }

  return (
    <div aria-busy={sending || undefined} className="flex flex-col gap-3">
      {turns.map((turn) => (
        <article
          key={turn.id}
          aria-label={turn.role === 'learner' ? t('studio.composer.label') : t('studio.reply.label')}
          className={
            turn.role === 'learner'
              ? 'self-end rounded-xl bg-slate-900 px-4 py-3 text-sm text-white'
              : 'self-start rounded-xl bg-white px-4 py-3 text-sm text-slate-900 ring-1 ring-slate-200'
          }
        >
          {turn.role === 'compa' ? (
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('studio.reply.label')}
            </p>
          ) : null}
          <p className="whitespace-pre-wrap">{turn.content}</p>
          {turn.corrections === undefined || turn.corrections.length === 0 ? null : (
            <div className="mt-3 flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-slate-800">
                {t('studio.corrections.title')}
              </h3>
              {TIERS.map((tier) => {
                const items = turn.corrections?.filter((correction) => correction.tier === tier) ?? []
                if (items.length === 0) return null
                return (
                  <div key={tier} className="flex flex-col gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t(`studio.tier.${tier}`)}
                    </h4>
                    <ul className="flex flex-col gap-2">
                      {items.map((correction, index) => (
                        <CorrectionCard
                          key={`${turn.id}-${tier}-${index}`}
                          correction={correction}
                        />
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          )}
          {turn.role === 'compa' &&
          (turn.corrections === undefined || turn.corrections.length === 0) ? (
            <p className="mt-2 text-xs text-emerald-700">{t('studio.corrections.empty')}</p>
          ) : null}
        </article>
      ))}
    </div>
  )
}
