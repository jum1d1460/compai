import type { UILocale } from '../types/memory'

export const FALLBACK_LOCALE: UILocale = 'es'

export interface LocaleSources {
  readonly cached: string | null
  readonly browser: readonly string[] | null
  readonly stored: string | null
}

export interface LocaleResolution {
  readonly locale: UILocale
  readonly fallback: boolean
}

function matchSupported(tag: string | null): UILocale | null {
  if (typeof tag !== 'string' || tag.length === 0) return null
  const primary = tag.toLowerCase().split('-')[0]
  if (primary === 'es') return 'es'
  if (primary === 'en') return 'en'
  return null
}

export function resolveUiLocale(sources: LocaleSources): LocaleResolution {
  const cached = matchSupported(sources.cached)
  const stored = cached === null ? matchSupported(sources.stored) : null
  const browser =
    cached === null && stored === null
      ? (sources.browser ?? []).map((tag) => matchSupported(tag)).find((tag) => tag !== null) ?? null
      : null

  const locale = cached ?? stored ?? browser ?? FALLBACK_LOCALE
  return { locale, fallback: locale !== cached }
}
