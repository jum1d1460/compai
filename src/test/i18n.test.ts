import { describe, expect, it, vi } from 'vitest'
import { createI18n, FALLBACK_LOCALE } from '../config/i18n'

describe('createI18n', () => {
  it('defaults to Spanish', () => {
    const i18n = createI18n()
    expect(FALLBACK_LOCALE).toBe('es')
    expect(i18n.language).toBe('es')
    expect(i18n.t('app.title')).toBe('CompAI')
    expect(i18n.t('locale.label')).toBe('Idioma')
  })

  it('renders English when requested', () => {
    const i18n = createI18n({ lng: 'en' })
    expect(i18n.t('locale.label')).toBe('Language')
  })

  it('falls back to the Spanish dictionary for a missing key', () => {
    const i18n = createI18n({ lng: 'en' })
    i18n.addResource('es', 'translation', 'locale.onlySpanish', 'Solo español')
    expect(i18n.t('locale.onlySpanish')).toBe('Solo español')
  })

  it('renders the key path when missing from both dictionaries', () => {
    const onMissingKey = vi.fn()
    const i18n = createI18n({ lng: 'en', onMissingKey })
    expect(i18n.t('not.a.real.key')).toBe('not.a.real.key')
    expect(onMissingKey).toHaveBeenCalledWith('en', 'not.a.real.key')
  })
})
