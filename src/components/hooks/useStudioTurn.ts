import { useCallback, useEffect, useRef, useState } from 'react'
import type { StoreApi, UseBoundStore } from 'zustand'
import { buildWrittenStudioPrompt } from '../../services/promptBuilder'
import { llmErrorAction, type LLMAction } from '../../services/llmRetry'
import type { SettingsStore } from '../../store/useSettingsStore'
import { LLMError, isWrittenStudioResponse } from '../../types/llm'
import type {
  Correction,
  LLMClient,
  LLMClientConfig,
  LLMMessage,
  MemoryUpdates,
} from '../../types/llm'
import type { CompAIMemory, SessionTurnInput } from '../../types/memory'

export interface StudioTurn {
  readonly id: string
  readonly role: 'learner' | 'compa'
  readonly content: string
  readonly corrections?: readonly Correction[]
}

export type StudioNotice = 'config-incomplete' | 'api-key-missing' | null

export type StudioRequestState =
  | { readonly status: 'idle' }
  | { readonly status: 'sending'; readonly requestId: number; readonly turnId: string }
  | {
      readonly status: 'failed'
      readonly requestId: number
      readonly turnId: string
      readonly error: LLMError
      readonly action: LLMAction
      readonly text: string
    }

export interface UseStudioTurnOptions {
  readonly memory: CompAIMemory | null
  readonly language: string | null
  readonly today: string
  readonly initialTurns: readonly StudioTurn[]
  readonly resolveToday?: () => string
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient: (config: LLMClientConfig) => LLMClient
  readonly applyTurnUpdates: (updates: MemoryUpdates) => void
  readonly appendSessionTurns: (
    date: string,
    turns: readonly SessionTurnInput[],
  ) => void
}

export interface StudioThreadController {
  readonly turns: readonly StudioTurn[]
  readonly composer: string
  readonly request: StudioRequestState
  readonly notice: StudioNotice
  readonly setComposer: (value: string) => void
  readonly send: () => Promise<void>
  readonly retry: () => Promise<void>
  readonly dismissNotice: () => void
  readonly reset: () => void
}

function isSendableConfig(config: LLMClientConfig): boolean {
  return (
    config.baseUrl.trim() !== '' &&
    config.model.trim() !== '' &&
    Number.isFinite(config.timeoutMs) &&
    config.timeoutMs > 0
  )
}

function toMessages(turns: readonly StudioTurn[], systemPrompt: string): readonly LLMMessage[] {
  const history = turns.slice(-20).map<LLMMessage>((turn) => ({
    role: turn.role === 'learner' ? 'user' : 'assistant',
    content: turn.content,
  }))
  return [{ role: 'system', content: systemPrompt }, ...history]
}

function normalizeError(error: unknown): LLMError {
  if (error instanceof LLMError) return error
  return new LLMError({ code: 'NETWORK_ERROR', i18nKey: 'llm.errors.network' })
}

export function useStudioTurn(options: UseStudioTurnOptions): StudioThreadController {
  const { memory, language, today, initialTurns, resolveToday, settingsStore, createClient, applyTurnUpdates, appendSessionTurns } = options
  const apiKey = settingsStore((state) => state.llmConfig.apiKey)
  const [turns, setTurns] = useState<readonly StudioTurn[]>(() => [...initialTurns])
  const [composer, setComposer] = useState('')
  const [request, setRequest] = useState<StudioRequestState>({ status: 'idle' })
  const [notice, setNotice] = useState<StudioNotice>(null)
  const requestIdRef = useRef(0)
  const turnIdRef = useRef(0)
  const busyRef = useRef(false)
  const languageRef = useRef(language)

  useEffect(() => {
    if (languageRef.current === language) return
    languageRef.current = language
    requestIdRef.current += 1
    busyRef.current = false
    setTurns([])
    setComposer('')
    setRequest({ status: 'idle' })
    setNotice(null)
  }, [language])

  const reset = useCallback((): void => {
    requestIdRef.current += 1
    busyRef.current = false
    setTurns([])
    setComposer('')
    setRequest({ status: 'idle' })
    setNotice(null)
  }, [setComposer])

  const run = useCallback(
    async (text: string, turnId: string, appendLearner: boolean): Promise<void> => {
      if (busyRef.current) return
      if (memory === null) {
        setNotice('config-incomplete')
        return
      }
      const config = settingsStore.getState().llmConfig
      if (!isSendableConfig(config)) {
        setNotice('config-incomplete')
        return
      }

      setNotice(null)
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
      const learnerTurn: StudioTurn = { id: turnId, role: 'learner', content: text }
      const requestTurns = appendLearner ? [...turns, learnerTurn] : turns

      if (appendLearner) {
        setTurns(requestTurns)
        setComposer('')
      }
      setRequest({ status: 'sending', requestId, turnId })

      try {
        const response = await client.completeJSON(
          { messages: toMessages(requestTurns, buildWrittenStudioPrompt(memory)) },
          isWrittenStudioResponse,
        )
        if (requestIdRef.current !== requestId || languageRef.current !== language) return
        const compaTurn: StudioTurn = {
          id: `${turnId}_reply`,
          role: 'compa',
          content: response.reply,
          corrections: response.corrections,
        }
        setTurns((current) => [...current, compaTurn])
        applyTurnUpdates(response.memory_updates)
        const persistedLearner =
          requestTurns.find((turn) => turn.id === turnId) ?? learnerTurn
        appendSessionTurns(resolveToday?.() ?? today, [persistedLearner, compaTurn])
        setRequest({ status: 'idle' })
      } catch (error) {
        if (requestIdRef.current !== requestId || languageRef.current !== language) return
        const typed = normalizeError(error)
        if (appendLearner) {
          setTurns((current) => current.filter((turn) => turn.id !== turnId))
        }
        setComposer(text)
        setRequest({
          status: 'failed',
          requestId,
          turnId,
          error: typed,
          action: llmErrorAction(typed),
          text,
        })
      } finally {
        busyRef.current = false
      }
    },
    [applyTurnUpdates, appendSessionTurns, createClient, language, memory, resolveToday, settingsStore, setComposer, today, turns],
  )

  const send = useCallback(async (): Promise<void> => {
    const text = composer.trim()
    if (text === '') return
    turnIdRef.current += 1
    await run(text, `turn_${turnIdRef.current}`, true)
  }, [composer, run])

  const retry = useCallback(async (): Promise<void> => {
    if (request.status !== 'failed') return
    await run(request.text, request.turnId, true)
  }, [request, run])

  const dismissNotice = useCallback((): void => {
    setNotice(null)
  }, [])

  const missingApiKey = memory !== null && apiKey.trim() === ''
  const effectiveNotice: StudioNotice = notice ?? (missingApiKey ? 'api-key-missing' : null)

  return {
    turns,
    composer,
    request,
    notice: effectiveNotice,
    setComposer,
    send,
    retry,
    dismissNotice,
    reset,
  }
}
