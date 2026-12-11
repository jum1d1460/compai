import { afterEach, describe, expect, it, vi } from 'vitest'
import { createLLMClient, testLLMConnection } from '../services/llmClient'
import { LLMError, type LLMClient, type LLMClientConfig } from '../types/llm'

const config: LLMClientConfig = {
  baseUrl: 'https://api.example.com/v1',
  apiKey: '',
  model: 'test-model',
  timeoutMs: 1000,
}

function response(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LLMClient.probe', () => {
  it('sends one capped ping and resolves on a normal response', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(response(200, { choices: [{ message: { content: 'pong' } }] }))
    const client = createLLMClient(config, { fetchImpl: fetchMock })

    await expect(client.probe()).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>
    expect(body).toMatchObject({
      model: 'test-model',
      messages: [{ role: 'user', content: 'ping' }],
      max_tokens: 5,
      stream: false,
    })
  })

  it('accepts truncated content, null content, and content parts', async () => {
    for (const body of [
      { choices: [{ finish_reason: 'length', message: { content: null } }] },
      { choices: [{ finish_reason: 'length', message: { content: '' } }] },
      { choices: [{ message: { content: [{ type: 'text', text: 'pong' }] } }] },
    ]) {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response(200, body))
      const client = createLLMClient(config, { fetchImpl: fetchMock })
      await expect(client.probe()).resolves.toBeUndefined()
    }
  })

  it('retries once without max_tokens after HTTP 400', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(400, { error: 'max_tokens unsupported' }))
      .mockResolvedValueOnce(response(200, { choices: [{ message: { content: 'pong' } }] }))
    const client = createLLMClient(config, { fetchImpl: fetchMock })

    await expect(client.probe()).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const first = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<string, unknown>
    const second = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as Record<string, unknown>
    expect(first.max_tokens).toBe(5)
    expect(second).not.toHaveProperty('max_tokens')
  })

  it('rejects when the fallback also fails', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(400, { error: 'nope' }))
      .mockResolvedValueOnce(response(500, { error: 'still nope' }))
    const client = createLLMClient(config, { fetchImpl: fetchMock })

    await expect(client.probe()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('rejects invalid maxTokens before calling the transport', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    const client = createLLMClient(config, { fetchImpl: fetchMock })

    await expect(
      client.complete({ messages: [{ role: 'user', content: 'hi' }], maxTokens: 0 }),
    ).rejects.toThrow('invalid_llm_request')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('testLLMConnection', () => {
  it('returns a resolved result through the injected factory', async () => {
    const probe = vi.fn(async () => undefined)
    const createClient = vi.fn(
      (): LLMClient =>
        ({
          config,
          complete: async () => ({ content: '' }),
          completeJSON: async () => {
            throw new LLMError({ code: 'INVALID_LLM_JSON', i18nKey: 'llm.errors.invalidJson' })
          },
          probe,
        }) as LLMClient,
    )

    await expect(testLLMConnection(config, { createClient })).resolves.toEqual({
      ok: true,
      data: undefined,
    })
    expect(createClient).toHaveBeenCalledWith(config, expect.anything())
    expect(probe).toHaveBeenCalledTimes(1)
  })

  it('returns the typed error when the probe fails', async () => {
    const error = new LLMError({ code: 'AUTH_ERROR', i18nKey: 'llm.errors.auth', httpStatus: 401 })
    const createClient = vi.fn(
      (): LLMClient =>
        ({
          config,
          complete: async () => ({ content: '' }),
          completeJSON: async () => {
            throw error
          },
          probe: async () => {
            throw error
          },
        }) as LLMClient,
    )

    const result = await testLLMConnection(config, { createClient })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.i18nKey).toBe('llm.errors.auth')
  })
})
