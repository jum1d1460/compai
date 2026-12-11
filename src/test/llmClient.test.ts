import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CHAT_COMPLETIONS_PATH,
  createLLMClient,
  normalizeChatEndpoint,
  settle,
} from '../services/llmClient'
import {
  LLMError,
  isWrittenStudioResponse,
  type LLMClientConfig,
  type LLMErrorCode,
  type LLMMessage,
} from '../types/llm'

describe('normalizeChatEndpoint', () => {
  it('exposes the chat completions path', () => {
    expect(CHAT_COMPLETIONS_PATH).toBe('/chat/completions')
  })

  it.each([
    ['no trailing slash', 'https://api.example.com/v1', 'https://api.example.com/v1/chat/completions'],
    ['one trailing slash', 'https://api.example.com/v1/', 'https://api.example.com/v1/chat/completions'],
    ['many trailing slashes', 'https://api.example.com/v1///', 'https://api.example.com/v1/chat/completions'],
    ['surrounding whitespace', '  https://api.example.com/v1  ', 'https://api.example.com/v1/chat/completions'],
    [
      'already the full path',
      'https://api.example.com/v1/chat/completions',
      'https://api.example.com/v1/chat/completions',
    ],
    [
      'full path plus trailing slashes',
      'https://api.example.com/v1/chat/completions///',
      'https://api.example.com/v1/chat/completions',
    ],
  ])('normalizes %s', (_label, input, expected) => {
    expect(normalizeChatEndpoint(input)).toBe(expected)
  })

  it('appends exactly one suffix for every trailing-slash shape', () => {
    for (const suffix of ['', '/', '///']) {
      const normalized = normalizeChatEndpoint(`https://api.example.com/v1${suffix}`)
      expect(normalized.endsWith('/chat/completions')).toBe(true)
      expect(normalized.match(/\/chat\/completions/g)).toHaveLength(1)
    }
  })
})

const validConfig: LLMClientConfig = {
  baseUrl: 'https://api.example.com/v1',
  apiKey: 'sk-test-secret',
  model: 'test-model',
  timeoutMs: 5000,
}

interface StubInit {
  readonly status: number
  readonly body?: unknown
  readonly json?: () => Promise<unknown>
}

function stubResponse(init: StubInit): Response {
  const ok = init.status >= 200 && init.status < 300
  return {
    ok,
    status: init.status,
    json: init.json ?? (() => Promise.resolve(init.body)),
  } as unknown as Response
}

const successBody = (content: string): unknown => ({
  choices: [{ message: { content } }],
})

const messages: readonly LLMMessage[] = [{ role: 'user', content: 'Hallo' }]

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createLLMClient — configuration validation', () => {
  it.each([
    ['non-string baseUrl', { baseUrl: 42 }],
    ['blank baseUrl', { baseUrl: '   ' }],
    ['empty baseUrl', { baseUrl: '' }],
    ['non-string model', { model: 42 }],
    ['blank model', { model: '   ' }],
    ['empty model', { model: '' }],
    ['non-string apiKey', { apiKey: 42 }],
    ['missing apiKey', { apiKey: undefined }],
    ['zero timeout', { timeoutMs: 0 }],
    ['negative timeout', { timeoutMs: -1 }],
    ['NaN timeout', { timeoutMs: Number.NaN }],
    ['infinite timeout', { timeoutMs: Number.POSITIVE_INFINITY }],
    ['string timeout', { timeoutMs: '5000' }],
  ] as ReadonlyArray<readonly [string, Record<string, unknown>]>)(
    'rejects a %s before any transport call',
    (_label, overrides) => {
      const fetchMock = vi.fn<typeof fetch>()
      const config = { ...validConfig, ...overrides } as unknown as LLMClientConfig
      let caught: unknown
      try {
        createLLMClient(config, { fetchImpl: fetchMock })
      } catch (error) {
        caught = error
      }
      expect(caught).toBeInstanceOf(TypeError)
      expect((caught as Error).message).toContain('invalid_llm_config')
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('accepts an empty apiKey and exposes a stateless client', () => {
    const client = createLLMClient(
      { ...validConfig, apiKey: '' },
      { fetchImpl: vi.fn<typeof fetch>() },
    )
    expect(client.config.apiKey).toBe('')
    expect(typeof client.complete).toBe('function')
    expect(typeof client.completeJSON).toBe('function')
  })

  it('returns the config for inspection without mutating the caller object', () => {
    const config: LLMClientConfig = { ...validConfig }
    const client = createLLMClient(config, { fetchImpl: vi.fn<typeof fetch>() })
    expect(client.config).toEqual(validConfig)
    expect(config).toEqual(validConfig)
    expect(Object.isFrozen(client.config)).toBe(true)
  })
})

