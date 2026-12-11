import { describe, expect, it, vi } from 'vitest'
import { createDefaultMemory } from '../config/defaultMemory'
import {
  ERROR_I18N_KEYS,
  createLLMClient,
  normalizeChatEndpoint,
  settle,
} from '../services/llmClient'
import {
  buildVoiceBridgePrompt,
  buildWrittenStudioPrompt,
  selectActiveErrors,
} from '../services/promptBuilder'
import { loadMemory } from '../services/memoryValidator'
import { resolveUiLocale } from '../services/uiLocale'
import { LOCALE_KEYS } from '../types/i18n'
import {
  LLMError,
  isWrittenStudioResponse,
  type LLMClientConfig,
  type LLMMessage,
} from '../types/llm'
import type { LoadContext } from '../types/memory'
import snapshotSource from './__snapshots__/promptBuilder.test.ts.snap?raw'
import { captureRequest, createStubTransport } from './fixtures/llmHarness'
import { makeMemory } from './fixtures/memoryFixture'

const ctx: LoadContext = {
  activeTargetLanguage: 'de-DE',
  fileName: 'compai_memory_de-DE.json',
  uiLocale: 'es',
  nativeLanguage: { code: 'es', label: 'Español', direction: 'ltr' },
  label: 'Deutsch',
  direction: 'ltr',
  today: '2026-12-10',
}

const record = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  schema_version: 1,
  language_config: {
    ui_locale: 'es',
    native_language: { code: 'es', label: 'Español', direction: 'ltr' },
    target_language: { code: 'de-DE', label: 'Deutsch', direction: 'ltr' },
  },
  pedagogy_config: { register: 'formal', domain_context: '', strictness: 'strict' },
  learner_profile: { current_level: 'A2', target_level: 'B1', focus_areas: ['grammar'] },
  error_ledger: [],
  collocations: [],
  sessions: [],
  ...overrides,
})

describe('quickstart scenarios', () => {
  it('builds the four documented factory records', () => {
    expect(createDefaultMemory('de-DE').memory.pedagogy_config.strictness).toBe('strict')
    expect(createDefaultMemory('zh-CN').memory.language_config.target_language.label).toBe('中文')
    expect(createDefaultMemory('pt-BR').preset_source).toBe('generic')
    expect(() => createDefaultMemory('')).toThrow('invalid_target_language_code')
  })

  it('degrades every malformed input to a usable record', () => {
    expect(loadMemory(null, ctx).diagnostics).toEqual([{ code: 'empty_file' }])
    expect(loadMemory('   ', ctx).diagnostics).toEqual([{ code: 'empty_file' }])
    expect(loadMemory('{"a":', ctx).diagnostics).toEqual([{ code: 'invalid_json' }])
    expect(loadMemory('[]', ctx).diagnostics).toEqual([{ code: 'invalid_shape' }])
  })

  it('rejects future and malformed versions', () => {
    expect(loadMemory(JSON.stringify(record({ schema_version: 2 })), ctx).diagnostics).toEqual([
      { code: 'unsupported_future_version', field_path: 'schema_version' },
    ])
    expect(loadMemory(JSON.stringify(record({ schema_version: '1' })), ctx).diagnostics).toEqual([
      { code: 'invalid_version', field_path: 'schema_version' },
    ])
  })

  it('normalizes a legacy record and reports each gap', () => {
    const legacy = record()
    delete legacy.schema_version
    const result = loadMemory(JSON.stringify(legacy), ctx)
    expect(result.memory.schema_version).toBe(1)
    expect(result.diagnostics).toEqual([{ code: 'repaired_field', field_path: 'schema_version' }])
  })

  it('repairs a single bad leaf and drops one bad entry', () => {
    const bad = record({
      pedagogy_config: { register: 'formal', domain_context: '', strictness: 'extreme' },
      error_ledger: [
        { id: 'x', category: 'grammar', pattern: 'a', correction: 'b', occurrences: 0, status: 'active', last_seen: '2026-12-01' },
      ],
    })
    const result = loadMemory(JSON.stringify(bad), ctx)
    expect(result.memory.pedagogy_config.strictness).toBe('strict')
    expect(result.memory.error_ledger).toEqual([])
    expect(result.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'repaired_field',
      'dropped_entries',
    ])
  })

  it('resolves the locale in the documented order', () => {
    expect(resolveUiLocale({ cached: null, browser: ['en-GB'], stored: null })).toEqual({
      locale: 'en',
      fallback: true,
    })
    expect(resolveUiLocale({ cached: 'xx', browser: ['es-MX'], stored: null })).toEqual({
      locale: 'es',
      fallback: true,
    })
  })
})

const validClientConfig: LLMClientConfig = {
  baseUrl: 'https://api.example.com/v1',
  apiKey: 'sk-test-secret',
  model: 'test-model',
  timeoutMs: 5000,
}

const chatMessages: readonly LLMMessage[] = [
  { role: 'system', content: 'system prompt' },
  { role: 'user', content: 'Hallo' },
]

const studioResponse = {
  reply: 'Guten Tag!',
  corrections: [
    {
      original: 'ich habe gegangen',
      corrected: 'ich bin gegangen',
      tier: 'grammar',
      explanation: 'Los verbos de movimiento usan sein.',
    },
  ],
  memory_updates: { new_errors: [], suggested_collocations: [] },
}

