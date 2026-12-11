import { intlLocaleTag } from './formatters'
import type { UILocale } from '../types/memory'

export interface CalendarDaySeed {
  readonly date: string
  readonly year: number
  readonly month: number
  readonly day: number
}

const SESSION_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const SESSION_MONTH = /^(\d{4})-(\d{2})$/

function pad(value: number, size = 2): string {
  return String(value).padStart(size, '0')
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30
  return 31
}

function buildKey(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`
}

function utcDate(seed: CalendarDaySeed): Date {
  return new Date(Date.UTC(seed.year, seed.month - 1, seed.day, 12, 0, 0))
}

function seedFromUtc(date: Date): CalendarDaySeed {
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  const day = date.getUTCDate()
  return { date: buildKey(year, month, day), year, month, day }
}

export function parseSessionDate(value: string): CalendarDaySeed | null {
  if (typeof value !== 'string') return null
  const match = SESSION_DATE.exec(value)
  if (match === null) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < 1) return null
  if (month < 1 || month > 12) return null
  if (day < 1 || day > daysInMonth(year, month)) return null
  return { date: value, year, month, day }
}

function parseMonth(value: string): { year: number; month: number } | null {
  if (typeof value !== 'string') return null
  const match = SESSION_MONTH.exec(value)
  if (match === null) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}

export function localDateKey(date: Date, timeZone?: string): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      ...(timeZone === undefined ? {} : { timeZone }),
    })
    const parts = formatter.formatToParts(date)
    const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
      parts.find((part) => part.type === type)?.value ?? ''
    return `${lookup('year')}-${lookup('month')}-${lookup('day')}`
  } catch {
    return buildKey(date.getFullYear(), date.getMonth() + 1, date.getDate())
  }
}

export function addDays(date: string, delta: number): string {
  const seed = parseSessionDate(date)
  if (seed === null) throw new TypeError(`invalid_session_date: ${date}`)
  const base = new Date(Date.UTC(seed.year, seed.month - 1, seed.day, 12, 0, 0))
  base.setUTCDate(base.getUTCDate() + delta)
  return seedFromUtc(base).date
}

export function addMonths(monthKey: string, delta: number): string {
  const parsed = parseMonth(monthKey)
  if (parsed === null) throw new TypeError(`invalid_month_key: ${monthKey}`)
  const total = parsed.year * 12 + (parsed.month - 1) + delta
  const year = Math.floor(total / 12)
  const month = ((total % 12) + 12) % 12 + 1
  return `${pad(year, 4)}-${pad(month)}`
}

export function monthKeyOf(date: string): string {
  const seed = parseSessionDate(date)
  if (seed === null) throw new TypeError(`invalid_session_date: ${date}`)
  return `${pad(seed.year, 4)}-${pad(seed.month)}`
}

export function startOfWeek(date: string): string {
  const seed = parseSessionDate(date)
  if (seed === null) throw new TypeError(`invalid_session_date: ${date}`)
  const weekday = new Date(Date.UTC(seed.year, seed.month - 1, seed.day, 12, 0, 0)).getUTCDay()
  const offset = (weekday + 6) % 7
  return addDays(date, -offset)
}

export function weekDates(today: string): readonly string[] {
  const monday = startOfWeek(today)
  return Array.from({ length: 7 }, (_value, index) => addDays(monday, index))
}

export function monthCells(monthKey: string): readonly (string | null)[] {
  const parsed = parseMonth(monthKey)
  if (parsed === null) throw new TypeError(`invalid_month_key: ${monthKey}`)
  const first = buildKey(parsed.year, parsed.month, 1)
  const firstWeekday = new Date(
    Date.UTC(parsed.year, parsed.month - 1, 1, 12, 0, 0),
  ).getUTCDay()
  const leading = (firstWeekday + 6) % 7
  const total = leading + daysInMonth(parsed.year, parsed.month)
  const rows = Math.ceil(total / 7)
  const cells: (string | null)[] = Array.from({ length: rows * 7 }, () => null)
  for (let day = 1; day <= daysInMonth(parsed.year, parsed.month); day += 1) {
    cells[leading + day - 1] = buildKey(parsed.year, parsed.month, day)
  }
  if (cells[leading] !== first) throw new TypeError(`invalid_month_grid: ${monthKey}`)
  return cells
}

function formatSeed(
  seed: CalendarDaySeed,
  locale: UILocale,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(intlLocaleTag(locale), {
    ...options,
    timeZone: 'UTC',
  }).format(utcDate(seed))
}

export function formatFullDate(date: string, locale: UILocale): string {
  const seed = parseSessionDate(date)
  if (seed === null) throw new TypeError(`invalid_session_date: ${date}`)
  return formatSeed(seed, locale, { dateStyle: 'full' })
}

export function formatMonthLabel(monthKey: string, locale: UILocale): string {
  const parsed = parseMonth(monthKey)
  if (parsed === null) throw new TypeError(`invalid_month_key: ${monthKey}`)
  const first = buildKey(parsed.year, parsed.month, 1)
  const seed = parseSessionDate(first)
  if (seed === null) throw new TypeError(`invalid_month_key: ${monthKey}`)
  return formatSeed(seed, locale, { month: 'long', year: 'numeric' })
}

export function formatWeekdayShort(date: string, locale: UILocale): string {
  const seed = parseSessionDate(date)
  if (seed === null) throw new TypeError(`invalid_session_date: ${date}`)
  return formatSeed(seed, locale, { weekday: 'short' })
}

export function formatDayNumber(date: string, locale: UILocale): string {
  const seed = parseSessionDate(date)
  if (seed === null) throw new TypeError(`invalid_session_date: ${date}`)
  return formatSeed(seed, locale, { day: 'numeric' })
}

export function formatWeekdayHeader(locale: UILocale): readonly string[] {
  return weekDates('2026-01-05').map((date) => formatWeekdayShort(date, locale))
}