describe('createLLMClient — request shape', () => {
  it('sends exactly one POST with the configured model and forwarded messages', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })

    await client.complete({ messages })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://api.example.com/v1/chat/completions')
    expect(init?.method).toBe('POST')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(String(init?.body))).toEqual({
      model: validConfig.model,
      messages,
      stream: false,
    })
  })

  it('always sends Content-Type and the bearer header for a non-empty key', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })

    await client.complete({ messages })

    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers.Authorization).toBe('Bearer sk-test-secret')
  })

  it('omits Authorization for an empty key', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    const client = createLLMClient({ ...validConfig, apiKey: '' }, { fetchImpl: fetchMock })

    await client.complete({ messages })

    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers).not.toHaveProperty('Authorization')
  })

  it('uses one transport call per invocation', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })

    await client.complete({ messages })
    await client.complete({ messages })

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('falls back to the global fetch when no transport is injected', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    vi.stubGlobal('fetch', fetchMock)
    const client = createLLMClient(validConfig)

    await client.complete({ messages })

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('createLLMClient — assistant content extraction', () => {
  const completeWith = async (body: unknown) => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(stubResponse({ status: 200, body }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })
    return client.complete({ messages })
  }

  it('resolves the assistant content string', async () => {
    await expect(completeWith(successBody('Hola'))).resolves.toEqual({ content: 'Hola' })
  })

  it('accepts an empty assistant content string', async () => {
    await expect(completeWith(successBody(''))).resolves.toEqual({ content: '' })
  })

  it.each([
    ['null payload', null],
    ['array payload', []],
    ['string payload', 'nope'],
    ['missing choices', {}],
    ['non-array choices', { choices: 'nope' }],
    ['empty choices', { choices: [] }],
    ['non-object choice', { choices: ['nope'] }],
    ['missing message', { choices: [{}] }],
    ['non-object message', { choices: [{ message: 'nope' }] }],
    ['non-string content', { choices: [{ message: { content: 42 } }] }],
  ])('rejects a %s with INVALID_LLM_JSON', async (_label, body) => {
    const error = await completeWith(body).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({
      code: 'INVALID_LLM_JSON',
      i18nKey: 'llm.errors.invalidJson',
    })
  })

  it('reads the response body exactly once', async () => {
    const json = vi.fn(() => Promise.resolve(successBody('Hola')))
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, json }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })

    await client.complete({ messages })

    expect(json).toHaveBeenCalledTimes(1)
  })
})

describe('createLLMClient — completeJSON extraction', () => {
  const permissive = (value: unknown): value is unknown => {
    void value
    return true
  }

  const completeJsonWith = async (content: string) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, body: successBody(content) }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })
    return client.completeJSON({ messages }, permissive)
  }

  it.each([
    ['bare object', '{"a":1}', { a: 1 }],
    ['json-tagged fence', '```json\n{"a":1}\n```', { a: 1 }],
    ['untagged fence', '```\n{"a":1}\n```', { a: 1 }],
    ['prose around a fence', 'Here you go:\n```json\n{"a":1}\n```\nDone.', { a: 1 }],
    [
      'first empty fence then non-empty',
      '```json\n\n```\n```json\n{"a":1}\n```',
      { a: 1 },
    ],
    [
      'multiple non-empty fences',
      '```\n{"a":1}\n```\n```\n{"b":2}\n```',
      { a: 1 },
    ],
  ])('extracts %s', async (_label, content, expected) => {
    await expect(completeJsonWith(content)).resolves.toEqual(expected)
  })

  it.each([
    ['empty content', ''],
    ['whitespace content', '   '],
    ['unclosed fence with prose', 'Here:\n```json\n{"a":1}'],
    ['tilde fence', '~~~json\n{"a":1}\n~~~'],
    ['non-JSON text', 'not json at all'],
    ['empty fence only', '```json\n\n```'],
  ])('rejects %s with INVALID_LLM_JSON', async (_label, content) => {
    const error = await completeJsonWith(content).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({
      code: 'INVALID_LLM_JSON',
      i18nKey: 'llm.errors.invalidJson',
    })
  })

  it('returns non-object JSON for the guard to decide', async () => {
    await expect(completeJsonWith('null')).resolves.toBeNull()
    await expect(completeJsonWith('[1,2]')).resolves.toEqual([1, 2])
  })
})

