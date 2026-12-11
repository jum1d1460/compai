import { describe, expect, expectTypeOf, it } from 'vitest'
import en from '../locales/en.json'
import es from '../locales/es.json'
import { LOCALE_KEYS, type LocaleKey } from '../types/i18n'

const LLM_ERROR_KEYS = [
  'llm.errors.auth',
  'llm.errors.rateLimit',
  'llm.errors.network',
  'llm.errors.timeout',
  'llm.errors.invalidJson',
] as const

describe('locale keys', () => {
  it('is the closed union of shipped shell keys', () => {
    expectTypeOf<LocaleKey>().toEqualTypeOf<
      | 'app.title'
      | 'app.loading'
      | 'app.retry'
      | 'locale.label'
      | 'locale.es'
      | 'locale.en'
      | 'memory.notices.repaired'
      | 'memory.notices.dropped'
      | 'memory.notices.genericPreset'
      | 'memory.notices.languageMismatch'
      | 'memory.error.unknown'
      | 'llm.errors.auth'
      | 'llm.errors.rateLimit'
      | 'llm.errors.network'
      | 'llm.errors.timeout'
      | 'llm.errors.invalidJson'
      | 'drive.status.idle'
      | 'drive.status.syncing'
      | 'drive.status.saved'
      | 'drive.status.error'
      | 'drive.status.offline'
      | 'drive.errors.tokenExpired'
      | 'drive.errors.quota'
      | 'drive.errors.network'
      | 'drive.errors.api'
      | 'drive.errors.gisNotLoaded'
      | 'drive.notices.localMode'
      | 'drive.notices.cacheFallback'
    >()
  })

  it('ships every key exactly once', () => {
    expect(LOCALE_KEYS).toHaveLength(28)
    expect(new Set(LOCALE_KEYS).size).toBe(LOCALE_KEYS.length)
  })

  it.each([
    ['es', es],
    ['en', en],
  ])('ships non-empty llm error leaves in %s', (_locale, dictionary) => {
    const errors = (dictionary as { llm?: { errors?: Record<string, unknown> } }).llm?.errors
    expect(errors).toBeDefined()
    for (const key of LLM_ERROR_KEYS) {
      const leaf = errors?.[key.slice('llm.errors.'.length)]
      expect(typeof leaf, key).toBe('string')
      expect((leaf as string).trim().length, key).toBeGreaterThan(0)
    }
  })
})
