import { useTranslation } from 'react-i18next'
import type { LLMError } from '../../types/llm'
import type { LLMAction } from '../../services/llmRetry'
import { Button } from '../ui/Button'
import { ErrorBanner } from '../ui/ErrorBanner'
import type { StudioNotice } from '../hooks/useStudioTurn'

export interface StudioBannerProps {
  readonly notice: StudioNotice
  readonly error?: LLMError | null
  readonly action?: LLMAction | null
  readonly onRetry?: () => void
  readonly onSettings: () => void
}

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

export function StudioBanner({ notice, error, action, onRetry, onSettings }: StudioBannerProps) {
  const { t } = useTranslation()

  if (error !== undefined && error !== null) {
    return (
      <ErrorBanner
        message={t(errorKey(error))}
        actionLabel={
          action === 'settings'
            ? t('studio.errors.openSettings')
            : action === 'retry'
              ? t('studio.errors.retry')
              : t('studio.errors.retry')
        }
        onAction={action === 'settings' ? onSettings : onRetry}
        secondaryLabel={
          action === 'retry-or-settings' ? t('studio.errors.openSettings') : undefined
        }
        onSecondary={action === 'retry-or-settings' ? onSettings : undefined}
      />
    )
  }

  if (notice === null) return null

  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{notice === 'api-key-missing' ? t('studio.config.apiKeyMissing') : t('studio.config.incomplete')}</p>
      <Button variant="secondary" onClick={onSettings}>
        {t('studio.errors.openSettings')}
      </Button>
    </div>
  )
}
