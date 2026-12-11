import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const SETTINGS_STORAGE_KEY = 'compai_settings_v1'

const loadStore = async (): Promise<typeof import('./useSettingsStore')> => {
  vi.resetModules()
  return import('./useSettingsStore')
}

beforeEach(() => {
  localStorage.clear()
  vi.unstubAllEnvs()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('VITE_* environment defaults', () => {
  it('initializes the LLM config and Google client id from trimmed environment values', async () => {
    vi.stubEnv('VITE_LLM_BASE_URL', '  https://env.example.com/v1  ')
    vi.stubEnv('VITE_LLM_API_KEY', '  sk-env-key  ')
    vi.stubEnv('VITE_LLM_MODEL', '  env-model  ')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '  env-client-id  ')

    const { createInitialSettingsState, useSettingsStore } = await loadStore()

    expect(createInitialSettingsState().llmConfig).toEqual({
      baseUrl: 'https://env.example.com/v1',
      apiKey: 'sk-env-key',
      model: 'env-model',
      timeoutMs: 30_000,
    })
    expect(createInitialSettingsState().googleClientId).toBe('env-client-id')
    expect(useSettingsStore.getState().llmConfig.baseUrl).toBe('https://env.example.com/v1')
    expect(useSettingsStore.getState().llmConfig.apiKey).toBe('sk-env-key')
  })

  it('lets setLlmConfig and setGoogleClientId override environment values in memory', async () => {
    vi.stubEnv('VITE_LLM_BASE_URL', 'https://env.example.com/v1')
    vi.stubEnv('VITE_LLM_API_KEY', 'sk-env-key')
    vi.stubEnv('VITE_LLM_MODEL', 'env-model')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'env-client-id')

    const { useSettingsStore } = await loadStore()
    const store = useSettingsStore.getState()

    store.setLlmConfig({
      baseUrl: 'https://edited.example.com/v1',
      apiKey: 'sk-edited-key',
      model: 'edited-model',
    })
    store.setGoogleClientId('edited-client-id')

    const state = useSettingsStore.getState()
    expect(state.llmConfig.baseUrl).toBe('https://edited.example.com/v1')
    expect(state.llmConfig.apiKey).toBe('sk-edited-key')
    expect(state.llmConfig.model).toBe('edited-model')
    expect(state.googleClientId).toBe('edited-client-id')
  })

  it('keeps environment values for fields a partial edit does not touch', async () => {
    vi.stubEnv('VITE_LLM_BASE_URL', 'https://env.example.com/v1')
    vi.stubEnv('VITE_LLM_API_KEY', 'sk-env-key')
    vi.stubEnv('VITE_LLM_MODEL', 'env-model')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'env-client-id')

    const { useSettingsStore } = await loadStore()
    useSettingsStore.getState().setLlmConfig({ model: 'edited-model' })

    const state = useSettingsStore.getState()
    expect(state.llmConfig.baseUrl).toBe('https://env.example.com/v1')
    expect(state.llmConfig.apiKey).toBe('sk-env-key')
    expect(state.llmConfig.model).toBe('edited-model')
    expect(state.googleClientId).toBe('env-client-id')
  })

  it('uses empty strings when the environment variables are absent or blank', async () => {
    vi.stubEnv('VITE_LLM_BASE_URL', '   ')
    vi.stubEnv('VITE_LLM_API_KEY', '')
    vi.stubEnv('VITE_LLM_MODEL', '\t')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')

    const { createInitialSettingsState } = await loadStore()
    const initial = createInitialSettingsState()

    expect(initial.llmConfig.baseUrl).toBe('')
    expect(initial.llmConfig.apiKey).toBe('')
    expect(initial.llmConfig.model).toBe('')
    expect(initial.googleClientId).toBe('')
  })

  it('lets persisted settings win over the environment while restoring the env API key', async () => {
    vi.stubEnv('VITE_LLM_BASE_URL', 'https://env.example.com/v1')
    vi.stubEnv('VITE_LLM_API_KEY', 'sk-env-key')
    vi.stubEnv('VITE_LLM_MODEL', 'env-model')
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'env-client-id')

    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        state: {
          uiLocale: 'en',
          activeTargetLang: 'de-DE',
          llmConfig: {
            baseUrl: 'https://persisted.example.com/v1',
            model: 'persisted-model',
            timeoutMs: 12_345,
          },
          googleClientId: 'persisted-client-id',
        },
        version: 1,
      }),
    )

    const { useSettingsStore } = await loadStore()
    await useSettingsStore.persist.rehydrate()

    const state = useSettingsStore.getState()
    expect(state.llmConfig.baseUrl).toBe('https://persisted.example.com/v1')
    expect(state.llmConfig.model).toBe('persisted-model')
    expect(state.llmConfig.timeoutMs).toBe(12_345)
    expect(state.llmConfig.apiKey).toBe('sk-env-key')
    expect(state.googleClientId).toBe('persisted-client-id')
  })
})
