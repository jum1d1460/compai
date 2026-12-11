import { LLMError, type LLMErrorCode } from '../types/llm'

export type LLMAction = 'settings' | 'retry' | 'retry-or-settings'

export function isRetryableLLMError(error: LLMError): boolean {
  if (error.code === 'AUTH_ERROR') return false
  if (error.code === 'RATE_LIMIT') return true
  if (error.code === 'TIMEOUT_ERROR') return true
  if (error.code === 'INVALID_LLM_JSON') return true
  const status = error.httpStatus
  if (status === undefined) return true
  if (status >= 500) return true
  if (status === 408 || status === 429) return true
  return false
}

export function llmErrorAction(error: LLMError): LLMAction {
  if (error.code === 'AUTH_ERROR') return 'settings'
  if (isRetryableLLMError(error)) return 'retry'
  return 'retry-or-settings'
}

export function isKnownLLMError(value: unknown): value is LLMError {
  return value instanceof LLMError
}

export function errorCodeKey(code: LLMErrorCode): string {
  return `llm.errors.${code === 'AUTH_ERROR' ? 'auth' : code === 'RATE_LIMIT' ? 'rateLimit' : code === 'NETWORK_ERROR' ? 'network' : code === 'TIMEOUT_ERROR' ? 'timeout' : 'invalidJson'}`
}
