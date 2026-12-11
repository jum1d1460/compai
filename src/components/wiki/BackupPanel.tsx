import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { BackupController } from '../hooks/useBackup'
import { Button } from '../ui/Button'
import { ConfirmInline } from '../ui/ConfirmInline'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'

export interface BackupPanelProps {
  readonly controller: BackupController
  readonly memoryLoaded: boolean
  readonly canImport: boolean
}

export function BackupPanel({ controller, memoryLoaded, canImport }: BackupPanelProps) {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const { state, exportStatus } = controller

  const failureMessage =
    state.status === 'failed'
      ? state.reason === 'language_mismatch'
        ? t('wiki.backup.importLanguageMismatch')
        : t('wiki.backup.importError')
      : undefined

  return (
    <section className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-lg font-semibold text-slate-900">{t('wiki.backup.title')}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            void controller.exportBackup()
          }}
          disabled={!memoryLoaded}
        >
          {t('wiki.backup.export')}
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={!canImport}>
          {t('wiki.backup.import')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          aria-label={t('wiki.backup.import')}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file !== undefined) void controller.selectFile(file)
            event.target.value = ''
          }}
        />
      </div>
      {!memoryLoaded ? (
        <p className="mt-2 text-sm text-slate-500">{t('wiki.backup.noMemory')}</p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2">
        {state.status === 'reading' ? <StatusAnnouncer message={t('common.loading')} /> : null}
        {state.status === 'applying' ? (
          <StatusAnnouncer message={t('wiki.backup.importApplying')} />
        ) : null}
        {state.status === 'success' ? (
          <StatusAnnouncer message={t('wiki.backup.importSuccess')} tone="success" />
        ) : null}
        {failureMessage === undefined ? null : (
          <StatusAnnouncer message={failureMessage} tone="error" />
        )}
        {state.status === 'confirm' ? (
          <div className="flex flex-col gap-2">
            {state.repaired ? (
              <StatusAnnouncer
                message={t('wiki.backup.importRepaired', { count: state.candidate.diagnostics.length })}
                tone="error"
              />
            ) : null}
            <ConfirmInline
              question={t('wiki.backup.importConfirm')}
              confirmLabel={t('common.confirm')}
              cancelLabel={t('common.cancel')}
              onConfirm={() => {
                void controller.confirmImport()
              }}
              onCancel={controller.cancel}
            />
          </div>
        ) : null}
        {exportStatus === 'success' ? (
          <StatusAnnouncer message={t('wiki.backup.exportSuccess')} tone="success" />
        ) : null}
        {exportStatus === 'failed' ? (
          <StatusAnnouncer message={t('wiki.backup.exportError')} tone="error" />
        ) : null}
      </div>
    </section>
  )
}
