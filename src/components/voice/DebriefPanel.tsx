import { useTranslation } from 'react-i18next'
import type { DebriefController } from '../hooks/useVoiceDebrief'
import { llmErrorAction } from '../../services/llmRetry'
import type { LLMError } from '../../types/llm'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ErrorBanner } from '../ui/ErrorBanner'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { TextArea } from '../ui/TextArea'

export interface DebriefPanelProps {
  readonly controller: DebriefController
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

export function DebriefPanel({ controller, onOpenSettings }: DebriefPanelProps) {
  const { t } = useTranslation()
  const { state, transcript, notice } = controller
  const analyzing = state.status === 'analyzing'
  const count = transcript.length

  return (
    <section className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-semibold text-slate-900">{t('voice.debrief.title')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('voice.debrief.description')}</p>
      <div className="mt-3 flex flex-col gap-2">
        <TextArea
          label={t('voice.debrief.title')}
          placeholder={t('voice.debrief.placeholder')}
          value={transcript}
          onChange={(event) => controller.setTranscript(event.target.value)}
          disabled={analyzing}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            {t('voice.debrief.characterCount', { count })}
          </p>
          <Button
            onClick={() => {
              void controller.analyze()
            }}
            loading={analyzing}
            disabled={transcript.trim() === ''}
          >
            {analyzing ? t('voice.debrief.analyzing') : t('voice.debrief.analyze')}
          </Button>
        </div>
        {count > LONG_TRANSCRIPT ? (
          <StatusAnnouncer message={t('voice.debrief.longWarning')} tone="error" />
        ) : null}
        {transcript.trim() === '' && !analyzing ? (
          <p className="text-xs text-slate-500">{t('voice.debrief.emptyTranscript')}</p>
        ) : null}
      </div>

      {notice === 'config-incomplete' || notice === 'api-key-missing' ? (
        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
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

      {notice === 'applied' ? (
        <StatusAnnouncer className="mt-3" message={t('voice.debrief.applied')} tone="success" />
      ) : null}
      {notice === 'no-suggestions' ? (
        <StatusAnnouncer className="mt-3" message={t('voice.debrief.noSuggestions')} />
      ) : null}

      {state.status === 'failed' ? (
        <div className="mt-3">
          <ErrorBanner
            message={t(errorKey(state.error))}
            actionLabel={
              llmErrorAction(state.error) === 'settings'
                ? t('studio.errors.openSettings')
                : t('studio.errors.retry')
            }
            onAction={
              llmErrorAction(state.error) === 'settings'
                ? onOpenSettings
                : () => {
                    void controller.analyze()
                  }
            }
            secondaryLabel={
              llmErrorAction(state.error) === 'retry-or-settings'
                ? t('studio.errors.openSettings')
                : undefined
            }
            onSecondary={llmErrorAction(state.error) === 'retry-or-settings' ? onOpenSettings : undefined}
          />
        </div>
      ) : null}

      {state.status === 'preview' ? (
        <div className="mt-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-slate-900">{t('voice.debrief.previewTitle')}</h3>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('voice.debrief.errors')}
            </h4>
            {state.updates.new_errors.length === 0 ? (
              <p className="text-sm text-slate-500">{t('voice.debrief.noSuggestions')}</p>
            ) : (
              <ul className="mt-1 flex flex-col gap-2">
                {state.updates.new_errors.map((error, index) => (
                  <li
                    key={`${error.pattern}-${index}`}
                    className="rounded-lg border border-slate-200 p-2 text-sm"
                  >
                    <Badge tone="grammar">{t(`category.${error.category}`)}</Badge>
                    <p className="mt-1 text-slate-900">
                      <span className="line-through decoration-red-400">{error.pattern}</span>
                      {' → '}
                      <span className="text-emerald-800">{error.correction}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('voice.debrief.collocations')}
            </h4>
            {state.updates.suggested_collocations.length === 0 ? (
              <p className="text-sm text-slate-500">{t('voice.debrief.noSuggestions')}</p>
            ) : (
              <ul className="mt-1 flex flex-col gap-2">
                {state.updates.suggested_collocations.map((collocation, index) => (
                  <li
                    key={`${collocation.expression}-${index}`}
                    className="rounded-lg border border-slate-200 p-2 text-sm"
                  >
                    <p className="font-medium text-slate-900">{collocation.expression}</p>
                    <p className="text-slate-600">{collocation.meaning}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex justify-end">
            <Button onClick={controller.apply}>{t('voice.debrief.apply')}</Button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
