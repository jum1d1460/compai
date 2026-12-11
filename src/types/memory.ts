import type { Correction } from './llm'

export const SCHEMA_VERSION = 1

export type UILocale = 'es' | 'en'
export type Direction = 'ltr' | 'rtl'
export type Register = 'casual' | 'neutral' | 'formal'
export type Strictness = 'lenient' | 'balanced' | 'strict'
export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export type FocusArea =
  | 'pronunciation'
  | 'grammar'
  | 'vocabulary'
  | 'fluency'
  | 'register_formality'
  | 'writing'
export const ERROR_CATEGORIES = [
  'grammar',
  'lexis',
  'pronunciation',
  'register',
  'orthography',
  'pragmatics',
] as const
export type ErrorCategory = (typeof ERROR_CATEGORIES)[number]
export type ErrorStatus = 'active' | 'resolved'
export type CollocationStatus = 'learning' | 'mastered'
export type PresetSource = 'dedicated' | 'generic'

export interface LanguageRef {
  readonly code: string
  readonly label: string
  readonly direction: Direction
}

export interface LanguageConfig {
  readonly ui_locale: UILocale
  readonly native_language: LanguageRef
  readonly target_language: LanguageRef
}

export interface PedagogyConfig {
  readonly register: Register
  readonly domain_context: string
  readonly strictness: Strictness
}

export interface LearnerProfile {
  readonly current_level: CEFRLevel
  readonly target_level: CEFRLevel
  readonly focus_areas: readonly FocusArea[]
}

export interface ErrorLedgerEntry {
  readonly id: string
  readonly category: ErrorCategory
  readonly pattern: string
  readonly correction: string
  readonly occurrences: number
  readonly status: ErrorStatus
  readonly last_seen: string
}

export interface CollocationEntry {
  readonly id: string
  readonly expression: string
  readonly meaning: string
  readonly status: CollocationStatus
}

export type SessionRole = 'learner' | 'compa'

export interface SessionTurn {
  readonly id: string
  readonly role: SessionRole
  readonly content: string
  readonly corrections?: readonly Correction[]
}

export type SessionTurnInput = SessionTurn

export interface StudySession {
  readonly id: string
  readonly date: string
  readonly turns: readonly SessionTurn[]
}

export interface CompAIMemory {
  readonly schema_version: number
  readonly language_config: LanguageConfig
  readonly pedagogy_config: PedagogyConfig
  readonly learner_profile: LearnerProfile
  readonly error_ledger: readonly ErrorLedgerEntry[]
  readonly collocations: readonly CollocationEntry[]
  readonly sessions: readonly StudySession[]
}

export type ReasonCode =
  | 'empty_file'
  | 'invalid_json'
  | 'invalid_shape'
  | 'invalid_version'
  | 'unsupported_future_version'
  | 'language_mismatch'
  | 'repaired_field'
  | 'dropped_entries'
  | 'ui_locale_fallback'
  | 'generic_preset'
  | 'same_language_pair'
  | 'invalid_target_language_code'

export interface Diagnostic {
  readonly code: ReasonCode
  readonly field_path?: string
  readonly key?: string
  readonly file?: string
}

export type MemoryOrigin = 'stored' | 'factory'

export interface FactoryResult {
  readonly memory: CompAIMemory
  readonly preset_source: PresetSource
}

export interface LoadResult {
  readonly memory: CompAIMemory
  readonly origin: MemoryOrigin
  readonly diagnostics: readonly Diagnostic[]
}

export interface LoadContext {
  readonly activeTargetLanguage: string
  readonly fileName: string
  readonly uiLocale: UILocale
  readonly nativeLanguage: LanguageRef
  readonly label: string
  readonly direction: Direction
  readonly today: string
}
