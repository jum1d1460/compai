import { useCallback, useEffect, useRef, useState } from 'react'
import type { StoreApi, UseBoundStore } from 'zustand'
import { buildVoiceDebriefPrompt } from '../../services/promptBuilder'
import { llmErrorAction, type LLMAction } from '../../services/llmRetry'
import type { SettingsStore } from '../../store/useSettingsStore'
import { LLMError, isMemoryUpdates } from '../../types/llm'
import type { LLMClient, LLMClientConfig, MemoryUpdates } from '../../types/llm'
import type { CompAIMemory, SessionTurnInput } from '../../types/memory'

export type SessionResultNotice =
  | 'saved'
  | 'empty'
  | 'config-incomplete'
  | 'api-key-missing'
  | null

export type SessionResultState =
  | { readonly status: 'idle' }
  | { readonly status: 'analyzing'; readonly requestId: number }
  | {
      readonly status: 'failed'
      readonly error: LLMError
      readonly action: LLMAction
    }

export interface UseSessionResultOptions {
  readonly memory: CompAIMemory | null
  readonly language: string | null
  readonly today: string
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly applyTurnUpdates: (updates: MemoryUpdates) => void
  readonly appendSessionTurns: (date: string, turns: readonly SessionTurnInput[]) => void
}

export interface SessionResultController {
  readonly transcript: string
  readonly state: SessionResultState
  readonly notice: SessionResultNotice
  readonly setTranscript: (value: string) => void
  readonly analyzeAndSave: () => Promise<void>
  readonly retry: () => Promise<void>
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

function createVoiceTurnId(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (typeof cryptoApi?.randomUUID === 'function') return `voice_${cryptoApi.randomUUID()}`
  return `voice_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
}

export function useSessionResult(options: UseSessionResultOptions): SessionResultController {
  const { memory, language, today, settingsStore, createClient, applyTurnUpdates, appendSessionTurns } =
    options
  const [transcript, setTranscriptState] = useState('')
  const [state, setState] = useState<SessionResultState>({ status: 'idle' })
  const [notice, setNotice] = useState<SessionResultNotice>(null)
  const requestIdRef = useRef(0)
  const busyRef = useRef(false)
  const languageRef = useRef(language)

  useEffect(() => {
    languageRef.current = language
  }, [language])

  useEffect(
    () => () => {
      requestIdRef.current += 1
      busyRef.current = false
    },
    [],
  )

  const setTranscript = useCallback((value: string): void => {
    setTranscriptState(value)
    setNotice(null)
  }, [])

  const analyzeAndSave = useCallback(async (): Promise<void> => {
    if (busyRef.current) return
    const text = transcript.trim()
    if (text === '') {
      setNotice('empty')
      return
    }
    if (memory === null) {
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
    const requestLanguage = language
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
      if (requestIdRef.current !== requestId || languageRef.current !== requestLanguage) return

      applyTurnUpdates(updates)
      appendSessionTurns(today, [
        { id: createVoiceTurnId(), role: 'learner', content: text },
      ])
      setTranscriptState('')
      setState({ status: 'idle' })
      setNotice('saved')
    } catch (error) {
      if (requestIdRef.current !== requestId || languageRef.current !== requestLanguage) return
      const typed = normalizeError(error)
      setState({ status: 'failed', error: typed, action: llmErrorAction(typed) })
    } finally {
      if (requestIdRef.current === requestId) busyRef.current = false
    }
  }, [
    appendSessionTurns,
    applyTurnUpdates,
    createClient,
    language,
    memory,
    settingsStore,
    today,
    transcript,
  ])

  const retry = useCallback(async (): Promise<void> => {
    if (state.status !== 'failed') return
    await analyzeAndSave()
  }, [analyzeAndSave, state.status])

  const dismissNotice = useCallback((): void => {
    setNotice(null)
  }, [])

  return {
    transcript,
    state,
    notice,
    setTranscript,
    analyzeAndSave,
    retry,
    dismissNotice,
  }
}
