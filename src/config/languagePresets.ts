import type { CEFRLevel, Direction, FocusArea, Register, Strictness } from '../types/memory'

export interface LanguagePreset {
  readonly code: string
  readonly label: string
  readonly direction: Direction
  readonly register: Register
  readonly strictness: Strictness
  readonly currentLevel: CEFRLevel
  readonly targetLevel: CEFRLevel
  readonly focusAreas: readonly FocusArea[]
}

const preset = (value: LanguagePreset): LanguagePreset =>
  Object.freeze({ ...value, focusAreas: Object.freeze([...value.focusAreas]) })

export const GENERIC_PRESET: LanguagePreset = preset({
  code: '',
  label: '',
  direction: 'ltr',
  register: 'neutral',
  strictness: 'balanced',
  currentLevel: 'A1',
  targetLevel: 'A2',
  focusAreas: ['vocabulary'],
})

export const LANGUAGE_PRESETS: Readonly<Record<string, LanguagePreset>> = Object.freeze({
  'en-US': preset({
    code: 'en-US',
    label: 'English (US)',
    direction: 'ltr',
    register: 'neutral',
    strictness: 'balanced',
    currentLevel: 'B1',
    targetLevel: 'B2',
    focusAreas: ['pronunciation', 'fluency'],
  }),
  'de-DE': preset({
    code: 'de-DE',
    label: 'Deutsch',
    direction: 'ltr',
    register: 'formal',
    strictness: 'strict',
    currentLevel: 'A2',
    targetLevel: 'B1',
    focusAreas: ['register_formality', 'grammar'],
  }),
  'fr-FR': preset({
    code: 'fr-FR',
    label: 'Français',
    direction: 'ltr',
    register: 'neutral',
    strictness: 'balanced',
    currentLevel: 'A2',
    targetLevel: 'B1',
    focusAreas: ['pronunciation', 'vocabulary'],
  }),
  'zh-CN': preset({
    code: 'zh-CN',
    label: '中文',
    direction: 'ltr',
    register: 'neutral',
    strictness: 'strict',
    currentLevel: 'A1',
    targetLevel: 'A2',
    focusAreas: ['pronunciation', 'vocabulary'],
  }),
})

export function isDedicatedPreset(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(LANGUAGE_PRESETS, code)
}

export const LANGUAGE_CODE = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/

export function isValidLanguageCode(value: unknown): value is string {
  return typeof value === 'string' && LANGUAGE_CODE.test(value)
}

export function assertLanguageCode(value: unknown): asserts value is string {
  if (!isValidLanguageCode(value)) {
    throw new TypeError(`invalid_language_code: ${String(value)} is not a valid language code`)
  }
}

export function resolvePreset(code: string): LanguagePreset {
  const dedicated = LANGUAGE_PRESETS[code]
  if (dedicated !== undefined) return dedicated
  return Object.freeze({ ...GENERIC_PRESET, code, label: code })
}
