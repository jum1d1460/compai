import { describe, expect, it } from 'vitest'
import { GENERIC_PRESET, LANGUAGE_PRESETS, isDedicatedPreset, resolvePreset } from '../config/languagePresets'

describe('preset catalogue', () => {
  it('declares the four dedicated presets exactly', () => {
    expect(LANGUAGE_PRESETS['en-US']).toEqual({
      code: 'en-US',
      label: 'English (US)',
      direction: 'ltr',
      register: 'neutral',
      strictness: 'balanced',
      currentLevel: 'B1',
      targetLevel: 'B2',
      focusAreas: ['pronunciation', 'fluency'],
    })
    expect(LANGUAGE_PRESETS['de-DE']).toEqual({
      code: 'de-DE',
      label: 'Deutsch',
      direction: 'ltr',
      register: 'formal',
      strictness: 'strict',
      currentLevel: 'A2',
      targetLevel: 'B1',
      focusAreas: ['register_formality', 'grammar'],
    })
    expect(LANGUAGE_PRESETS['fr-FR']).toEqual({
      code: 'fr-FR',
      label: 'Français',
      direction: 'ltr',
      register: 'neutral',
      strictness: 'balanced',
      currentLevel: 'A2',
      targetLevel: 'B1',
      focusAreas: ['pronunciation', 'vocabulary'],
    })
    expect(LANGUAGE_PRESETS['zh-CN']).toEqual({
      code: 'zh-CN',
      label: '中文',
      direction: 'ltr',
      register: 'neutral',
      strictness: 'strict',
      currentLevel: 'A1',
      targetLevel: 'A2',
      focusAreas: ['pronunciation', 'vocabulary'],
    })
  })

  it('resolves a dedicated preset by code', () => {
    expect(resolvePreset('de-DE')).toEqual(LANGUAGE_PRESETS['de-DE'])
    expect(isDedicatedPreset('de-DE')).toBe(true)
  })

  it('falls back to the generic preset and keeps the requested code and label', () => {
    const preset = resolvePreset('pt-BR')
    expect(preset).toEqual({
      ...GENERIC_PRESET,
      code: 'pt-BR',
      label: 'pt-BR',
    })
    expect(isDedicatedPreset('pt-BR')).toBe(false)
  })

  it('freezes the catalogue', () => {
    expect(Object.isFrozen(LANGUAGE_PRESETS)).toBe(true)
    expect(Object.isFrozen(GENERIC_PRESET)).toBe(true)
  })
})

describe('preset conformance matrix', () => {
  it.each([
    ['en-US', 'English (US)', 'neutral', 'balanced', 'B1', 'B2', ['pronunciation', 'fluency']],
    ['de-DE', 'Deutsch', 'formal', 'strict', 'A2', 'B1', ['register_formality', 'grammar']],
    ['fr-FR', 'Français', 'neutral', 'balanced', 'A2', 'B1', ['pronunciation', 'vocabulary']],
    ['zh-CN', '中文', 'neutral', 'strict', 'A1', 'A2', ['pronunciation', 'vocabulary']],
  ])('matches every field for %s', (code, label, register, strictness, current, target, focus) => {
    const expected = {
      code,
      label,
      direction: 'ltr',
      register,
      strictness,
      currentLevel: current,
      targetLevel: target,
      focusAreas: focus,
    }
    expect(LANGUAGE_PRESETS[code]).toEqual(expected)
  })

  it('keeps the generic preset neutral', () => {
    expect(GENERIC_PRESET).toMatchObject({
      register: 'neutral',
      strictness: 'balanced',
      currentLevel: 'A1',
      targetLevel: 'A2',
      focusAreas: ['vocabulary'],
      direction: 'ltr',
    })
  })
})
