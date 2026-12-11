import { describe, expect, it } from 'vitest'
import { isRetryableLLMError, llmErrorAction } from '../services/llmRetry'
import { LLMError } from '../types/llm'

function error(
  code: ConstructorParameters<typeof LLMError>[0]['code'],
  httpStatus?: number,
): LLMError {
  const key =
    code === 'AUTH_ERROR'
      ? 'llm.errors.auth'
      : code === 'RATE_LIMIT'
        ? 'llm.errors.rateLimit'
        : code === 'NETWORK_ERROR'
          ? 'llm.errors.network'
          : code === 'TIMEOUT_ERROR'
            ? 'llm.errors.timeout'
            : 'llm.errors.invalidJson'
  return new LLMError(
    httpStatus === undefined ? { code, i18nKey: key } : { code, i18nKey: key, httpStatus },
  )
}

describe('llmRetry', () => {
  it('routes auth errors to Settings without retry', () => {
    const auth = error('AUTH_ERROR', 401)
    expect(isRetryableLLMError(auth)).toBe(false)
    expect(llmErrorAction(auth)).toBe('settings')
  })

  it('retries rate limits, timeouts, and invalid JSON', () => {
    for (const item of [error('RATE_LIMIT', 429), error('TIMEOUT_ERROR', 504), error('INVALID_LLM_JSON')]) {
      expect(isRetryableLLMError(item)).toBe(true)
      expect(llmErrorAction(item)).toBe('retry')
    }
  })

  it('does not retry a 400/404 network-class failure', () => {
    for (const status of [400, 404]) {
      const item = error('NETWORK_ERROR', status)
      expect(isRetryableLLMError(item)).toBe(false)
      expect(llmErrorAction(item)).toBe('retry-or-settings')
    }
  })

  it('retries transport and server failures', () => {
    for (const item of [error('NETWORK_ERROR'), error('NETWORK_ERROR', 500)]) {
      expect(isRetryableLLMError(item)).toBe(true)
      expect(llmErrorAction(item)).toBe('retry')
    }
  })
})
