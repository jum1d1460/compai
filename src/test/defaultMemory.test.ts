import { describe, expect, it } from 'vitest'
import { DEFAULT_NATIVE_LANGUAGE, createDefaultMemory } from '../config/defaultMemory'
import { SCHEMA_VERSION } from '../types/memory'

describe('DEFAULT_NATIVE_LANGUAGE', () => {
  it('is exported, frozen, and shaped like a LanguageRef', () => {
    expect(DEFAULT_NATIVE_LANGUAGE).toEqual({ code: 'es', label: 'Español', direction: 'ltr' })
    expect(Object.isFrozen(DEFAULT_NATIVE_LANGUAGE)).toBe(true)
  })
})

describe('createDefaultMemory', () => {
  it('builds a complete German record from its preset', () => {
    const { memory, preset_source } = createDefaultMemory('de-DE')
    expect(preset_source).toBe('dedicated')
    expect(memory).toEqual({
      schema_version: SCHEMA_VERSION,
      language_config: {
        ui_locale: 'es',
        native_language: { code: 'es', label: 'Español', direction: 'ltr' },
        target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
      },
      pedagogy_config: { register: 'formal', domain_context: '', strictness: 'strict' },
      learner_profile: { current_level: 'A2', target_level: 'B1', focus_areas: ['register_formality', 'grammar'] },
      error_ledger: [],
      collocations: [],
      sessions: [],
    })
  })

  it('uses the generic preset for an unknown code', () => {
    const { memory, preset_source } = createDefaultMemory('pt-BR')
    expect(preset_source).toBe('generic')
    expect(memory.language_config.target_language).toEqual({ code: 'pt-BR', label: 'pt-BR', direction: 'ltr' })
    expect(memory.pedagogy_config).toEqual({ register: 'neutral', domain_context: '', strictness: 'balanced' })
  })

  it('honors an explicit UI locale and native language', () => {
    const { memory } = createDefaultMemory('fr-FR', {
      uiLocale: 'en',
      nativeLanguage: { code: 'en-GB', label: 'English (UK)', direction: 'ltr' },
    })
    expect(memory.language_config.ui_locale).toBe('en')
    expect(memory.language_config.native_language.code).toBe('en-GB')
  })

  it('returns a frozen record', () => {
    const { memory } = createDefaultMemory('zh-CN')
    expect(Object.isFrozen(memory)).toBe(true)
    expect(Object.isFrozen(memory.language_config)).toBe(true)
    expect(Object.isFrozen(memory.learner_profile.focus_areas)).toBe(true)
    expect(Object.isFrozen(memory.sessions)).toBe(true)
  })

  it.each([
    ['empty string', ''],
    ['undefined', undefined],
    ['number', 42],
    ['object', {}],
  ])('rejects a %s target code', (_label, value) => {
    expect(() => createDefaultMemory(value as unknown as string)).toThrow(TypeError)
    expect(() => createDefaultMemory(value as unknown as string)).toThrow('invalid_target_language_code')
  })

  it('accepts a whitespace-only code without trimming', () => {
    const { memory } = createDefaultMemory('   ')
    expect(memory.language_config.target_language.code).toBe('   ')
  })

  it('is deterministic and leaves its inputs untouched', () => {
    const nativeLanguage = { code: 'en-GB', label: 'English (UK)', direction: 'ltr' as const }
    const options = { uiLocale: 'en' as const, nativeLanguage }

    const first = createDefaultMemory('fr-FR', options)
    const second = createDefaultMemory('fr-FR', options)

    expect(first).toEqual(second)
    expect(first).not.toBe(second)
    expect(Object.isFrozen(nativeLanguage)).toBe(false)
    expect(Object.isFrozen(options)).toBe(false)
  })
})