describe('createLLMClient — completeJSON guard integration', () => {
  const validStudio = {
    reply: 'Hallo!',
    corrections: [],
    memory_updates: { new_errors: [], suggested_collocations: [] },
  }

  const guarded = async (
    content: string,
    validate: (value: unknown) => value is unknown = isWrittenStudioResponse,
  ) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, body: successBody(content) }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })
    return { result: client.completeJSON({ messages }, validate), fetchMock }
  }

  it('resolves a bare valid studio response', async () => {
    const { result } = await guarded(JSON.stringify(validStudio))
    await expect(result).resolves.toEqual(validStudio)
  })

  it('resolves a fenced valid studio response', async () => {
    const { result } = await guarded(`\`\`\`json\n${JSON.stringify(validStudio)}\n\`\`\``)
    await expect(result).resolves.toEqual(validStudio)
  })

  it('rejects valid JSON that fails the schema guard', async () => {
    const { result } = await guarded(JSON.stringify({ ...validStudio, reply: '   ' }))
    await expect(result).rejects.toMatchObject({
      code: 'INVALID_LLM_JSON',
      i18nKey: 'llm.errors.invalidJson',
    })
  })

  it('rejects a guard that throws without attaching its message or parsed value', async () => {
    const throwing = (value: unknown): value is unknown => {
      void value
      throw new Error('guard boom')
    }
    const { result } = await guarded(JSON.stringify(validStudio), throwing)
    const error = await result.catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({
      code: 'INVALID_LLM_JSON',
      i18nKey: 'llm.errors.invalidJson',
    })
    expect(String(error)).not.toContain('guard boom')
    expect(String(error)).not.toContain(validStudio.reply)
  })

  it('calls complete exactly once per completeJSON', async () => {
    const { result, fetchMock } = await guarded(JSON.stringify(validStudio))
    await result
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('settle and statelessness', () => {
  it('wraps a success in the ok variant', async () => {
    await expect(settle(async () => 42)).resolves.toEqual({ ok: true, data: 42 })
  })

  it('wraps an LLMError in the failure variant and preserves its fields', async () => {
    const error = new LLMError({
      code: 'RATE_LIMIT',
      i18nKey: 'llm.errors.rateLimit',
      httpStatus: 429,
    })
    const result = await settle(async () => {
      throw error
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.code).toBe('RATE_LIMIT')
      expect(result.error.i18nKey).toBe('llm.errors.rateLimit')
      expect(result.error.httpStatus).toBe(429)
    }
  })

  it('re-throws a non-LLMError', async () => {
    await expect(
      settle(async () => {
        throw new TypeError('programming boom')
      }),
    ).rejects.toThrow('programming boom')
  })

  it('keeps sequential calls independent', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(stubResponse({ status: 200, body: successBody('first') }))
      .mockResolvedValueOnce(stubResponse({ status: 200, body: successBody('second') }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })

    const first = await settle(() =>
      client.complete({ messages: [{ role: 'user', content: 'one' }] }),
    )
    const second = await settle(() =>
      client.complete({ messages: [{ role: 'user', content: 'two' }] }),
    )

    expect(first).toEqual({ ok: true, data: { content: 'first' } })
    expect(second).toEqual({ ok: true, data: { content: 'second' } })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const firstBody = String(fetchMock.mock.calls[0]?.[1]?.body)
    const secondBody = String(fetchMock.mock.calls[1]?.[1]?.body)
    expect(firstBody).not.toBe(secondBody)
    expect(firstBody).toContain('"one"')
    expect(secondBody).toContain('"two"')
  })

  it('does not mutate the caller config', async () => {
    const config: LLMClientConfig = { ...validConfig }
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    const client = createLLMClient(config, { fetchImpl: fetchMock })

    await settle(() => client.complete({ messages }))

    expect(config).toEqual(validConfig)
  })
})

describe('createLLMClient — timeout', () => {  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function pendingFetch(): {
    fetchMock: ReturnType<typeof vi.fn<typeof fetch>>
    capturedSignal: () => AbortSignal | undefined
  } {
    let signal: AbortSignal | undefined
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((_url, init) => {
      signal = init?.signal ?? undefined
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('Aborted')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })
    return { fetchMock, capturedSignal: () => signal }
  }

  it('aborts the request and rejects TIMEOUT_ERROR when the clock reaches timeoutMs', async () => {
    const { fetchMock, capturedSignal } = pendingFetch()
    const client = createLLMClient(
      { ...validConfig, timeoutMs: 100 },
      { fetchImpl: fetchMock },
    )

    const settled = client.complete({ messages }).catch((caught: unknown) => caught)
    await vi.advanceTimersByTimeAsync(100)
    const error = await settled

    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code: 'TIMEOUT_ERROR', i18nKey: 'llm.errors.timeout' })
    expect(capturedSignal()?.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('clears the timer after success and after an HTTP failure', async () => {
    const successFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, body: successBody('Hola') }))
    await createLLMClient(
      { ...validConfig, timeoutMs: 100 },
      { fetchImpl: successFetch },
    ).complete({ messages })
    expect(vi.getTimerCount()).toBe(0)

    const failureFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 401, body: {} }))
    await createLLMClient(
      { ...validConfig, timeoutMs: 100 },
      { fetchImpl: failureFetch },
    )
      .complete({ messages })
      .catch(() => undefined)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('times out a stalled response body read', async () => {
    const json = () => new Promise<unknown>(() => undefined)
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, json }))
    const client = createLLMClient(
      { ...validConfig, timeoutMs: 50 },
      { fetchImpl: fetchMock },
    )

    const settled = client.complete({ messages }).catch((caught: unknown) => caught)
    await vi.advanceTimersByTimeAsync(50)
    const error = await settled

    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code: 'TIMEOUT_ERROR', i18nKey: 'llm.errors.timeout' })
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('createLLMClient — HTTP status mapping', () => {
  const errorFor = async (status: number) => {
    const json = vi.fn(() => Promise.resolve(successBody('PROVIDER_BODY_MARKER')))
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status, json }))
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })
    const error = await client.complete({ messages }).catch((caught: unknown) => caught)
    return { error, json }
  }

  it.each([
    [401, 'AUTH_ERROR', 'llm.errors.auth'],
    [403, 'AUTH_ERROR', 'llm.errors.auth'],
    [429, 'RATE_LIMIT', 'llm.errors.rateLimit'],
    [408, 'TIMEOUT_ERROR', 'llm.errors.timeout'],
    [504, 'TIMEOUT_ERROR', 'llm.errors.timeout'],
    [400, 'NETWORK_ERROR', 'llm.errors.network'],
    [404, 'NETWORK_ERROR', 'llm.errors.network'],
    [500, 'NETWORK_ERROR', 'llm.errors.network'],
  ])('maps %i to %s with %s', async (status, code, i18nKey) => {
    const { error, json } = await errorFor(status)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code, i18nKey, httpStatus: status })
    expect((error as Error).message).toBe(i18nKey)
    expect(json).not.toHaveBeenCalled()
  })
})

