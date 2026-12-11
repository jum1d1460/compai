import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_LLM_TIMEOUT_MS,
  SETTINGS_STORAGE_KEY,
  createInitialSettingsState,
  useSettingsStore,
} from '../store/useSettingsStore'

function persistedPayload(): Record<string, unknown> {
  const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
  if (raw === null) throw new Error('settings payload was not written')
  return JSON.parse(raw) as Record<string, unknown>
}

function persistedState(): Record<string, unknown> {
  const envelope = persistedPayload()
  const state = envelope.state
  if (typeof state !== 'object' || state === null) throw new Error('missing state envelope')
  return state as Record<string, unknown>
}

beforeEach(() => {
  localStorage.clear()
  useSettingsStore.setState(createInitialSettingsState())
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('defaults', () => {
  it('starts with empty secrets and a finite timeout', () => {
    const state = useSettingsStore.getState()
    expect(['es', 'en']).toContain(state.uiLocale)
    expect(state.uiLocale).toBe(createInitialSettingsState().uiLocale)
    expect(state.activeTargetLang).toBeNull()
    expect(state.googleClientId).toBe('')
    expect(state.llmConfig).toEqual({
      baseUrl: '',
      apiKey: '',
      model: '',
      timeoutMs: DEFAULT_LLM_TIMEOUT_MS,
    })
  })
})

describe('actions', () => {
  it('accepts only supported locales', () => {
    useSettingsStore.getState().setUiLocale('en')
    expect(useSettingsStore.getState().uiLocale).toBe('en')

    useSettingsStore.getState().setUiLocale('fr' as never)
    expect(useSettingsStore.getState().uiLocale).toBe('en')
  })

  it('merges a partial llmConfig patch', () => {
    useSettingsStore.getState().setLlmConfig({
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-secret',
      model: 'm1',
    })

    useSettingsStore.getState().setLlmConfig({ model: 'm2' })

    const config = useSettingsStore.getState().llmConfig
    expect(config.baseUrl).toBe('https://api.example.com/v1')
    expect(config.apiKey).toBe('sk-secret')
    expect(config.model).toBe('m2')
    expect(config.timeoutMs).toBe(DEFAULT_LLM_TIMEOUT_MS)
  })

  it('clears the target language on an empty string', () => {
    useSettingsStore.getState().setActiveTargetLang('fr-FR')
    useSettingsStore.getState().setActiveTargetLang('')
    expect(useSettingsStore.getState().activeTargetLang).toBeNull()
  })

  it('issues no network request', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    useSettingsStore.getState().setLlmConfig({ model: 'm' })
    useSettingsStore.getState().setGoogleClientId('client')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('persistence', () => {
  it('persists preferences and the client id but never the API key', () => {
    useSettingsStore.getState().setUiLocale('en')
    useSettingsStore.getState().setActiveTargetLang('fr-FR')
    useSettingsStore.getState().setLlmConfig({
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-secret',
      model: 'm1',
      timeoutMs: 12_345,
    })
    useSettingsStore.getState().setGoogleClientId('client-123')

    const state = persistedState()
    expect(state.uiLocale).toBe('en')
    expect(state.activeTargetLang).toBe('fr-FR')
    expect(state.googleClientId).toBe('client-123')
    expect(state.llmConfig).toEqual({
      baseUrl: 'https://api.example.com/v1',
      model: 'm1',
      timeoutMs: 12_345,
    })

    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY) ?? ''
    expect(raw).not.toContain('sk-secret')
    expect(raw).not.toContain('access_token')
    expect(JSON.stringify(state)).not.toContain('apiKey')
  })

  it('restores preferences and drops the API key after a reload', async () => {
    useSettingsStore.getState().setUiLocale('en')
    useSettingsStore.getState().setActiveTargetLang('fr-FR')
    useSettingsStore.getState().setLlmConfig({
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'sk-secret',
      model: 'm1',
      timeoutMs: 12_345,
    })
    useSettingsStore.getState().setGoogleClientId('client-123')

    const snapshot = localStorage.getItem(SETTINGS_STORAGE_KEY)
    useSettingsStore.setState(createInitialSettingsState())
    if (snapshot !== null) localStorage.setItem(SETTINGS_STORAGE_KEY, snapshot)
    expect(useSettingsStore.getState().llmConfig.apiKey).toBe('')

    await useSettingsStore.persist.rehydrate()

    const state = useSettingsStore.getState()
    expect(state.uiLocale).toBe('en')
    expect(state.activeTargetLang).toBe('fr-FR')
    expect(state.googleClientId).toBe('client-123')
    expect(state.llmConfig.baseUrl).toBe('https://api.example.com/v1')
    expect(state.llmConfig.model).toBe('m1')
    expect(state.llmConfig.timeoutMs).toBe(12_345)
    expect(state.llmConfig.apiKey).toBe('')
  })

  it.each([
    ['a string', '"nope"'],
    ['an array', '[1,2,3]'],
    ['null', 'null'],
    ['an empty object', '{}'],
  ])('falls back to defaults for %s without throwing', async (_label, payload) => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, payload)

    await expect(useSettingsStore.persist.rehydrate()).resolves.not.toThrow()

    const state = useSettingsStore.getState()
    expect(['es', 'en']).toContain(state.uiLocale)
    expect(state.uiLocale).toBe(createInitialSettingsState().uiLocale)
    expect(state.activeTargetLang).toBeNull()
    expect(state.llmConfig).toEqual(createInitialSettingsState().llmConfig)
  })

  it('does not rewrite a corrupted payload during hydration', async () => {
    const corrupted = '{"state":{"timeoutMs":-1},"version":1}'
    localStorage.setItem(SETTINGS_STORAGE_KEY, corrupted)

    await useSettingsStore.persist.rehydrate()

    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBe(corrupted)
  })

  it('replaces one invalid field while preserving valid siblings', async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        state: {
          uiLocale: 'en',
          activeTargetLang: 'de-DE',
          llmConfig: { baseUrl: 'https://x', model: 'm', timeoutMs: -1 },
          googleClientId: 42,
        },
        version: 1,
      }),
    )

    await useSettingsStore.persist.rehydrate()

    const state = useSettingsStore.getState()
    expect(state.uiLocale).toBe('en')
    expect(state.activeTargetLang).toBe('de-DE')
    expect(state.llmConfig.baseUrl).toBe('https://x')
    expect(state.llmConfig.model).toBe('m')
    expect(state.llmConfig.timeoutMs).toBe(DEFAULT_LLM_TIMEOUT_MS)
    expect(state.googleClientId).toBe('')
  })

  it('clears every secret on reset', async () => {
    useSettingsStore.getState().setLlmConfig({ apiKey: 'sk-secret', model: 'm' })
    useSettingsStore.getState().setGoogleClientId('client-123')

    useSettingsStore.getState().resetSettings()

    const state = useSettingsStore.getState()
    expect(state.llmConfig.apiKey).toBe('')
    expect(state.llmConfig.model).toBe('')
    expect(state.googleClientId).toBe('')
  })
})
