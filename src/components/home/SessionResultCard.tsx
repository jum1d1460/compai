import { useTranslation } from 'react-i18next'
import type { SessionResultController } from '../hooks/useSessionResult'
import type { LLMError } from '../../types/llm'
import { Button } from '../ui/Button'
import { ErrorBanner } from '../ui/ErrorBanner'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { TextArea } from '../ui/TextArea'

export interface SessionResultCardProps {
  readonly controller: SessionResultController
  readonly onOpenSettings: () => void
}

const LONG_TRANSCRIPT = 12_000

function errorKey(error: LLMError): string {
  if (
    error.code === 'NETWORK_ERROR' &&
    error.httpStatus !== undefined &&
    error.httpStatus >= 400 &&
    error.httpStatus < 500 &&
    error.httpStatus !== 408 &&
    error.httpStatus !== 429
  ) {
    return 'studio.errors.configRejected'
  }
  return error.i18nKey
}

export function SessionResultCard({ controller, onOpenSettings }: SessionResultCardProps) {
  const { t } = useTranslation()
  const { state, transcript, notice } = controller
  const analyzing = state.status === 'analyzing'
  const count = transcript.length
  const noticeNeedsSettings =
    notice === 'config-incomplete' || notice === 'api-key-missing'

  return (
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_2px_8px_rgba(24,34,45,0.04)] sm:p-5">
      <header>
        <h2 className="text-balance font-serif text-xl font-semibold tracking-tight text-ink">
          {t('today.result.title')}
        </h2>
        <p className="mt-1 text-pretty text-sm leading-relaxed text-ink-soft">
          {t('today.result.subtitle')}
        </p>
      </header>

      <div className="flex flex-col gap-2">
        <TextArea
          label={t('today.result.label')}
          placeholder={t('today.result.placeholder')}
          value={transcript}
          disabled={analyzing}
          className="min-h-48"
          onChange={(event) => controller.setTranscript(event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs tabular-nums text-ink-soft">
            {t('today.result.characterCount', { count })}
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              void controller.analyzeAndSave()
            }}
            loading={analyzing}
            className="w-full sm:w-auto"
          >
            {analyzing ? t('today.result.analyzing') : t('today.result.analyze')}
          </Button>
        </div>
      </div>

      {count > LONG_TRANSCRIPT ? (
        <StatusAnnouncer message={t('voice.debrief.longWarning')} tone="error" />
      ) : null}

      {noticeNeedsSettings ? (
        <div className="flex flex-col gap-2 bg-signal/10 p-3 text-sm text-signal sm:flex-row sm:items-center sm:justify-between">
          <p>
            {notice === 'api-key-missing'
              ? t('studio.config.apiKeyMissing')
              : t('studio.config.incomplete')}
          </p>
          <Button variant="secondary" onClick={onOpenSettings}>
            {t('studio.errors.openSettings')}
          </Button>
        </div>
      ) : null}

      {notice === 'saved' ? (
        <StatusAnnouncer message={t('today.result.saved')} tone="success" />
      ) : null}
      {notice === 'empty' ? (
        <StatusAnnouncer message={t('today.result.empty')} />
      ) : null}

      {state.status === 'failed' ? (
        <ErrorBanner
          message={t(errorKey(state.error))}
          actionLabel={
            state.action === 'settings'
              ? t('studio.errors.openSettings')
              : t('studio.errors.retry')
          }
          onAction={
            state.action === 'settings'
              ? onOpenSettings
              : () => {
                  void controller.retry()
                }
          }
          secondaryLabel={
            state.action === 'retry-or-settings'
              ? t('studio.errors.openSettings')
              : undefined
          }
          onSecondary={state.action === 'retry-or-settings' ? onOpenSettings : undefined}
        />
      ) : null}
    </article>
  )
}
