import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionResult } from '../components/hooks/useSessionResult'
import { useSettingsStore } from '../store/useSettingsStore'
import { LLMError } from '../types/llm'
import type { LLMClient, LLMClientConfig, LLMRequest, MemoryUpdates } from '../types/llm'
import { makeMemory } from './fixtures/memoryFixture'

const TODAY = '2026-12-11'

const UPDATES: MemoryUpdates = {
  new_errors: [{ category: 'grammar', pattern: 'ich habe gegangen', correction: 'ich bin gegangen' }],
  suggested_collocations: [{ expression: 'ins Kino gehen', meaning: 'ir al cine' }],
}

function configureLlm(apiKey = 'test-key'): void {
  useSettingsStore.getState().setLlmConfig({
    baseUrl: 'https://test.invalid/v1',
    apiKey,
    model: 'test',
    timeoutMs: 1000,
  })
}

function clientReturning(
  response: MemoryUpdates,
  completeJSON = vi.fn(async (_request?: LLMRequest) => response),
): LLMClient {
  return {
    config: {
      baseUrl: 'https://test.invalid/v1',
      apiKey: 'test-key',
      model: 'test',
      timeoutMs: 1000,
    },
    complete: async () => ({ content: JSON.stringify(response) }),
    completeJSON,
  } as unknown as LLMClient
}

function renderResult(options: {
  readonly client?: LLMClient
  readonly memory?: ReturnType<typeof makeMemory> | null
} = {}) {
  const memory = options.memory === undefined ? makeMemory() : options.memory
  const applyTurnUpdates = vi.fn()
  const appendSessionTurns = vi.fn()
  const createClient = vi.fn(
    (_config: LLMClientConfig) => options.client ?? clientReturning(UPDATES),
  )
  const hook = renderHook(() =>
    useSessionResult({
      memory,
      language: memory?.language_config.target_language.code ?? null,
      today: TODAY,
      settingsStore: useSettingsStore,
      createClient,
      applyTurnUpdates,
      appendSessionTurns,
    }),
  )
  return { ...hook, applyTurnUpdates, appendSessionTurns, createClient }
}

