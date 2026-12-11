import { useCallback, useEffect, useRef, useState } from 'react'
import type { StoreApi, UseBoundStore } from 'zustand'
import { buildVoiceDebriefPrompt } from '../../services/promptBuilder'
import { llmErrorAction, type LLMAction } from '../../services/llmRetry'
import type { SettingsStore } from '../../store/useSettingsStore'
import { LLMError, isMemoryUpdates } from '../../types/llm'
import type { LLMClient, LLMClientConfig, MemoryUpdates } from '../../types/llm'
import type { CompAIMemory } from '../../types/memory'

export type DebriefNotice = 'applied' | 'no-suggestions' | 'config-incomplete' | 'api-key-missing' | null

export type DebriefState =
  | { readonly status: 'idle' }
  | { readonly status: 'analyzing'; readonly requestId: number }
  | { readonly status: 'preview'; readonly updates: MemoryUpdates }
  | {
      readonly status: 'failed'
      readonly error: LLMError
      readonly action: LLMAction
    }

export interface UseVoiceDebriefOptions {
  readonly memory: CompAIMemory | null
  readonly language: string | null
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly applyTurnUpdates: (updates: MemoryUpdates) => void
}

export interface DebriefController {
  readonly transcript: string
  readonly state: DebriefState
  readonly notice: DebriefNotice
  readonly setTranscript: (value: string) => void
  readonly analyze: () => Promise<void>
  readonly apply: () => void
  readonly reset: () => void
  readonly dismissNotice: () => void
}

function isSendableConfig(config: LLMClientConfig): boolean {
  return (
    config.baseUrl.trim() !== '' &&
    config.model.trim() !== '' &&
    Number.isFinite(config.timeoutMs) &&
    config.timeoutMs > 0
  )
}

function normalizeError(error: unknown): LLMError {
  if (error instanceof LLMError) return error
  return new LLMError({ code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' })
}

export function useVoiceDebrief(options: UseVoiceDebriefOptions): DebriefController {
  const { memory, language, settingsStore, createClient, applyTurnUpdates } = options
  const [transcript, setTranscript] = useState('')
  const [state, setState] = useState<DebriefState>({ status: 'idle' })
  const [notice, setNotice] = useState<DebriefNotice>(null)
  const requestIdRef = useRef(0)
  const languageRef = useRef(language)
  const busyRef = useRef(false)

  useEffect(() => {
    if (languageRef.current === language) return
    languageRef.current = language
    requestIdRef.current += 1
    busyRef.current = false
    setTranscript('')
    setState({ status: 'idle' })
    setNotice(null)
  }, [language])

  const reset = useCallback((): void => {
    requestIdRef.current += 1
    busyRef.current = false
    setTranscript('')
    setState({ status: 'idle' })
    setNotice(null)
  }, [])

  const analyze = useCallback(async (): Promise<void> => {
    if (busyRef.current) return
    const text = transcript.trim()
    if (text === '' || memory === null) {
      setNotice('config-incomplete')
      return
    }
    const config = settingsStore.getState().llmConfig
    if (!isSendableConfig(config)) {
      setNotice('config-incomplete')
      return
    }
    setNotice(config.apiKey.trim() === '' ? 'api-key-missing' : null)

    let client: LLMClient
    try {
      client = createClient(config)
    } catch {
      setNotice('config-incomplete')
      return
    }

    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    busyRef.current = true
    setState({ status: 'analyzing', requestId })

    try {
      const updates = await client.completeJSON(
        {
          messages: [
            { role: 'system', content: buildVoiceDebriefPrompt(memory, text) },
            { role: 'user', content: text },
          ],
        },
        isMemoryUpdates,
      )
      if (requestIdRef.current !== requestId || languageRef.current !== language) return
      if (updates.new_errors.length === 0 && updates.suggested_collocations.length === 0) {
        setState({ status: 'idle' })
        setNotice('no-suggestions')
        return
      }
      setState({ status: 'preview', updates })
    } catch (error) {
      if (requestIdRef.current !== requestId || languageRef.current !== language) return
      const typed = normalizeError(error)
      setState({ status: 'failed', error: typed, action: llmErrorAction(typed) })
    } finally {
      busyRef.current = false
    }
  }, [createClient, language, memory, settingsStore, transcript])

  const apply = useCallback((): void => {
    if (state.status !== 'preview') return
    applyTurnUpdates(state.updates)
    setTranscript('')
    setState({ status: 'idle' })
    setNotice('applied')
  }, [applyTurnUpdates, state])

  const dismissNotice = useCallback((): void => {
    setNotice(null)
  }, [])

  return {
    transcript,
    state,
    notice,
    setTranscript,
    analyze,
    apply,
    reset,
    dismissNotice,
  }
}