function headersOf(prompt: string): string[] {
  return [...prompt.matchAll(/^## (.+)$/gm)].map((match) => match[1] ?? '')
}

describe('quickstart S1-S10 — prompt compiler and LLM client', () => {
  it('S1 compiles a complete, deterministic written studio prompt', () => {
    const memory = makeMemory()
    const prompt = buildWrittenStudioPrompt(memory)
    expect(prompt).toBe(buildWrittenStudioPrompt(memory))
    expect(headersOf(prompt)).toEqual([
      'Role',
      'Language pair',
      'Learner profile',
      'Pedagogy',
      'Active error priorities',
      'Relevant collocations',
      'Correction policy',
      'Response contract',
    ])
    expect(prompt).toContain('de-DE')
    expect(prompt).toContain('Español')
    expect(prompt).toContain('formal')
    expect(prompt).toContain('strict')
  })

  it('S2 selects the deterministic top-five active errors', () => {
    const memory = makeMemory({
      error_ledger: Array.from({ length: 6 }, (_, index) => ({
        id: `q-${index}`,
        category: 'grammar' as const,
        pattern: `p-${index}`,
        correction: `c-${index}`,
        occurrences: 6 - index,
        status: 'active' as const,
        last_seen: '2026-12-01',
      })),
    })
    expect(selectActiveErrors(memory).map((entry) => entry.id)).toEqual([
      'q-0',
      'q-1',
      'q-2',
      'q-3',
      'q-4',
    ])
  })

  it('S3 compiles a portable voice bridge prompt', () => {
    const prompt = buildVoiceBridgePrompt(makeMemory())
    expect(headersOf(prompt)).toHaveLength(12)
    expect(prompt).toContain('DEBRIEF_START')
    expect(prompt).toContain('DEBRIEF_END')
    for (const vendor of ['openai', 'anthropic', 'gemini', 'mistral']) {
      expect(prompt.toLowerCase()).not.toContain(vendor)
    }
  })

  it('S4 normalizes endpoints and rejects invalid configuration synchronously', () => {
    expect(normalizeChatEndpoint('https://api.example.com/v1///')).toBe(
      'https://api.example.com/v1/chat/completions',
    )
    const harness = createStubTransport('Hola')
    expect(() =>
      createLLMClient(
        { ...validClientConfig, timeoutMs: 0 } as unknown as LLMClientConfig,
        { fetchImpl: harness.fetchImpl },
      ),
    ).toThrow(/invalid_llm_config/)
    expect(harness.requests).toHaveLength(0)
  })

  it('S5 sends one POST with the configured model, messages and headers', async () => {
    const harness = createStubTransport('Hola')
    const client = createLLMClient(validClientConfig, { fetchImpl: harness.fetchImpl })

    await expect(client.complete({ messages: chatMessages })).resolves.toEqual({
      content: 'Hola',
    })

    const request = captureRequest(harness)
    expect(request.url).toBe('https://api.example.com/v1/chat/completions')
    expect(request.init?.method).toBe('POST')
    const headers = request.init?.headers as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers.Authorization).toBe('Bearer sk-test-secret')
    expect(JSON.parse(String(request.body))).toEqual({
      model: 'test-model',
      messages: chatMessages,
      stream: false,
    })
  })

  it('S6 maps an auth failure to a typed, translatable error', async () => {
    const harness = createStubTransport({ status: 401 })
    const client = createLLMClient(validClientConfig, { fetchImpl: harness.fetchImpl })
    const outcome = await settle(() => client.complete({ messages: chatMessages }))

    expect(outcome.ok).toBe(false)
    if (!outcome.ok) {
      expect(outcome.error).toMatchObject({
        code: 'AUTH_ERROR',
        i18nKey: 'llm.errors.auth',
        httpStatus: 401,
      })
    }
  })

  it('S7 aborts a timed-out request and clears the timer', async () => {
    vi.useFakeTimers()
    try {
      const harness = createStubTransport({ pending: true })
      const client = createLLMClient(
        { ...validClientConfig, timeoutMs: 25 },
        { fetchImpl: harness.fetchImpl },
      )
      const settled = client.complete({ messages: chatMessages }).catch((caught: unknown) => caught)
      await vi.advanceTimersByTimeAsync(25)
      const error = await settled

      expect(error).toBeInstanceOf(LLMError)
      expect(error).toMatchObject({ code: 'TIMEOUT_ERROR', i18nKey: 'llm.errors.timeout' })
      expect(captureRequest(harness).init?.signal?.aborted).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('S8 composes memory → prompt → fenced JSON → validated response', async () => {
    const memory = makeMemory()
    const prompt = buildWrittenStudioPrompt(memory)
    const harness = createStubTransport({
      content: `\`\`\`json\n${JSON.stringify(studioResponse)}\n\`\`\``,
    })
    const client = createLLMClient(validClientConfig, { fetchImpl: harness.fetchImpl })

    const validated = await client.completeJSON(
      {
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: 'Hallo, ich habe gegangen.' },
        ],
      },
      isWrittenStudioResponse,
    )

    expect(validated).toEqual(studioResponse)
    expect(String(captureRequest(harness).body)).toContain('## Role')
  })

  it('S9 wires every error code to a shipped locale key', () => {
    expect(LOCALE_KEYS.length).toBeGreaterThanOrEqual(28)
    for (const key of Object.values(ERROR_I18N_KEYS)) {
      expect(LOCALE_KEYS).toContain(key)
    }
  })

  it('S10 keeps the golden prompts free of vendor names', () => {
    expect(snapshotSource).toContain('## Pronunciation and prosody focus')
    const lower = snapshotSource.toLowerCase()
    for (const vendor of [
      'openai',
      'anthropic',
      'gemini',
      'mistral',
      'cohere',
      'groq',
      'ollama',
      'deepseek',
    ]) {
      expect(lower).not.toContain(vendor)
    }
  })
})
