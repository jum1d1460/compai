import { useTranslation } from 'react-i18next'
import { Copy } from 'lucide-react'
import { Button } from '../ui/Button'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import type { VoiceCopyState } from './types'

export interface PromptPreviewProps {
  readonly prompt: string
  readonly copyState: VoiceCopyState
  readonly onCopy: () => void
  readonly disabled: boolean
}

export function PromptPreview({ prompt, copyState, onCopy, disabled }: PromptPreviewProps) {
  const { t } = useTranslation()
  return (
    <section className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('voice.prompt.title')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('voice.prompt.description')}</p>
        </div>
        <Button onClick={onCopy} disabled={disabled} aria-label={t('a11y.copyPrompt')}>
          <Copy aria-hidden="true" className="h-4 w-4" />
          {t('voice.copy.idle')}
        </Button>
      </div>
      <pre
        aria-label={t('voice.prompt.aria')}
        className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"
      >
        {prompt}
      </pre>
      <div className="mt-2">
        <StatusAnnouncer
          message={
            copyState === 'copied'
              ? t('voice.copy.success')
              : copyState === 'failed'
                ? t('voice.copy.error')
                : undefined
          }
          tone={copyState === 'failed' ? 'error' : 'success'}
        />
      </div>
    </section>
  )
}