describe('useSessionResult', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
    configureLlm()
  })

  it('analyzes, merges updates, and appends exactly one learner turn', async () => {
    const completeJSON = vi.fn(async (_request?: LLMRequest) => UPDATES)
    const client = clientReturning(UPDATES, completeJSON)
    const { result, applyTurnUpdates, appendSessionTurns } = renderResult({ client })

    act(() => result.current.setTranscript('  Gestern habe ich geübt.  '))
    await act(async () => {
      await result.current.analyzeAndSave()
    })

    expect(completeJSON).toHaveBeenCalledTimes(1)
    const payload = completeJSON.mock.calls[0]?.[0]
    expect(payload?.messages[0]?.content).toContain('Gestern habe ich geübt.')
    expect(applyTurnUpdates).toHaveBeenCalledWith(UPDATES)
    expect(appendSessionTurns).toHaveBeenCalledTimes(1)
    const [date, turns] = appendSessionTurns.mock.calls[0] as [
      string,
      readonly { readonly id: string; readonly role: string; readonly content: string }[],
    ]
    expect(date).toBe(TODAY)
    expect(turns).toHaveLength(1)
    expect(turns[0]?.role).toBe('learner')
    expect(turns[0]?.content).toBe('Gestern habe ich geübt.')
    expect(turns[0]?.id).toMatch(/^voice_/)
    expect(result.current.transcript).toBe('')
    expect(result.current.notice).toBe('saved')
  })

  it('still saves the transcript when the analysis returns no learning', async () => {
    const empty: MemoryUpdates = { new_errors: [], suggested_collocations: [] }
    const { result, applyTurnUpdates, appendSessionTurns } = renderResult({
      client: clientReturning(empty),
    })

    act(() => result.current.setTranscript('Nur ein Satz.'))
    await act(async () => {
      await result.current.analyzeAndSave()
    })

    expect(appendSessionTurns).toHaveBeenCalledTimes(1)
    expect(result.current.notice).toBe('saved')
    expect(applyTurnUpdates).toHaveBeenCalledWith(empty)
  })

  it('makes no model call and writes nothing for an empty transcript', async () => {
    const { result, appendSessionTurns, createClient } = renderResult()

    await act(async () => {
      await result.current.analyzeAndSave()
    })

    expect(createClient).not.toHaveBeenCalled()
    expect(appendSessionTurns).not.toHaveBeenCalled()
    expect(result.current.notice).toBe('empty')
  })

  it('does not call the model when the configuration is incomplete', async () => {
    useSettingsStore.getState().setLlmConfig({
      baseUrl: '',
      apiKey: '',
      model: '',
      timeoutMs: 0,
    })
    const { result, appendSessionTurns, createClient } = renderResult()

    act(() => result.current.setTranscript('Hallo'))
    await act(async () => {
      await result.current.analyzeAndSave()
    })

    expect(createClient).not.toHaveBeenCalled()
    expect(appendSessionTurns).not.toHaveBeenCalled()
    expect(result.current.notice).toBe('config-incomplete')
  })

  it('preserves the transcript and writes nothing when the model fails', async () => {
    const error = new LLMError({
      code: 'AUTH_ERROR',
      i18nKey: 'llm.errors.auth',
      httpStatus: 401,
    })
    const client = {
      config: {
        baseUrl: 'https://test.invalid/v1',
        apiKey: 'test-key',
        model: 'test',
        timeoutMs: 1000,
      },
      complete: async () => ({ content: '' }),
      completeJSON: async () => {
        throw error
      },
    } as unknown as LLMClient
    const { result, appendSessionTurns, applyTurnUpdates } = renderResult({ client })

    act(() => result.current.setTranscript('Hallo'))
    await act(async () => {
      await result.current.analyzeAndSave()
    })

    expect(result.current.transcript).toBe('Hallo')
    expect(result.current.state.status).toBe('failed')
    expect(result.current.state.status === 'failed' && result.current.state.error).toBe(error)
    expect(appendSessionTurns).not.toHaveBeenCalled()
    expect(applyTurnUpdates).not.toHaveBeenCalled()
  })

  it('ignores a second activation while the first request is in flight', async () => {
    let release: ((updates: MemoryUpdates) => void) | undefined
    const completeJSON = vi.fn(
      () =>
        new Promise<MemoryUpdates>((resolve) => {
          release = resolve
        }),
    )
    const client = clientReturning(UPDATES, completeJSON)
    const { result, appendSessionTurns } = renderResult({ client })

    act(() => result.current.setTranscript('Hallo'))
    let first: Promise<void> | undefined
    await act(async () => {
      first = result.current.analyzeAndSave()
      await result.current.analyzeAndSave()
    })
    expect(completeJSON).toHaveBeenCalledTimes(1)

    await act(async () => {
      release?.(UPDATES)
      await first
    })
    expect(appendSessionTurns).toHaveBeenCalledTimes(1)
    expect(result.current.notice).toBe('saved')
  })

  it('does not write when the hook unmounts before the response arrives', async () => {
    let release: ((updates: MemoryUpdates) => void) | undefined
    const completeJSON = vi.fn(
      () =>
        new Promise<MemoryUpdates>((resolve) => {
          release = resolve
        }),
    )
    const client = clientReturning(UPDATES, completeJSON)
    const { result, appendSessionTurns, unmount } = renderResult({ client })

    act(() => result.current.setTranscript('Hallo'))
    let pending: Promise<void> | undefined
    await act(async () => {
      pending = result.current.analyzeAndSave()
    })
    unmount()
    await act(async () => {
      release?.(UPDATES)
      await pending
    })

    expect(appendSessionTurns).not.toHaveBeenCalled()
  })

  it('clears the notice when the transcript changes', async () => {
    const { result } = renderResult()
    await act(async () => {
      await result.current.analyzeAndSave()
    })
    expect(result.current.notice).toBe('empty')

    act(() => result.current.setTranscript('Hallo'))
    expect(result.current.notice).toBeNull()
  })
})
