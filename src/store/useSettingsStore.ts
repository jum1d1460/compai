import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { resolveUiLocale } from '../services/uiLocale'
import type { LLMClientConfig } from '../types/llm'
import type { UILocale } from '../types/memory'

export const SETTINGS_STORAGE_KEY = 'compai_settings_v1'
export const SETTINGS_STORAGE_VERSION = 1
export const DEFAULT_LLM_TIMEOUT_MS = 30_000

export const DEFAULT_LLM_CONFIG: LLMClientConfig = Object.freeze({
  baseUrl: '',
  apiKey: '',
  model: '',
  timeoutMs: DEFAULT_LLM_TIMEOUT_MS,
})

function environmentValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function defaultLlmConfig(): LLMClientConfig {
  return {
    baseUrl: environmentValue(import.meta.env.VITE_LLM_BASE_URL),
    apiKey: environmentValue(import.meta.env.VITE_LLM_API_KEY),
    model: environmentValue(import.meta.env.VITE_LLM_MODEL),
    timeoutMs: DEFAULT_LLM_TIMEOUT_MS,
  }
}

export function defaultGoogleClientId(): string {
  return environmentValue(import.meta.env.VITE_GOOGLE_CLIENT_ID)
}

export interface SettingsState {
  readonly uiLocale: UILocale
  readonly activeTargetLang: string | null
  readonly llmConfig: LLMClientConfig
  readonly googleClientId: string
}

export interface PersistedSettings {
  readonly uiLocale: UILocale
  readonly activeTargetLang: string | null
  readonly llmConfig: Omit<LLMClientConfig, 'apiKey'>
  readonly googleClientId: string
}

export interface SettingsActions {
  setUiLocale(locale: UILocale): void
  setActiveTargetLang(langCode: string): void
  setLlmConfig(patch: Partial<LLMClientConfig>): void
  setGoogleClientId(clientId: string): void
  resetSettings(): void
}

export type SettingsStore = SettingsState & SettingsActions

function browserLanguages(): readonly string[] | null {
  if (typeof navigator !== 'object' || navigator === null) return null
  const languages = (navigator as { languages?: unknown }).languages
  if (!Array.isArray(languages)) return null
  return languages.filter((entry): entry is string => typeof entry === 'string')
}

export function createInitialSettingsState(): SettingsState {
  const resolved = resolveUiLocale({
    cached: null,
    browser: browserLanguages(),
    stored: null,
  })
  return {
    uiLocale: resolved.locale,
    activeTargetLang: null,
    llmConfig: defaultLlmConfig(),
    googleClientId: defaultGoogleClientId(),
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeSettings(persisted: unknown, current: SettingsState): SettingsState {
  if (!isObject(persisted)) return current

  const uiLocale =
    persisted.uiLocale === 'es' || persisted.uiLocale === 'en'
      ? persisted.uiLocale
      : current.uiLocale

  const activeTargetLang =
    typeof persisted.activeTargetLang === 'string' && persisted.activeTargetLang !== ''
      ? persisted.activeTargetLang
      : null

  const llm = isObject(persisted.llmConfig) ? persisted.llmConfig : {}
  const envDefaults = defaultLlmConfig()
  const baseUrl = typeof llm.baseUrl === 'string' ? llm.baseUrl : envDefaults.baseUrl
  const model = typeof llm.model === 'string' ? llm.model : envDefaults.model
  const timeoutMs =
    typeof llm.timeoutMs === 'number' && Number.isFinite(llm.timeoutMs) && llm.timeoutMs > 0
      ? llm.timeoutMs
      : DEFAULT_LLM_CONFIG.timeoutMs

  return {
    uiLocale,
    activeTargetLang,
    llmConfig: { baseUrl, apiKey: envDefaults.apiKey, model, timeoutMs },
    googleClientId:
      typeof persisted.googleClientId === 'string'
        ? persisted.googleClientId
        : defaultGoogleClientId(),
  }
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      ...createInitialSettingsState(),

      setUiLocale: (locale) => {
        if (locale === 'es' || locale === 'en') set({ uiLocale: locale })
      },

      setActiveTargetLang: (langCode) => {
        set({ activeTargetLang: typeof langCode === 'string' && langCode !== '' ? langCode : null })
      },

      setLlmConfig: (patch) => {
        set((state) => {
          const next = { ...state.llmConfig }
          if (typeof patch.baseUrl === 'string') next.baseUrl = patch.baseUrl
          if (typeof patch.apiKey === 'string') next.apiKey = patch.apiKey
          if (typeof patch.model === 'string') next.model = patch.model
          if (typeof patch.timeoutMs === 'number') next.timeoutMs = patch.timeoutMs
          return { llmConfig: next }
        })
      },

      setGoogleClientId: (clientId) => {
        set({ googleClientId: typeof clientId === 'string' ? clientId : '' })
      },

      resetSettings: () => {
        set({ ...createInitialSettingsState() })
      },
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: SETTINGS_STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): PersistedSettings => ({
        uiLocale: state.uiLocale,
        activeTargetLang: state.activeTargetLang,
        llmConfig: {
          baseUrl: state.llmConfig.baseUrl,
          model: state.llmConfig.model,
          timeoutMs: state.llmConfig.timeoutMs,
        },
        googleClientId: state.googleClientId,
      }),
      merge: (persisted, current) => ({ ...current, ...sanitizeSettings(persisted, current) }),
    },
  ),
)
