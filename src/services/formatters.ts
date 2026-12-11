import type { UILocale } from '../types/memory'

export interface DateTimeFormatOptions {
  readonly timeZone?: string
}

const LOCALE_TAGS: Readonly<Record<UILocale, string>> = {
  es: 'es-ES',
  en: 'en-US',
}

const ISO_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2}))?$/

interface ParsedTimestamp {
  readonly date: Date
  readonly dateOnly: boolean
}

function parseTimestamp(value: string | null | undefined): ParsedTimestamp | null {
  if (typeof value !== 'string') return null
  const match = ISO_PATTERN.exec(value.trim())
  if (match === null) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const calendar = new Date(Date.UTC(year, month - 1, day))
  if (
    calendar.getUTCFullYear() !== year ||
    calendar.getUTCMonth() !== month - 1 ||
    calendar.getUTCDate() !== day
  ) {
    return null
  }
  const hasTime = match[4] !== undefined
  if (hasTime) {
    const hour = Number(match[4])
    const minute = Number(match[5])
    const second = match[6] === undefined ? 0 : Number(match[6])
    if (hour > 23 || minute > 59 || second > 59) return null
  }
  const parsed = new Date(value.trim())
  if (Number.isNaN(parsed.getTime())) return null
  return { date: parsed, dateOnly: !hasTime }
}

export function intlLocaleTag(locale: UILocale): string {
  return LOCALE_TAGS[locale]
}

function localeTag(locale: UILocale): string {
  return intlLocaleTag(locale)
}

export function formatDate(
  iso: string | null | undefined,
  locale: UILocale,
  options?: DateTimeFormatOptions,
): string | null {
  const parsed = parseTimestamp(iso)
  if (parsed === null) return null
  if (options?.timeZone !== undefined) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: options.timeZone })
    } catch {
      return null
    }
  }
  const timeZone = parsed.dateOnly ? 'UTC' : options?.timeZone
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      dateStyle: 'medium',
      ...(timeZone === undefined ? {} : { timeZone }),
    }).format(parsed.date)
  } catch {
    return null
  }
}

export function formatDateTime(
  iso: string | null | undefined,
  locale: UILocale,
  options?: DateTimeFormatOptions,
): string | null {
  const parsed = parseTimestamp(iso)
  if (parsed === null || parsed.dateOnly) return null
  try {
    return new Intl.DateTimeFormat(localeTag(locale), {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(options?.timeZone === undefined ? {} : { timeZone: options.timeZone }),
    }).format(parsed.date)
  } catch {
    return null
  }
}

export function formatNumber(
  value: number | null | undefined,
  locale: UILocale,
  options?: Intl.NumberFormatOptions,
): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  try {
    return new Intl.NumberFormat(localeTag(locale), options).format(value)
  } catch {
    return null
  }
}