describe('createLLMClient — transport, abort and decode mapping', () => {
  const errorFrom = async (fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) => {
    const client = createLLMClient(validConfig, { fetchImpl: fetchMock })
    return client.complete({ messages }).catch((caught: unknown) => caught)
  }

  it('maps a transport rejection to NETWORK_ERROR without a status', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new Error('network down'))
    const error = await errorFrom(fetchMock)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' })
    expect((error as LLMError).httpStatus).toBeUndefined()
  })

  it('maps a synchronous TypeError from fetch to NETWORK_ERROR', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => {
      throw new TypeError('bad headers')
    })
    const error = await errorFrom(fetchMock)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' })
  })

  it('maps a foreign AbortError to NETWORK_ERROR rather than a timeout', async () => {
    const abortError = new Error('Aborted')
    abortError.name = 'AbortError'
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(abortError)
    const error = await errorFrom(fetchMock)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' })
  })

  it('maps a body decode failure to INVALID_LLM_JSON', async () => {
    const json = () => Promise.reject(new SyntaxError('bad body'))
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status: 200, json }))
    const error = await errorFrom(fetchMock)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({
      code: 'INVALID_LLM_JSON',
      i18nKey: 'llm.errors.invalidJson',
    })
    expect((error as LLMError).httpStatus).toBeUndefined()
  })

  it('wraps a missing global fetch instead of leaking a raw TypeError', async () => {
    vi.stubGlobal('fetch', undefined)
    const client = createLLMClient(validConfig)
    const error = await client.complete({ messages }).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LLMError)
    expect(error).toMatchObject({ code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' })
  })
})

