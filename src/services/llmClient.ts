import {
  LLMError,
  type LLMClient,
  type LLMClientConfig,
  type LLMClientDeps,
  type LLMClientResult,
  type LLMErrorCode,
  type LLMErrorI18nKey,
  type LLMMessage,
  type LLMRequest,
  type LLMResponse,
} from '../types/llm'

export const CHAT_COMPLETIONS_PATH = '/chat/completions'

export const ERROR_I18N_KEYS: Readonly<Record<LLMErrorCode, LLMErrorI18nKey>> = Object.freeze({
  AUTH_ERROR: 'llm.errors.auth',
  RATE_LIMIT: 'llm.errors.rateLimit',
  NETWORK_ERROR: 'llm.errors.network',
  TIMEOUT_ERROR: 'llm.errors.timeout',
  INVALID_LLM_JSON: 'llm.errors.invalidJson',
})

function createLLMError(code: LLMErrorCode, httpStatus?: number): LLMError {
  const i18nKey = ERROR_I18N_KEYS[code]
  return new LLMError(
    httpStatus === undefined ? { code, i18nKey } : { code, i18nKey, httpStatus },
  )
}

export function normalizeChatEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim()
  const withoutTrailingSlashes = trimmed.replace(/\/+$/, '')
  if (withoutTrailingSlashes.endsWith(CHAT_COMPLETIONS_PATH)) return withoutTrailingSlashes
  return `${withoutTrailingSlashes}${CHAT_COMPLETIONS_PATH}`
}

function invalidConfig(field: string): TypeError {
  return new TypeError(`invalid_llm_config: ${field} is not valid`)
}

function assertValidConfig(config: LLMClientConfig): void {
  if (typeof config.baseUrl !== 'string' || config.baseUrl.trim() === '') {
    throw invalidConfig('baseUrl')
  }
  if (typeof config.apiKey !== 'string') {
    throw invalidConfig('apiKey')
  }
  if (typeof config.model !== 'string' || config.model.trim() === '') {
    throw invalidConfig('model')
  }
  if (
    typeof config.timeoutMs !== 'number' ||
    !Number.isFinite(config.timeoutMs) ||
    config.timeoutMs <= 0
  ) {
    throw invalidConfig('timeoutMs')
  }
}

function buildHeaders(config: LLMClientConfig): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey !== '') headers.Authorization = `Bearer ${config.apiKey}`
  return headers
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function invalidJsonError(): LLMError {
  return createLLMError('INVALID_LLM_JSON')
}

function timeoutError(): LLMError {
  return createLLMError('TIMEOUT_ERROR')
}

function mapHttpStatus(status: number): LLMError {
  if (status === 401 || status === 403) return createLLMError('AUTH_ERROR', status)
  if (status === 429) return createLLMError('RATE_LIMIT', status)
  if (status === 408 || status === 504) return createLLMError('TIMEOUT_ERROR', status)
  return createLLMError('NETWORK_ERROR', status)
}

function extractAssistantContent(payload: unknown): string {
  if (!isPlainObject(payload)) throw invalidJsonError()
  const choices = payload.choices
  if (!Array.isArray(choices) || choices.length === 0) throw invalidJsonError()
  const first = choices[0]
  if (!isPlainObject(first)) throw invalidJsonError()
  const message = first.message
  if (!isPlainObject(message)) throw invalidJsonError()
  const content = message.content
  if (typeof content !== 'string') throw invalidJsonError()
  return content
}

