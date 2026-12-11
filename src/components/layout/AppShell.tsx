import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import { requestDriveAccessToken } from '../../services/googleIdentity'
import { createLLMClient } from '../../services/llmClient'
import { LANGUAGE_PRESETS, isValidLanguageCode } from '../../config/languagePresets'
import { useMemoryStore, type MemoryStore } from '../../store/useMemoryStore'
import { useSettingsStore, type SettingsStore } from '../../store/useSettingsStore'
import type { DriveResult, DriveTokenInfo } from '../../types/drive'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import type { UILocale } from '../../types/memory'
import type { ClipboardPort, DownloadPort, ViewId } from '../../types/ui'
import { downloadTextFile } from '../../services/downloadTextFile'
import { ErrorBanner } from '../ui/ErrorBanner'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { useStartupLanguage } from '../hooks/useStartupLanguage'
import { useSyncBadge } from '../hooks/useSyncBadge'
import { AppNav } from './AppNav'
import { TopBar } from './TopBar'
import { WrittenStudioView } from '../views/WrittenStudioView'
import { VoiceBridgeView } from '../views/VoiceBridgeView'
import { SecondBrainWikiView } from '../views/SecondBrainWikiView'
import { SettingsView } from '../views/SettingsView'

export interface AppShellProps {
  readonly memoryStore?: UseBoundStore<StoreApi<MemoryStore>>
  readonly settingsStore?: UseBoundStore<StoreApi<SettingsStore>>
  readonly requestToken?: (clientId: string) => Promise<DriveResult<DriveTokenInfo>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
  readonly clipboard?: ClipboardPort
  readonly downloadBackup?: DownloadPort
  readonly now?: () => Date
  readonly timeZone?: string
}

const defaultClipboard: ClipboardPort = {
  writeText: async (text: string) => {
    if (typeof navigator === 'undefined' || navigator.clipboard === undefined) {
      throw new Error('clipboard_unavailable')
    }
    await navigator.clipboard.writeText(text)
  },
}

export function AppShell({
  memoryStore = useMemoryStore,
  settingsStore = useSettingsStore,
  requestToken = requestDriveAccessToken,
  createClient = createLLMClient,
  clipboard = defaultClipboard,
  downloadBackup = downloadTextFile,
  now = () => new Date(),
  timeZone,
}: AppShellProps) {
  const { t, i18n } = useTranslation()
  const [view, setView] = useState<ViewId>('studio')
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)

  const uiLocale = settingsStore((state) => state.uiLocale)
  const googleClientId = settingsStore((state) => state.googleClientId)
  const setUiLocale = settingsStore((state) => state.setUiLocale)
  const setActiveTargetLang = settingsStore((state) => state.setActiveTargetLang)
  const memory = memoryStore((state) => state.memory)
  const activeTargetLang = memoryStore((state) => state.activeTargetLang)
  const diagnostics = memoryStore((state) => state.diagnostics)
  const startup = useStartupLanguage(settingsStore, memoryStore)
  const sync = useSyncBadge(memoryStore)

  const targetLanguage = activeTargetLang ?? startup.targetLanguage
  const targetOptions = Object.values(LANGUAGE_PRESETS).map((preset) => ({
    value: preset.code,
    label: preset.label,
  }))

  useEffect(() => {
    document.title = t('app.title')
    document.documentElement.lang = uiLocale
  }, [t, i18n.language, uiLocale])

  const handleTargetChange = (code: string): void => {
    if (!isValidLanguageCode(code)) return
    setActiveTargetLang(code)
    void memoryStore
      .getState()
      .loadLanguageMemory(code)
      .catch(() => undefined)
  }

  const handleUiLocaleChange = (next: UILocale): void => {
    setUiLocale(next)
    void i18n.changeLanguage(next)
  }

  const handleConnect = async (): Promise<void> => {
    setConnectError(null)
    if (googleClientId.trim() === '') {
      setConnectError('topbar.drive.settingsRequired')
      setView('settings')
      return
    }
    setConnecting(true)
    try {
      const result = await requestToken(googleClientId)
      if (!result.ok) {
        setConnectError(result.error.i18nKey)
        return
      }
      await memoryStore.getState().connectDrive({ accessToken: result.data.accessToken })
    } catch {
      setConnectError('drive.errors.api')
    } finally {
      setConnecting(false)
    }
  }

  const repaired = diagnostics.filter((diagnostic) => diagnostic.code === 'repaired_field').length
  const dropped = diagnostics.filter((diagnostic) => diagnostic.code === 'dropped_entries').length

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <TopBar
        targetLanguage={targetLanguage}
        targetOptions={targetOptions}
        onTargetLanguageChange={handleTargetChange}
        uiLocale={uiLocale}
        onUiLocaleChange={handleUiLocaleChange}
        timeZone={timeZone}
        sync={sync}
        onConnectDrive={() => {
          void handleConnect()
        }}
        connecting={connecting}
        onOpenSettings={() => setView('settings')}
      />
      <AppNav view={view} onViewChange={setView} />

      <main className="mx-auto flex max-w-6xl flex-col gap-3 px-3 py-4 sm:px-6">
        {startup.notice === 'invalidLanguage' ? (
          <StatusAnnouncer message={t('app.notices.invalidLanguage')} tone="error" />
        ) : null}
        {startup.loading ? <StatusAnnouncer message={t('app.loading')} /> : null}
        {startup.loadFailed ? (
          <ErrorBanner message={t('memory.error.unknown')} actionLabel={t('common.retry')} onAction={() => setView('settings')} />
        ) : null}
        {repaired > 0 ? (
          <StatusAnnouncer message={t('memory.notices.repaired', { count: repaired })} />
        ) : null}
        {dropped > 0 ? (
          <StatusAnnouncer message={t('memory.notices.dropped', { count: dropped })} tone="error" />
        ) : null}
        {connectError === null ? null : (
          <ErrorBanner
            message={t(connectError)}
            actionLabel={t('topbar.drive.openSettings')}
            onAction={() => setView('settings')}
          />
        )}

        <section
          role="tabpanel"
          id="panel-studio"
          aria-labelledby="tab-studio"
          hidden={view !== 'studio'}
        >
          <WrittenStudioView
            memoryStore={memoryStore}
            settingsStore={settingsStore}
            createClient={createClient}
            onOpenSettings={() => setView('settings')}
          />
        </section>
        <section
          role="tabpanel"
          id="panel-voice"
          aria-labelledby="tab-voice"
          hidden={view !== 'voice'}
        >
          <VoiceBridgeView
            memoryStore={memoryStore}
            settingsStore={settingsStore}
            clipboard={clipboard}
            createClient={createClient}
            onOpenSettings={() => setView('settings')}
          />
        </section>
        <section
          role="tabpanel"
          id="panel-wiki"
          aria-labelledby="tab-wiki"
          hidden={view !== 'wiki'}
        >
          <SecondBrainWikiView
            memoryStore={memoryStore}
            settingsStore={settingsStore}
            downloadBackup={downloadBackup}
            now={now}
          />
        </section>
        <section
          role="tabpanel"
          id="panel-settings"
          aria-labelledby="tab-settings"
          hidden={view !== 'settings'}
        >
          <SettingsView settingsStore={settingsStore} createClient={createClient} />
        </section>
        {memory === null && activeTargetLang !== null && !startup.loading ? (
          <p className="sr-only">{t('studio.status.noMemory')}</p>
        ) : null}
      </main>
    </div>
  )
}