describe('createLLMClient — typed error and no-leak contract', () => {
  const API_KEY = 'sk-test-secret'
  const MARKER = 'PROVIDER_BODY_MARKER'

  const withResponse = (status: number, json: () => Promise<unknown>) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(stubResponse({ status, json }))
    return createLLMClient(validConfig, { fetchImpl: fetchMock })
  }

  const failingJson = () => Promise.resolve({ error: MARKER })

  const cases: ReadonlyArray<{
    readonly name: string
    readonly code: LLMErrorCode
    readonly status?: number
    readonly run: () => Promise<unknown>
  }> = [
    {
      name: '401 auth failure',
      code: 'AUTH_ERROR',
      status: 401,
      run: () => withResponse(401, failingJson).complete({ messages }),
    },
    {
      name: '403 auth failure',
      code: 'AUTH_ERROR',
      status: 403,
      run: () => withResponse(403, failingJson).complete({ messages }),
    },
    {
      name: '429 rate limit',
      code: 'RATE_LIMIT',
      status: 429,
      run: () => withResponse(429, failingJson).complete({ messages }),
    },
    {
      name: '500 server failure',
      code: 'NETWORK_ERROR',
      status: 500,
      run: () => withResponse(500, failingJson).complete({ messages }),
    },
    {
      name: 'transport rejection',
      code: 'NETWORK_ERROR',
      run: () =>
        createLLMClient(validConfig, {
          fetchImpl: vi
            .fn<typeof fetch>()
            .mockRejectedValue(new Error(`${MARKER} ${API_KEY}`)),
        }).complete({ messages }),
    },
    {
      name: 'body decode failure',
      code: 'INVALID_LLM_JSON',
      run: () =>
        withResponse(200, () => Promise.reject(new SyntaxError(MARKER))).complete({
          messages,
        }),
    },
    {
      name: 'schema rejection',
      code: 'INVALID_LLM_JSON',
      run: () =>
        withResponse(200, () =>
          Promise.resolve(
            successBody(JSON.stringify({ reply: MARKER, corrections: 'bad', memory_updates: {} })),
          ),
        ).completeJSON({ messages }, isWrittenStudioResponse),
    },
    {
      name: 'throwing guard',
      code: 'INVALID_LLM_JSON',
      run: () =>
        withResponse(200, () =>
          Promise.resolve(
            successBody(
              '{"reply":"ok","corrections":[],"memory_updates":{"new_errors":[],"suggested_collocations":[]}}',
            ),
          ),
        ).completeJSON({ messages }, (value: unknown): value is unknown => {
          void value
          throw new Error(`${MARKER} ${API_KEY}`)
        }),
    },
    {
      name: 'timeout',
      code: 'TIMEOUT_ERROR',
      run: () =>
        createLLMClient(
          { ...validConfig, timeoutMs: 10 },
          {
            fetchImpl: vi.fn<typeof fetch>().mockImplementation(
              () => new Promise<Response>(() => undefined),
            ),
          },
        ).complete({ messages }),
    },
  ]

  it.each(cases)('keeps $name typed and leak-free', async ({ code, status, run }) => {
    const error = await run().catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(LLMError)
    const llmError = error as LLMError
    expect(llmError.code).toBe(code)
    expect(llmError.message).toBe(llmError.i18nKey)
    if (status === undefined) {
      expect(llmError.httpStatus).toBeUndefined()
    } else {
      expect(llmError.httpStatus).toBe(status)
    }
    for (const surface of [String(llmError), llmError.stack ?? '', JSON.stringify(llmError)]) {
      expect(surface).not.toContain(API_KEY)
      expect(surface).not.toContain(MARKER)
    }
    for (const [key, value] of Object.entries(llmError)) {
      expect(key).not.toContain(MARKER)
      expect(String(value)).not.toContain(API_KEY)
      expect(String(value)).not.toContain(MARKER)
    }
  })
})
