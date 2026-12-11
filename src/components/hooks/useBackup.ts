import { useCallback, useState } from 'react'
import type { StoreApi, UseBoundStore } from 'zustand'
import { DEFAULT_NATIVE_LANGUAGE } from '../../config/defaultMemory'
import { memoryFileName, serializeMemoryForDrive } from '../../services/googleDrive'
import { validateBackup, type BackupValidation } from '../../services/memoryBackup'
import type { MemoryStore } from '../../store/useMemoryStore'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { DownloadPort } from '../../types/ui'

type AcceptedBackup = Extract<BackupValidation, { outcome: 'valid' | 'repaired' }>

export type BackupState =
  | { readonly status: 'idle' }
  | { readonly status: 'reading' }
  | { readonly status: 'confirm'; readonly candidate: AcceptedBackup; readonly repaired: boolean }
  | { readonly status: 'applying' }
  | { readonly status: 'success'; readonly repaired: boolean }
  | {
      readonly status: 'failed'
      readonly reason: 'invalid' | 'language_mismatch' | 'apply_failed'
    }

export type BackupExportStatus = 'idle' | 'success' | 'failed'

export interface UseBackupOptions {
  readonly memoryStore: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly downloadBackup: DownloadPort
  readonly now: () => Date
}

export interface BackupController {
  readonly state: BackupState
  readonly exportStatus: BackupExportStatus
  readonly selectFile: (file: File) => Promise<void>
  readonly confirmImport: () => Promise<void>
  readonly cancel: () => void
  readonly exportBackup: () => Promise<void>
  readonly dismissExport: () => void
}

export function useBackup(options: UseBackupOptions): BackupController {
  const { memoryStore, settingsStore, downloadBackup, now } = options
  const [state, setState] = useState<BackupState>({ status: 'idle' })
  const [exportStatus, setExportStatus] = useState<BackupExportStatus>('idle')

  const selectFile = useCallback(
    async (file: File): Promise<void> => {
      setState({ status: 'reading' })
      const langCode = memoryStore.getState().activeTargetLang
      if (langCode === null) {
        setState({ status: 'failed', reason: 'invalid' })
        return
      }
      let raw: string
      try {
        raw = await file.text()
      } catch {
        setState({ status: 'failed', reason: 'invalid' })
        return
      }
      const memory = memoryStore.getState().memory
      const settings = settingsStore.getState()
      const result = validateBackup(raw, {
        langCode,
        uiLocale: settings.uiLocale,
        nativeLanguage: memory?.language_config.native_language ?? DEFAULT_NATIVE_LANGUAGE,
        today: now().toISOString().slice(0, 10),
      })
      if (result.outcome === 'invalid') {
        setState({ status: 'failed', reason: 'invalid' })
        return
      }
      if (result.outcome === 'language_mismatch') {
        setState({ status: 'failed', reason: 'language_mismatch' })
        return
      }
      setState({
        status: 'confirm',
        candidate: result,
        repaired: result.outcome === 'repaired',
      })
    },
    [memoryStore, now, settingsStore],
  )

  const confirmImport = useCallback(async (): Promise<void> => {
    if (state.status !== 'confirm') return
    const candidate = state.candidate
    const repaired = state.repaired
    setState({ status: 'applying' })
    try {
      await memoryStore.getState().replaceMemory(candidate.memory)
      setState({ status: 'success', repaired })
    } catch {
      setState({ status: 'failed', reason: 'apply_failed' })
    }
  }, [memoryStore, state])

  const cancel = useCallback((): void => {
    setState({ status: 'idle' })
  }, [])

  const exportBackup = useCallback(async (): Promise<void> => {
    const memory = memoryStore.getState().memory
    const langCode = memoryStore.getState().activeTargetLang
    if (memory === null || langCode === null) return
    try {
      await downloadBackup(memoryFileName(langCode), serializeMemoryForDrive(memory))
      setExportStatus('success')
    } catch {
      setExportStatus('failed')
    }
  }, [downloadBackup, memoryStore])

  const dismissExport = useCallback((): void => {
    setExportStatus('idle')
  }, [])

  return { state, exportStatus, selectFile, confirmImport, cancel, exportBackup, dismissExport }
}
