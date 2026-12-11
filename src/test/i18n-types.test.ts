import { describe, expect, expectTypeOf, it } from 'vitest'
import en from '../locales/en.json'
import es from '../locales/es.json'
import { flattenLocaleKeys, LOCALE_KEYS, type LocaleKey } from '../types/i18n'

const LLM_ERROR_KEYS = [
  'llm.errors.auth',
  'llm.errors.rateLimit',
  'llm.errors.network',
  'llm.errors.timeout',
  'llm.errors.invalidJson',
] as const

describe('locale keys', () => {
  it('derives the union from the English dictionary', () => {
    expectTypeOf<LocaleKey>().toMatchTypeOf<string>()
    expectTypeOf<'nav.studio'>().toMatchTypeOf<LocaleKey>()
  })

  it('flattens both dictionaries to the same leaf set', () => {
    const english = [...flattenLocaleKeys(en)].sort()
    const spanish = [...flattenLocaleKeys(es)].sort()
    expect(spanish).toEqual(english)
    expect([...LOCALE_KEYS].sort()).toEqual(english)
  })

  it('ships every key exactly once', () => {
    expect(new Set(LOCALE_KEYS).size).toBe(LOCALE_KEYS.length)
    expect(LOCALE_KEYS).toContain('nav.studio')
    expect(LOCALE_KEYS).toContain('studio.composer.send')
    expect(LOCALE_KEYS).toContain('wiki.backup.importError')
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
