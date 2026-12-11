import { useEffect, useRef, useState } from 'react'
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
import { localDateKey } from '../../services/sessionCalendar'
import { ErrorBanner } from '../ui/ErrorBanner'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { useStartupLanguage } from '../hooks/useStartupLanguage'
import { useSyncBadge } from '../hooks/useSyncBadge'
import { AppFooter } from './AppFooter'
import { MobileNavDrawer } from './MobileNavDrawer'
import { TopBar } from './TopBar'
import { HomeSessionView } from '../views/HomeSessionView'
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
  const [view, setView] = useState<ViewId>('today')
  const [navOpen, setNavOpen] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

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
  const todayKey = localDateKey(now(), timeZone)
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
    setView('today')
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
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <a
        href="#main-content"
        inert={navOpen}
        className="sr-only z-50 rounded-lg bg-surface px-3 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:ring-2 focus:ring-accent"
      >
        {t('a11y.skipToContent')}
      </a>

      <TopBar
        targetLanguage={targetLanguage}
        targetOptions={targetOptions}
        onTargetLanguageChange={handleTargetChange}
        uiLocale={uiLocale}
        timeZone={timeZone}
        sync={sync}
        onConnectDrive={() => {
          void handleConnect()
        }}
        connecting={connecting}
        onOpenSettings={() => setView('settings')}
        onOpenMenu={() => setNavOpen(true)}
        menuOpen={navOpen}
        triggerRef={menuButtonRef}
      />

      <MobileNavDrawer
        open={navOpen}
        view={view}
        onViewChange={setView}
        onClose={() => setNavOpen(false)}
        uiLocale={uiLocale}
        onUiLocaleChange={handleUiLocaleChange}
        triggerRef={menuButtonRef}
      />

      <main
        id="main-content"
        inert={navOpen}
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 px-3 py-4 sm:px-6 sm:py-6"
      >
        {startup.notice === 'invalidLanguage' ? (
          <StatusAnnouncer message={t('app.notices.invalidLanguage')} tone="error" />
        ) : null}
        {startup.loading ? <StatusAnnouncer message={t('app.loading')} /> : null}
        {startup.loadFailed ? (
          <ErrorBanner
            message={t('memory.error.unknown')}
            actionLabel={t('common.retry')}
            onAction={() => setView('settings')}
          />
        ) : null}
        {repaired > 0 ? (
          <StatusAnnouncer message={t('memory.notices.repaired', { count: repaired })} />
        ) : null}
        {dropped > 0 ? (
          <StatusAnnouncer
            message={t('memory.notices.dropped', { count: dropped })}
            tone="error"
          />
        ) : null}
        {connectError === null ? null : (
          <ErrorBanner
            message={t(connectError)}
            actionLabel={t('topbar.drive.openSettings')}
            onAction={() => setView('settings')}
          />
        )}

        <section aria-label={t(`nav.${view}`)} className="min-w-0">
          {view === 'today' ? (
            <HomeSessionView
              key={`${targetLanguage}:${todayKey}`}
              memoryStore={memoryStore}
              settingsStore={settingsStore}
              createClient={createClient}
              onOpenSettings={() => setView('settings')}
              now={now}
              timeZone={timeZone}
            />
          ) : null}
          {view === 'voice' ? (
            <VoiceBridgeView
              memoryStore={memoryStore}
              settingsStore={settingsStore}
              clipboard={clipboard}
              createClient={createClient}
              onOpenSettings={() => setView('settings')}
            />
          ) : null}
          {view === 'wiki' ? (
            <SecondBrainWikiView
              memoryStore={memoryStore}
              settingsStore={settingsStore}
              downloadBackup={downloadBackup}
              now={now}
            />
          ) : null}
          {view === 'settings' ? (
            <SettingsView settingsStore={settingsStore} createClient={createClient} />
          ) : null}
        </section>

        {memory === null && activeTargetLang !== null && !startup.loading ? (
          <p className="sr-only">{t('studio.status.noMemory')}</p>
        ) : null}
      </main>

      <div inert={navOpen}>
        <AppFooter />
      </div>
    </div>
  )
}
