import { describe, expect, it } from 'vitest'
import { resolveUiLocale } from '../services/uiLocale'

describe('resolveUiLocale', () => {
  it('prefers a supported cached locale', () => {
    expect(resolveUiLocale({ cached: 'en', browser: ['es-ES'], stored: 'es' })).toEqual({
      locale: 'en',
      fallback: false,
    })
  })

  it('falls through an unsupported cached value to the browser', () => {
    expect(resolveUiLocale({ cached: 'xx', browser: ['en-GB'], stored: null })).toEqual({
      locale: 'en',
      fallback: true,
    })
  })

  it('lets a supported stored locale beat the browser', () => {
    expect(resolveUiLocale({ cached: null, browser: ['en-US'], stored: 'es' })).toEqual({
      locale: 'es',
      fallback: true,
    })
  })

  it('maps a regional tag to its primary language', () => {
    expect(resolveUiLocale({ cached: null, browser: ['es-MX'], stored: null }).locale).toBe('es')
    expect(resolveUiLocale({ cached: null, browser: ['EN-gb'], stored: null }).locale).toBe('en')
  })

  it('falls back to Spanish when nothing matches', () => {
    expect(resolveUiLocale({ cached: '', browser: ['fr-FR', 'de'], stored: 'zz' })).toEqual({
      locale: 'es',
      fallback: true,
    })
    expect(resolveUiLocale({ cached: null, browser: null, stored: null }).locale).toBe('es')
  })
})
