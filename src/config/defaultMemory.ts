import type { CompAIMemory, FactoryResult, LanguageRef, UILocale } from '../types/memory'
import { SCHEMA_VERSION } from '../types/memory'
import { isDedicatedPreset, resolvePreset } from './languagePresets'
import { FALLBACK_LOCALE } from '../services/uiLocale'

export interface FactoryOptions {
  readonly uiLocale?: UILocale
  readonly nativeLanguage?: LanguageRef
}

export const DEFAULT_NATIVE_LANGUAGE: LanguageRef = Object.freeze({
  code: 'es',
  label: 'Español',
  direction: 'ltr',
})

type Freezable = { [key: string]: unknown }

function deepFreeze<T>(value: T): T {
  if (Array.isArray(value)) {
    return Object.freeze(value.map((item) => deepFreeze(item))) as T
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Freezable
    for (const key of Object.keys(record)) {
      record[key] = deepFreeze(record[key])
    }
    return Object.freeze(record) as T
  }
  return value
}

export function createDefaultMemory(
  targetLanguageCode: string,
  options: FactoryOptions = {},
): FactoryResult {
  if (typeof targetLanguageCode !== 'string' || targetLanguageCode.length === 0) {
    throw new TypeError('invalid_target_language_code: target language code must be a non-empty string')
  }

  const preset = resolvePreset(targetLanguageCode)
  const nativeLanguage: LanguageRef = { ...(options.nativeLanguage ?? DEFAULT_NATIVE_LANGUAGE) }
  const uiLocale = options.uiLocale ?? FALLBACK_LOCALE

  const memory: CompAIMemory = {
    schema_version: SCHEMA_VERSION,
    language_config: {
      ui_locale: uiLocale,
      native_language: nativeLanguage,
      target_language: {
        code: targetLanguageCode,
        label: preset.label,
        direction: preset.direction,
      },
    },
    pedagogy_config: {
      register: preset.register,
      domain_context: '',
      strictness: preset.strictness,
    },
    learner_profile: {
      current_level: preset.currentLevel,
      target_level: preset.targetLevel,
      focus_areas: preset.focusAreas,
    },
    error_ledger: [],
    collocations: [],
    sessions: [],
  }

  return {
    memory: deepFreeze(memory),
    preset_source: isDedicatedPreset(targetLanguageCode) ? 'dedicated' : 'generic',
  }
}
