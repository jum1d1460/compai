import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { SessionCalendar } from '../../components/calendar/SessionCalendar'
import { createI18n } from '../../config/i18n'
import {
  formatFullDate,
  formatMonthLabel,
  formatWeekdayShort,
} from '../../services/sessionCalendar'
import type { UILocale } from '../../types/memory'

const TODAY = '2026-12-11'
const ACTIVE = ['2026-12-09', '2026-12-11'] as const

function renderCalendar(options: {
  readonly locale?: UILocale
  readonly selectedDate?: string | null
  readonly compact?: boolean
  readonly onSelectDate?: (date: string) => void
} = {}) {
  const locale = options.locale ?? 'en'
  const i18n = createI18n({ lng: locale })
  render(
    <I18nextProvider i18n={i18n}>
      <SessionCalendar
        today={TODAY}
        selectedDate={options.selectedDate ?? null}
        activityDates={ACTIVE}
        locale={locale}
        compact={options.compact}
        onSelectDate={options.onSelectDate ?? vi.fn()}
      />
    </I18nextProvider>,
  )
  return i18n
}

function strip() {
  const element = document.querySelector('[data-calendar-strip]')
  if (element === null) throw new Error('missing strip')
  return element as HTMLElement
}

function monthPanel() {
  const element = document.querySelector('[data-calendar-month]')
  if (element === null) throw new Error('missing month panel')
  return element as HTMLElement
}

function dayStatus(i18n: ReturnType<typeof createI18n>, date: string, active: boolean): string {
  return i18n.t('calendar.dayLabel', {
    date: formatFullDate(date, i18n.language === 'es' ? 'es' : 'en'),
    status: i18n.t(active ? 'calendar.activity' : 'calendar.noActivity'),
  })
}

describe('SessionCalendar', () => {
  it('renders exactly seven days containing today, starting Monday, with activity marks', () => {
    const i18n = renderCalendar()
    const days = within(strip()).getAllByRole('button')
    expect(days).toHaveLength(7)

    expect(days[0]).toHaveAccessibleName(
      dayStatus(i18n, '2026-12-07', false),
    )
    const today = within(strip()).getByRole('button', {
      name: i18n.t('calendar.dayLabelToday', {
        date: formatFullDate(TODAY, 'en'),
        status: i18n.t('calendar.activity'),
      }),
    })
    expect(today).toBeInTheDocument()
    expect(days[2]).toHaveAccessibleName(dayStatus(i18n, '2026-12-09', true))
  })

  it('conveys today with text, not colour alone', () => {
    const i18n = renderCalendar()
    const today = within(strip()).getByRole('button', {
      name: i18n.t('calendar.dayLabelToday', {
        date: formatFullDate(TODAY, 'en'),
        status: i18n.t('calendar.activity'),
      }),
    })
    expect(within(today).getByText(i18n.t('calendar.today'))).toBeInTheDocument()
  })

  it('expands into the current month and navigates to previous and next months', async () => {
    const user = userEvent.setup()
    const i18n = renderCalendar()
    await user.click(screen.getByRole('button', { name: i18n.t('calendar.expand') }))

    expect(monthPanel()).toBeInTheDocument()
    expect(within(monthPanel()).getByText(formatMonthLabel('2026-12', 'en'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: i18n.t('calendar.nextMonth') }))
    expect(within(monthPanel()).getByText(formatMonthLabel('2027-01', 'en'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: i18n.t('calendar.previousMonth') }))
    await user.click(screen.getByRole('button', { name: i18n.t('calendar.previousMonth') }))
    expect(within(monthPanel()).getByText(formatMonthLabel('2026-11', 'en'))).toBeInTheDocument()
  })

  it('keeps session marks correct in the month grid', async () => {
    const user = userEvent.setup()
    const i18n = renderCalendar()
    await user.click(screen.getByRole('button', { name: i18n.t('calendar.expand') }))

    const marked = within(monthPanel()).getByRole('button', {
      name: dayStatus(i18n, '2026-12-09', true),
    })
    expect(marked).toBeInTheDocument()
    expect(
      within(monthPanel()).queryByRole('button', {
        name: dayStatus(i18n, '2026-12-08', true),
      }),
    ).toBeNull()
  })

  it('selects a day and exposes the selected state', async () => {
    const user = userEvent.setup()
    const onSelectDate = vi.fn()
    const i18n = renderCalendar({ onSelectDate, selectedDate: '2026-12-09' })
    const selected = within(strip()).getByRole('button', {
      name: dayStatus(i18n, '2026-12-09', true),
    })
    expect(selected).toHaveAttribute('aria-pressed', 'true')
    await user.click(selected)
    expect(onSelectDate).toHaveBeenCalledWith('2026-12-09')
  })

  it('formats weekday, day, and month labels with Intl for Spanish', async () => {
    const user = userEvent.setup()
    const i18n = renderCalendar({ locale: 'es' })
    const days = within(strip()).getAllByRole('button')
    expect(within(days[0] as HTMLElement).getByText(formatWeekdayShort('2026-12-07', 'es')))
      .toBeInTheDocument()
    expect(formatWeekdayShort('2026-12-07', 'es')).not.toBe(
      formatWeekdayShort('2026-12-07', 'en'),
    )

    await user.click(screen.getByRole('button', { name: i18n.t('calendar.expand') }))
    expect(within(monthPanel()).getByText(formatMonthLabel('2026-12', 'es'))).toBeInTheDocument()
    expect(formatMonthLabel('2026-12', 'es')).not.toBe(formatMonthLabel('2026-12', 'en'))
  })

  it('keeps every day control focusable for keyboard use', async () => {
    const user = userEvent.setup()
    const i18n = renderCalendar()
    await user.click(screen.getByRole('button', { name: i18n.t('calendar.expand') }))

    for (const button of within(monthPanel()).getAllByRole('button')) {
      expect(button.tabIndex).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('SessionCalendar compact strip', () => {
  it('uses short week cells while keeping date and activity labels', () => {
    const i18n = renderCalendar({ compact: true })
    const days = within(strip()).getAllByRole('button')
    expect(days).toHaveLength(7)
    expect(days[0]).toHaveClass('min-h-11')
    expect(days[0]).not.toHaveClass('min-h-16')
    expect(days[0]).toHaveAccessibleName(dayStatus(i18n, '2026-12-07', false))
    expect(
      within(strip()).queryByText(i18n.t('calendar.today')),
    ).toBeNull()
  })

  it('still expands into the month view', async () => {
    const user = userEvent.setup()
    const i18n = renderCalendar({ compact: true })
    await user.click(screen.getByRole('button', { name: i18n.t('calendar.expand') }))
    expect(monthPanel()).toBeInTheDocument()
  })
})
