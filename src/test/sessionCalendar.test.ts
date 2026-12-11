import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  formatDayNumber,
  formatFullDate,
  formatMonthLabel,
  formatWeekdayShort,
  localDateKey,
  monthCells,
  monthKeyOf,
  parseSessionDate,
  startOfWeek,
  weekDates,
} from '../services/sessionCalendar'

describe('parseSessionDate', () => {
  it('accepts a real calendar date', () => {
    expect(parseSessionDate('2026-12-11')).toEqual({
      date: '2026-12-11',
      year: 2026,
      month: 12,
      day: 11,
    })
  })

  it('accepts a leap day in a leap year', () => {
    expect(parseSessionDate('2024-02-29')).not.toBeNull()
  })

  it.each([
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '2026-1-1',
    '2026-12-1',
    '2026/12/11',
    'not-a-date',
    '',
    '2026-12-11T00:00:00Z',
    '0000-01-01',
  ])('rejects %s', (value) => {
    expect(parseSessionDate(value)).toBeNull()
  })

  it('rejects non-string input', () => {
    expect(parseSessionDate(20261211 as unknown as string)).toBeNull()
    expect(parseSessionDate(null as unknown as string)).toBeNull()
  })
})

describe('localDateKey', () => {
  it('uses the injected time zone calendar day', () => {
    const instant = new Date('2026-12-11T23:30:00Z')
    expect(localDateKey(instant, 'UTC')).toBe('2026-12-11')
    expect(localDateKey(instant, 'America/Los_Angeles')).toBe('2026-12-11')
    expect(localDateKey(instant, 'Asia/Tokyo')).toBe('2026-12-12')
  })

  it('falls back to the runtime local day when no zone is given', () => {
    const instant = new Date(2026, 11, 11, 12, 0, 0)
    expect(localDateKey(instant)).toBe('2026-12-11')
  })

  it('pads month and day', () => {
    expect(localDateKey(new Date('2026-01-05T12:00:00Z'), 'UTC')).toBe('2026-01-05')
  })
})

describe('date arithmetic', () => {
  it('moves across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
  })

  it('moves months across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-12', -12)).toBe('2025-12')
  })

  it('derives the month key', () => {
    expect(monthKeyOf('2026-12-11')).toBe('2026-12')
  })
})

describe('weekDates', () => {
  it('returns exactly seven consecutive days containing a midweek today', () => {
    const dates = weekDates('2026-12-11')
    expect(dates).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ])
  })

  it('starts on Monday when today is Sunday', () => {
    const dates = weekDates('2026-12-13')
    expect(dates[0]).toBe('2026-12-07')
    expect(dates[6]).toBe('2026-12-13')
  })

  it('starts on Monday when today is Monday', () => {
    const dates = weekDates('2026-12-07')
    expect(dates[0]).toBe('2026-12-07')
    expect(dates).toHaveLength(7)
  })

  it('exposes the Monday of the week', () => {
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07')
  })
})

describe('monthCells', () => {
  it('builds a Monday-first grid for the current month', () => {
    const cells = monthCells('2026-12')
    expect(cells.length % 7).toBe(0)
    expect(cells[0]).toBeNull()
    expect(cells[1]).toBe('2026-12-01')
    expect(cells.filter((cell) => cell !== null)).toHaveLength(31)
    expect(cells[cells.length - 1]).not.toBe('2026-12-32')
  })

  it('starts a month that begins on Monday with no leading blank', () => {
    const cells = monthCells('2026-06')
    expect(cells[0]).toBe('2026-06-01')
    expect(cells.filter((cell) => cell !== null)).toHaveLength(30)
  })
})

describe('Intl formatting', () => {
  it('formats the same date differently in Spanish and English', () => {
    const spanish = formatFullDate('2026-12-11', 'es')
    const english = formatFullDate('2026-12-11', 'en')
    expect(spanish).not.toBe(english)
    expect(spanish).toContain('2026')
    expect(english).toContain('2026')
  })

  it('formats month labels from the locale', () => {
    expect(formatMonthLabel('2026-12', 'es')).not.toBe(formatMonthLabel('2026-12', 'en'))
    expect(formatMonthLabel('2026-12', 'es')).toContain('2026')
  })

  it('formats weekday and day number from the locale', () => {
    expect(formatWeekdayShort('2026-12-11', 'es')).not.toBe(
      formatWeekdayShort('2026-12-11', 'en'),
    )
    expect(formatDayNumber('2026-12-11', 'es')).toBe('11')
    expect(formatDayNumber('2026-12-11', 'en')).toBe('11')
  })

  it('does not drift across a UTC boundary', () => {
    expect(formatFullDate('2026-01-01', 'en')).toContain('January')
    expect(formatFullDate('2026-01-01', 'en')).toContain('1')
  })
})
