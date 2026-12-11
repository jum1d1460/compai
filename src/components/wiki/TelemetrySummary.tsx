import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../../services/formatters'
import { computeTelemetry } from '../../services/telemetry'
import type { CompAIMemory, UILocale } from '../../types/memory'

export interface TelemetrySummaryProps {
  readonly memory: CompAIMemory | null
  readonly uiLocale: UILocale
}

export function TelemetrySummary({ memory, uiLocale }: TelemetrySummaryProps) {
  const { t } = useTranslation()
  const telemetry = useMemo(() => computeTelemetry(memory), [memory])

  if (memory === null) return null

  const number = (value: number): string => formatNumber(value, uiLocale) ?? String(value)
  const percent = (value: number): string =>
    formatNumber(value, uiLocale, { style: 'percent', maximumFractionDigits: 0 }) ?? ''
  const isEmpty =
    telemetry.recordedCorrections === 0 &&
    telemetry.errorCount === 0 &&
    telemetry.collocationCount === 0

  return (
    <section
      aria-labelledby="telemetry-title"
      className="rounded-xl bg-surface p-4 ring-1 ring-line"
    >
      <div>
        <h2 id="telemetry-title" className="text-lg font-semibold text-ink">
          {t('wiki.telemetry.title')}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{t('wiki.telemetry.subtitle')}</p>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-paper p-3">
          <dt className="text-xs text-ink-soft">{t('wiki.telemetry.recordedCorrections')}</dt>
          <dd className="text-xl font-semibold text-ink">
            {number(telemetry.recordedCorrections)}
          </dd>
        </div>
        <div className="rounded-lg bg-paper p-3">
          <dt className="text-xs text-ink-soft">{t('wiki.telemetry.activeErrors')}</dt>
          <dd className="text-xl font-semibold text-ink">{number(telemetry.activeErrors)}</dd>
        </div>
        <div className="rounded-lg bg-paper p-3">
          <dt className="text-xs text-ink-soft">{t('wiki.telemetry.masteredErrors')}</dt>
          <dd className="text-xl font-semibold text-ink">
            {number(telemetry.resolvedErrors)}
          </dd>
        </div>
        <div className="rounded-lg bg-paper p-3">
          <dt className="text-xs text-ink-soft">{t('wiki.telemetry.collocations')}</dt>
          <dd className="text-xl font-semibold text-ink">
            {number(telemetry.collocationCount)}
          </dd>
        </div>
        <div className="rounded-lg bg-paper p-3">
          <dt className="text-xs text-ink-soft">{t('wiki.telemetry.masteredCollocations')}</dt>
          <dd className="text-xl font-semibold text-ink">
            {number(telemetry.masteredCollocations)}
          </dd>
        </div>
      </dl>

      {isEmpty ? <p className="mt-3 text-sm text-ink-soft">{t('wiki.telemetry.empty')}</p> : null}

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-ink">{t('wiki.telemetry.tiers')}</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {telemetry.tiers.map((row) => (
            <li key={row.tier} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-ink">{t(`studio.tier.${row.tier}`)}</span>
                <span className="text-ink-soft">
                  {t('wiki.ledger.status.active')}: {number(row.active)} ·{' '}
                  {t('wiki.ledger.status.resolved')}: {number(row.resolved)} · {percent(row.share)}
                </span>
              </div>
              <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-paper">
                <div
                  className="h-full rounded-full bg-ink/80"
                  style={{ width: `${row.share * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-ink">{t('wiki.telemetry.patterns')}</h3>
        {telemetry.topPatterns.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">{t('wiki.telemetry.noPatterns')}</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-1 text-sm">
            {telemetry.topPatterns.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-2">
                <span className="text-ink">{entry.pattern}</span>
                <span className="text-ink-soft">
                  {t('wiki.telemetry.patternOccurrences', {
                    count: entry.occurrences,
                    formattedCount: number(entry.occurrences),
                  })}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
