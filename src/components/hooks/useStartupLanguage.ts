import { useEffect, useRef, useState } from 'react'
import type { StoreApi, UseBoundStore } from 'zustand'
import { isValidLanguageCode } from '../../config/languagePresets'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'

export type StartupNotice = 'invalidLanguage' | null

export interface StartupLanguageState {
  readonly targetLanguage: string
  readonly loading: boolean
  readonly loadFailed: boolean
  readonly notice: StartupNotice
}

function fallbackLanguage(settings: SettingsStore): { code: string; notice: StartupNotice } {
  const stored = settings.activeTargetLang
  if (stored !== null && isValidLanguageCode(stored)) {
    return { code: stored, notice: null }
  }
  return { code: 'en-US', notice: stored === null ? null : 'invalidLanguage' }
}

export function useStartupLanguage(
  settingsStore: UseBoundStore<StoreApi<SettingsStore>>,
  memoryStore: UseBoundStore<StoreApi<MemoryStore>>,
): StartupLanguageState {
  const initial = fallbackLanguage(settingsStore.getState())
  const [targetLanguage, setTargetLanguage] = useState(initial.code)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [notice, setNotice] = useState<StartupNotice>(initial.notice)
  const startedRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    if (startedRef.current) {
      return () => {
        mountedRef.current = false
      }
    }
    startedRef.current = true

    const resolved = fallbackLanguage(settingsStore.getState())
    setTargetLanguage(resolved.code)
    setNotice(resolved.notice)
    setLoading(true)

    const run = async (): Promise<void> => {
      try {
        await memoryStore.getState().loadLanguageMemory(resolved.code)
        if (!mountedRef.current) return
        if (memoryStore.getState().activeTargetLang === resolved.code) {
          settingsStore.getState().setActiveTargetLang(resolved.code)
        }
        setLoadFailed(false)
      } catch {
        if (!mountedRef.current) return
        setLoadFailed(true)
      } finally {
        if (mountedRef.current) setLoading(false)
      }
    }

    void run()

    return () => {
      mountedRef.current = false
    }
  }, [memoryStore, settingsStore])

  return { targetLanguage, loading, loadFailed, notice }
}
