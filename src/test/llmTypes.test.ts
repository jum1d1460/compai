import { describe, expect, expectTypeOf, it } from 'vitest'
import en from '../locales/en.json'
import es from '../locales/es.json'
import { ERROR_I18N_KEYS } from '../services/llmClient'
import { LOCALE_KEYS } from '../types/i18n'
import {
  LLMError,
  type ChatMessage,
  type LLMClientConfig,
  type LLMClientResult,
  type LLMConfig,
  type LLMErrorCode,
  type LLMErrorI18nKey,
  type LLMErrorInfo,
  type LLMMessage,
  type LLMResponse,
} from '../types/llm'

describe('LLM connection contracts', () => {
  it('keeps exactly the four readonly connection fields', () => {
    expectTypeOf<keyof LLMClientConfig>().toEqualTypeOf<
      'baseUrl' | 'apiKey' | 'model' | 'timeoutMs'
    >()
    const config: LLMClientConfig = {
      baseUrl: 'https://api.example.com/v1',
      apiKey: '',
      model: 'test-model',
      timeoutMs: 5000,
    }
    expect(Object.keys(config)).toHaveLength(4)
  })

  it('aliases the brief names to the canonical shapes both ways', () => {
    const canonical: LLMClientConfig = {
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-test',
      model: 'test-model',
      timeoutMs: 1000,
    }
    const brief: LLMConfig = canonical
    const backToCanonical: LLMClientConfig = brief
    expect(brief).toBe(canonical)
    expect(backToCanonical).toBe(canonical)

    const message: ChatMessage = { role: 'user', content: 'Hallo' }
    const canonicalMessage: LLMMessage = message
    const backToBrief: ChatMessage = canonicalMessage
    expect(backToBrief).toBe(message)
  })

  it('types the response content', () => {
    expectTypeOf<LLMResponse['content']>().toEqualTypeOf<string>()
    expectTypeOf<LLMMessage['role']>().toEqualTypeOf<'system' | 'user' | 'assistant'>()
  })

  it('discriminates the result union on ok', () => {
    const success: LLMClientResult<number> = { ok: true, data: 7 }
    if (success.ok) {
      expectTypeOf(success.data).toEqualTypeOf<number>()
      expect(success.data).toBe(7)
    } else {
      throw new Error('unreachable')
    }

    const failure: LLMClientResult<number> = {
      ok: false,
      error: { code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' },
    }
    if (failure.ok) {
      throw new Error('unreachable')
    }
    expectTypeOf(failure.error).toEqualTypeOf<LLMErrorInfo>()
    expect(failure.error.code).toBe('NETWORK_ERROR')
  })
})

describe('LLMError', () => {
  it('carries code, i18n key and status with the key as message', () => {
    const error = new LLMError({
      code: 'AUTH_ERROR',
      i18nKey: 'llm.errors.auth',
      httpStatus: 401,
    })

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('LLMError')
    expect(error.message).toBe('llm.errors.auth')
    expect(error.code).toBe('AUTH_ERROR')
    expect(error.i18nKey).toBe('llm.errors.auth')
    expect(error.httpStatus).toBe(401)
  })
})

describe('ERROR_I18N_KEYS', () => {
  it('maps exactly the five codes to their contractual keys', () => {
    expect(ERROR_I18N_KEYS).toEqual({
      AUTH_ERROR: 'llm.errors.auth',
      RATE_LIMIT: 'llm.errors.rateLimit',
      NETWORK_ERROR: 'llm.errors.network',
      TIMEOUT_ERROR: 'llm.errors.timeout',
      INVALID_LLM_JSON: 'llm.errors.invalidJson',
    })
    expectTypeOf<typeof ERROR_I18N_KEYS>().toEqualTypeOf<
      Readonly<Record<LLMErrorCode, LLMErrorI18nKey>>
    >()
    expect(Object.keys(ERROR_I18N_KEYS)).toHaveLength(5)
  })

  it('wires every code to one shipped key that exists in both dictionaries', () => {
    const leaf = (dictionary: unknown, key: string): unknown =>
      key
        .split('.')
        .reduce<unknown>(
          (node, segment) =>
            typeof node === 'object' && node !== null && !Array.isArray(node)
              ? (node as Record<string, unknown>)[segment]
              : undefined,
          dictionary,
        )

    for (const code of Object.keys(ERROR_I18N_KEYS) as LLMErrorCode[]) {
      const key = ERROR_I18N_KEYS[code]
      expect(LOCALE_KEYS.filter((candidate) => candidate === key)).toHaveLength(1)
      for (const dictionary of [es, en]) {
        const value = leaf(dictionary, key)
        expect(typeof value, key).toBe('string')
        expect((value as string).trim().length, key).toBeGreaterThan(0)
      }
    }
  })
})