function extractFencedBlock(content: string): string | null {
  const lines = content.split('\n')
  let index = 0
  while (index < lines.length) {
    const opener = lines[index]?.match(/^\s*(`{3,})([^\s`]*)\s*$/)
    if (opener !== undefined && opener !== null) {
      const fence = opener[1] ?? ''
      const body: string[] = []
      let cursor = index + 1
      let closed = false
      while (cursor < lines.length) {
        const closer = lines[cursor]?.match(/^\s*(`{3,})\s*$/)
        if (closer !== undefined && closer !== null && (closer[1] ?? '').length >= fence.length) {
          closed = true
          break
        }
        body.push(lines[cursor] ?? '')
        cursor += 1
      }
      if (closed) {
        const fenced = body.join('\n').trim()
        if (fenced !== '') return fenced
        index = cursor + 1
        continue
      }
    }
    index += 1
  }
  return null
}

function extractJsonPayload(content: string): unknown {
  if (content.trim() === '') throw invalidJsonError()
  const fenced = extractFencedBlock(content)
  const candidate = fenced ?? content.trim()
  try {
    const parsed: unknown = JSON.parse(candidate)
    return parsed
  } catch {
    throw invalidJsonError()
  }
}

function assertValidMaxTokens(value: number | undefined): void {
  if (
    value !== undefined &&
    (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value <= 0)
  ) {
    throw new TypeError('invalid_llm_request: maxTokens is not valid')
  }
}

function assertProbePayload(payload: unknown): void {
  if (!isPlainObject(payload)) throw invalidJsonError()
  if (!Array.isArray(payload.choices) || payload.choices.length === 0) throw invalidJsonError()
}

export function createLLMClient(config: LLMClientConfig, deps: LLMClientDeps = {}): LLMClient {
  assertValidConfig(config)
  const frozenConfig: LLMClientConfig = Object.freeze({ ...config })

  const send = async (request: LLMRequest): Promise<unknown> => {
    assertValidMaxTokens(request.maxTokens)
    const fetchImpl = deps.fetchImpl ?? globalThis.fetch
    const controller = new AbortController()
    let timedOut = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        timedOut = true
        controller.abort()
        reject(timeoutError())
      }, frozenConfig.timeoutMs)
    })

    try {
      const body: Record<string, unknown> = {
        model: frozenConfig.model,
        messages: request.messages,
        stream: false,
      }
      if (request.maxTokens !== undefined) body.max_tokens = request.maxTokens
      const response = await Promise.race([
        fetchImpl(normalizeChatEndpoint(frozenConfig.baseUrl), {
          method: 'POST',
          headers: buildHeaders(frozenConfig),
          body: JSON.stringify(body),
          signal: controller.signal,
        }),
        timeout,
      ])
      if (!response.ok) throw mapHttpStatus(response.status)
      let payload: unknown
      try {
        payload = await Promise.race([response.json(), timeout])
      } catch (error) {
        if (timedOut) throw timeoutError()
        if (error instanceof LLMError) throw error
        throw invalidJsonError()
      }
      if (timedOut) throw timeoutError()
      return payload
    } catch (error) {
      if (timedOut) throw timeoutError()
      if (error instanceof LLMError) throw error
      throw createLLMError('NETWORK_ERROR')
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }
  }

  const complete = async (request: LLMRequest): Promise<LLMResponse> => {
    const payload = await send(request)
    return { content: extractAssistantContent(payload) }
  }

  const completeJSON = async <T,>(
    request: LLMRequest,
    validate: (value: unknown) => value is T,
  ): Promise<T> => {
    const { content } = await complete(request)
    const payload = extractJsonPayload(content)
    try {
      if (validate(payload)) return payload
    } catch {
      throw invalidJsonError()
    }
    throw invalidJsonError()
  }

  const probe = async (): Promise<void> => {
    const messages: readonly LLMMessage[] = [{ role: 'user', content: 'ping' }]
    try {
      const payload = await send({ messages, maxTokens: 5 })
      assertProbePayload(payload)
      return
    } catch (error) {
      if (error instanceof LLMError && error.httpStatus === 400) {
        const payload = await send({ messages })
        assertProbePayload(payload)
        return
      }
      throw error
    }
  }

  return { config: frozenConfig, complete, completeJSON, probe }
}

export interface LLMConnectionTestDeps extends LLMClientDeps {
  readonly createClient?: (config: LLMClientConfig, deps?: LLMClientDeps) => LLMClient
}

export async function testLLMConnection(
  config: LLMClientConfig,
  deps: LLMConnectionTestDeps = {},
): Promise<LLMClientResult<void>> {
  const factory = deps.createClient ?? createLLMClient
  const client = factory(config, deps)
  return settle(async () => {
    await client.probe()
  })
}

export async function settle<T>(
  operation: () => Promise<T>,
): Promise<LLMClientResult<T>> {
  try {
    return { ok: true, data: await operation() }
  } catch (error) {
    if (error instanceof LLMError) return { ok: false, error }
    throw error
  }
}
