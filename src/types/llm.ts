import { ERROR_CATEGORIES, type ErrorCategory } from './memory'

export type LLMErrorCode =
  | 'AUTH_ERROR'
  | 'RATE_LIMIT'
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'INVALID_LLM_JSON'

export type LLMErrorI18nKey =
  | 'llm.errors.auth'
  | 'llm.errors.rateLimit'
  | 'llm.errors.network'
  | 'llm.errors.timeout'
  | 'llm.errors.invalidJson'

export interface LLMClientConfig {
  readonly baseUrl: string
  readonly apiKey: string
  readonly model: string
  readonly timeoutMs: number
}

export type LLMConfig = LLMClientConfig

export interface LLMClientDeps {
  readonly fetchImpl?: typeof fetch
}

export type LLMRole = 'system' | 'user' | 'assistant'

export interface LLMMessage {
  readonly role: LLMRole
  readonly content: string
}

export type ChatMessage = LLMMessage

export interface LLMRequest {
  readonly messages: readonly LLMMessage[]
  readonly maxTokens?: number
}

export interface LLMResponse {
  readonly content: string
}

export interface LLMClient {
  readonly config: LLMClientConfig
  complete(request: LLMRequest): Promise<LLMResponse>
  completeJSON<T>(
    request: LLMRequest,
    validate: (value: unknown) => value is T,
  ): Promise<T>
  probe(): Promise<void>
}

export interface LLMErrorInfo {
  readonly code: LLMErrorCode
  readonly i18nKey: LLMErrorI18nKey
  readonly httpStatus?: number
}

export type LLMClientResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: LLMErrorInfo }

export class LLMError extends Error implements LLMErrorInfo {
  readonly code: LLMErrorCode
  readonly i18nKey: LLMErrorI18nKey
  readonly httpStatus?: number

  constructor(info: LLMErrorInfo) {
    super(info.i18nKey)
    this.name = 'LLMError'
    this.code = info.code
    this.i18nKey = info.i18nKey
    this.httpStatus = info.httpStatus
  }
}

export type CorrectionTier = 'grammar' | 'naturalness' | 'domain_precision'

export interface Correction {
  readonly original: string
  readonly corrected: string
  readonly tier: CorrectionTier
  readonly explanation: string
  readonly explanation_locale?: string
}

export interface NewErrorSuggestion {
  readonly category: ErrorCategory
  readonly pattern: string
  readonly correction: string
}

export interface CollocationSuggestion {
  readonly expression: string
  readonly meaning: string
}

export interface MemoryUpdates {
  readonly new_errors: readonly NewErrorSuggestion[]
  readonly suggested_collocations: readonly CollocationSuggestion[]
}

export interface WrittenStudioResponse {
  readonly reply: string
  readonly corrections: readonly Correction[]
  readonly memory_updates: MemoryUpdates
}

export type StudioTurnResponse = WrittenStudioResponse

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

const CORRECTION_TIERS: readonly CorrectionTier[] = ['grammar', 'naturalness', 'domain_precision']

function isCorrectionTier(value: unknown): value is CorrectionTier {
  return typeof value === 'string' && (CORRECTION_TIERS as readonly string[]).includes(value)
}

function isErrorCategory(value: unknown): value is ErrorCategory {
  return typeof value === 'string' && (ERROR_CATEGORIES as readonly string[]).includes(value)
}

function isCorrection(value: unknown): value is Correction {
  if (!isPlainObject(value)) return false
  return (
    isNonEmptyString(value.original) &&
    isNonEmptyString(value.corrected) &&
    isNonEmptyString(value.explanation) &&
    isCorrectionTier(value.tier)
  )
}

function isNewErrorSuggestion(value: unknown): value is NewErrorSuggestion {
  if (!isPlainObject(value)) return false
  return (
    isErrorCategory(value.category) &&
    isNonEmptyString(value.pattern) &&
    isNonEmptyString(value.correction)
  )
}

function isCollocationSuggestion(value: unknown): value is CollocationSuggestion {
  if (!isPlainObject(value)) return false
  return isNonEmptyString(value.expression) && isNonEmptyString(value.meaning)
}

export function isMemoryUpdates(value: unknown): value is MemoryUpdates {
  if (!isPlainObject(value)) return false
  const updates = value
  if (!Array.isArray(updates.new_errors) || !updates.new_errors.every(isNewErrorSuggestion)) {
    return false
  }
  if (
    !Array.isArray(updates.suggested_collocations) ||
    !updates.suggested_collocations.every(isCollocationSuggestion)
  ) {
    return false
  }
  return true
}

export function isWrittenStudioResponse(value: unknown): value is WrittenStudioResponse {
  if (!isPlainObject(value)) return false
  if (!isNonEmptyString(value.reply)) return false
  if (!Array.isArray(value.corrections) || !value.corrections.every(isCorrection)) return false
  if (!isMemoryUpdates(value.memory_updates)) return false
  return true
}
