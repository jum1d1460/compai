import { useTranslation } from 'react-i18next'
import type { Correction } from '../../types/llm'
import { Badge } from '../ui/Badge'

export interface CorrectionCardProps {
  readonly correction: Correction
}

const TONES = {
  grammar: 'grammar',
  naturalness: 'naturalness',
  domain_precision: 'domain',
} as const

export function CorrectionCard({ correction }: CorrectionCardProps) {
  const { t } = useTranslation()
  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={TONES[correction.tier]}>{t(`studio.tier.${correction.tier}`)}</Badge>
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          {t('a11y.correctionTier')}
        </span>
      </div>
      <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold text-slate-500">{t('studio.corrections.original')}</dt>
          <dd className="text-slate-900 line-through decoration-red-400">{correction.original}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500">{t('studio.corrections.corrected')}</dt>
          <dd className="text-emerald-800">{correction.corrected}</dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-slate-700">
        <span className="font-semibold">{t('studio.corrections.explanation')}: </span>
        {correction.explanation}
      </p>
    </li>
  )
}
