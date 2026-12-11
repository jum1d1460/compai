import { DEFAULT_NATIVE_LANGUAGE } from '../config/defaultMemory'
import { resolvePreset } from '../config/languagePresets'
import { isPlainObject, loadMemory } from './memoryValidator'
import type {
  CompAIMemory,
  Diagnostic,
  LanguageRef,
  LoadContext,
  UILocale,
} from '../types/memory'

export interface BackupOptions {
  readonly langCode: string
  readonly uiLocale: UILocale
  readonly nativeLanguage: LanguageRef
  readonly today: string
}

export type BackupValidation =
  | {
      readonly outcome: 'valid'
      readonly memory: CompAIMemory
      readonly diagnostics: readonly Diagnostic[]
    }
  | {
      readonly outcome: 'repaired'
      readonly memory: CompAIMemory
      readonly diagnostics: readonly Diagnostic[]
    }
  | {
      readonly outcome: 'invalid'
      readonly memory: null
      readonly diagnostics: readonly Diagnostic[]
    }
  | {
      readonly outcome: 'language_mismatch'
      readonly memory: null
      readonly diagnostics: readonly Diagnostic[]
    }

const FATAL_CODES = new Set([
  'empty_file',
  'invalid_json',
  'invalid_shape',
  'invalid_version',
  'unsupported_future_version',
  'language_mismatch',
  'invalid_target_language_code',
])

const REPAIR_CODES = new Set(['repaired_field', 'dropped_entries'])

const REQUIRED_FIELDS = [
  'schema_version',
  'language_config',
  'pedagogy_config',
  'learner_profile',
  'error_ledger',
  'collocations',
] as const

function invalid(code: Diagnostic['code']): BackupValidation {
  return { outcome: 'invalid', memory: null, diagnostics: [{ code }] }
}

function parseObject(raw: string): Record<string, unknown> | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return isPlainObject(parsed) ? parsed : null
  } catch {
    return null
  }
}

function buildContext(options: BackupOptions): LoadContext {
  const preset = resolvePreset(options.langCode)
  return {
    activeTargetLanguage: options.langCode,
    fileName: `compai_memory_${options.langCode}.json`,
    uiLocale: options.uiLocale,
    nativeLanguage: options.nativeLanguage ?? DEFAULT_NATIVE_LANGUAGE,
    label: preset.label,
    direction: preset.direction,
    today: options.today,
  }
}

export function validateBackup(raw: string, options: BackupOptions): BackupValidation {
  const parsed = parseObject(raw)
  if (parsed === null) return invalid('invalid_json')

  for (const field of REQUIRED_FIELDS) {
    if (!(field in parsed)) return invalid('invalid_shape')
  }
  if (typeof parsed.schema_version !== 'number') return invalid('invalid_shape')

  const languageConfig = parsed.language_config
  if (!isPlainObject(languageConfig)) return invalid('invalid_shape')
  const target = languageConfig.target_language
  if (!isPlainObject(target)) return invalid('invalid_shape')
  const code = target.code
  if (typeof code !== 'string' || code.trim() === '') return invalid('invalid_shape')
  if (code !== options.langCode) {
    return { outcome: 'language_mismatch', memory: null, diagnostics: [{ code: 'language_mismatch' }] }
  }

  const loaded = loadMemory(raw, buildContext(options))
  const fatal = loaded.diagnostics.find((diagnostic) => FATAL_CODES.has(diagnostic.code))
  if (fatal !== undefined) {
    return {
      outcome: fatal.code === 'language_mismatch' ? 'language_mismatch' : 'invalid',
      memory: null,
      diagnostics: loaded.diagnostics,
    }
  }

  const repaired = loaded.diagnostics.some((diagnostic) => REPAIR_CODES.has(diagnostic.code))
  return {
    outcome: repaired ? 'repaired' : 'valid',
    memory: loaded.memory,
    diagnostics: loaded.diagnostics,
  }
}
