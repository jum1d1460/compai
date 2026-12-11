import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateTime,
  formatNumber,
} from '../services/formatters'

describe('formatDate', () => {
  it('formats date-only values in UTC with the Spanish medium style', () => {
    const expected = new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2026-12-01T00:00:00.000Z'))
    expect(formatDate('2026-12-01', 'es')).toBe(expected)
    expect(formatDate('2026-12-01', 'es')).not.toContain('2026-12-01')
  })

  it('formats date-only values in UTC with the English medium style', () => {
    const expected = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2026-12-01T00:00:00.000Z'))
    expect(formatDate('2026-12-01', 'en')).toBe(expected)
  })

  it('keeps date-only values on the stored day regardless of the supplied zone', () => {
    const expected = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2026-12-01T00:00:00.000Z'))
    expect(formatDate('2026-12-01', 'en', { timeZone: 'America/New_York' })).toBe(expected)
  })

  it('uses the supplied zone for full timestamps', () => {
    const expected = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    }).format(new Date('2026-12-11T23:30:00-05:00'))
    expect(formatDate('2026-12-11T23:30:00-05:00', 'en', { timeZone: 'UTC' })).toBe(expected)
  })

  it.each(['', 'not-a-date', '2026-02-30', '2026-13-01', null, undefined])(
    'returns null for invalid value %s',
    (value) => {
      expect(formatDate(value, 'en')).toBeNull()
    },
  )

  it('returns null for an invalid time zone instead of throwing', () => {
    expect(formatDate('2026-12-01', 'en', { timeZone: 'Mars/Olympus' })).toBeNull()
  })
})

describe('formatDateTime', () => {
  it('uses medium date and short time with the supplied zone', () => {
    const expected = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(new Date('2026-12-11T14:30:00Z'))
    expect(formatDateTime('2026-12-11T14:30:00Z', 'en', { timeZone: 'UTC' })).toBe(expected)
  })

  it('returns null for a date-only value', () => {
    expect(formatDateTime('2026-12-11', 'en')).toBeNull()
  })
})

describe('formatNumber', () => {
  it('uses the locale grouping and decimal marks', () => {
    expect(formatNumber(1234.5, 'es')).toBe(
      new Intl.NumberFormat('es-ES').format(1234.5),
    )
    expect(formatNumber(1234.5, 'en')).toBe(
      new Intl.NumberFormat('en-US').format(1234.5),
    )
  })

  it('formats percentages from a 0-1 ratio', () => {
    expect(
      formatNumber(0.43, 'en', { style: 'percent', maximumFractionDigits: 0 }),
    ).toBe('43%')
  })

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, null, undefined])(
    'returns null for %s',
    (value) => {
      expect(formatNumber(value, 'en')).toBeNull()
    },
  )

  it('returns null for invalid options instead of throwing', () => {
    expect(formatNumber(1, 'en', { currency: 'NOPE' })).toBeNull()
  })
})
