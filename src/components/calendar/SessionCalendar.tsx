import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  addMonths,
  formatDayNumber,
  formatFullDate,
  formatMonthLabel,
  formatWeekdayHeader,
  formatWeekdayShort,
  monthCells,
  monthKeyOf,
  weekDates,
} from '../../services/sessionCalendar'
import type { UILocale } from '../../types/memory'
import { cn } from '../ui/cn'

export interface SessionCalendarProps {
  readonly today: string
  readonly selectedDate: string | null
  readonly activityDates: readonly string[]
  readonly locale: UILocale
  readonly onSelectDate: (date: string) => void
  readonly compact?: boolean
  readonly className?: string
}

interface DayButtonProps {
  readonly date: string
  readonly today: string
  readonly selected: boolean
  readonly active: boolean
  readonly locale: UILocale
  readonly compact: boolean
  readonly onSelect: (date: string) => void
}

function DayButton({
  date,
  today,
  selected,
  active,
  locale,
  compact,
  onSelect,
}: DayButtonProps) {
  const { t } = useTranslation()
  const isToday = date === today
  const fullDate = formatFullDate(date, locale)
  const status = t(active ? 'calendar.activity' : 'calendar.noActivity')
  const label = isToday
    ? t('calendar.dayLabelToday', { date: fullDate, status })
    : t('calendar.dayLabel', { date: fullDate, status })

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      aria-current={isToday ? 'date' : undefined}
      onClick={() => onSelect(date)}
      className={cn(
        'flex w-full flex-col items-center justify-center gap-0.5 rounded-xl border text-center transition',
        compact ? 'min-h-11 px-0.5 py-1' : 'min-h-16 px-1 py-1.5',
        selected
          ? 'border-accent bg-accent-soft text-accent-strong'
          : isToday
            ? 'border-accent/40 bg-surface text-ink hover:bg-accent-soft/70'
            : 'border-transparent text-ink hover:border-line hover:bg-surface',
      )}
    >
      <span
        className={cn(
          'uppercase tracking-wide text-ink-soft',
          'text-[0.7rem]',
        )}
      >
        {formatWeekdayShort(date, locale)}
      </span>
      <span
        className={cn(
          'font-semibold tabular-nums',
          compact ? 'text-sm' : 'text-base',
        )}
      >
        {formatDayNumber(date, locale)}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          active ? 'bg-accent' : 'bg-transparent',
        )}
      />
      {!compact && isToday ? (
        <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-accent-strong">
          {t('calendar.today')}
        </span>
      ) : null}
    </button>
  )
}

export function SessionCalendar({
  today,
  selectedDate,
  activityDates,
  locale,
  onSelectDate,
  compact = false,
  className,
}: SessionCalendarProps) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const [month, setMonth] = useState(() => monthKeyOf(today))

  const activity = new Set(activityDates)
  const week = weekDates(today)
  const cells = monthCells(month)
  const headers = formatWeekdayHeader(locale)
  const selected = selectedDate ?? today

  return (
    <section
      aria-label={t('calendar.label')}
      className={cn('rounded-2xl border border-line bg-surface p-3 shadow-[0_1px_0_rgba(24,34,45,0.04)]', className)}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-ink">{t('calendar.weekLabel')}</h2>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="session-month"
          onClick={() => setExpanded((current) => !current)}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-accent-strong transition hover:bg-accent-soft"
        >
          {expanded ? t('calendar.collapse') : t('calendar.expand')}
          <ChevronDown
            aria-hidden="true"
            className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')}
          />
        </button>
      </div>

      <div data-calendar-strip className="mt-2 grid grid-cols-7 gap-0.5">
        {week.map((date) => (
          <DayButton
            key={date}
            date={date}
            today={today}
            selected={date === selected}
            active={activity.has(date)}
            locale={locale}
            compact={compact}
            onSelect={onSelectDate}
          />
        ))}
      </div>

      {expanded ? (
        <div
          id="session-month"
          data-calendar-month
          aria-label={t('calendar.monthView')}
          role="group"
          className="mt-3 border-t border-line pt-3"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label={t('calendar.previousMonth')}
              onClick={() => setMonth((current) => addMonths(current, -1))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-ink-soft transition hover:bg-accent-soft hover:text-ink"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <p aria-live="polite" className="font-serif text-sm font-semibold text-ink">
              {formatMonthLabel(month, locale)}
            </p>
            <button
              type="button"
              aria-label={t('calendar.nextMonth')}
              onClick={() => setMonth((current) => addMonths(current, 1))}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-ink-soft transition hover:bg-accent-soft hover:text-ink"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-0.5">
            {headers.map((header, index) => (
              <span
                key={`${header}-${index}`}
                aria-hidden="true"
                className="py-1 text-center text-[0.7rem] font-semibold uppercase tracking-wide text-ink-soft"
              >
                {header}
              </span>
            ))}
            {cells.map((cell, index) =>
              cell === null ? (
                <span key={`blank-${index}`} aria-hidden="true" />
              ) : (
                <DayButton
                  key={cell}
                  date={cell}
                  today={today}
                  selected={cell === selected}
                  active={activity.has(cell)}
                  locale={locale}
                  compact
                  onSelect={onSelectDate}
                />
              ),
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}
