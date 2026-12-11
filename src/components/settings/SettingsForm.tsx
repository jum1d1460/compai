import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StoreApi, UseBoundStore } from 'zustand'
import { testLLMConnection } from '../../services/llmClient'
import type { SettingsStore } from '../../store/useSettingsStore'
import type { LLMClient, LLMClientConfig } from '../../types/llm'
import { Button } from '../ui/Button'
import { StatusAnnouncer } from '../ui/StatusAnnouncer'
import { TextField } from '../ui/TextField'

export interface SettingsFormProps {
  readonly settingsStore: UseBoundStore<StoreApi<SettingsStore>>
  readonly createClient?: (config: LLMClientConfig) => LLMClient
}

interface ConnectionState {
  readonly status: 'idle' | 'testing' | 'ok' | 'error'
  readonly message?: string
}

interface Draft {
  readonly baseUrl: string
  readonly apiKey: string
  readonly model: string
  readonly timeoutMs: string
  readonly googleClientId: string
}

function isAllowedBaseUrl(value: string): boolean {
  return (
    value.startsWith('https://') ||
    value.startsWith('http://localhost') ||
    value.startsWith('http://127.0.0.1')
  )
}

export function SettingsForm({ settingsStore, createClient }: SettingsFormProps) {
  const { t } = useTranslation()
  const formId = useId()
  const fieldIds = {
    baseUrl: `${formId}-baseUrl`,
    apiKey: `${formId}-apiKey`,
    model: `${formId}-model`,
    timeoutMs: `${formId}-timeoutMs`,
    googleClientId: `${formId}-googleClientId`,
  } as const
  const current = settingsStore.getState()
  const [draft, setDraft] = useState<Draft>({
    baseUrl: current.llmConfig.baseUrl,
    apiKey: current.llmConfig.apiKey,
    model: current.llmConfig.model,
    timeoutMs: String(current.llmConfig.timeoutMs),
    googleClientId: current.googleClientId,
  })
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({})
  const [saved, setSaved] = useState(false)
  const [connection, setConnection] = useState<ConnectionState>({ status: 'idle' })
  const requestId = useRef(0)

  useEffect(() => {
    return () => {
      requestId.current += 1
    }
  }, [])

  const update = (field: keyof Draft, value: string): void => {
    requestId.current += 1
    setConnection({ status: 'idle' })
    setDraft((previous) => ({ ...previous, [field]: value }))
    setSaved(false)
  }

  const validate = (): boolean => {
    const next: Partial<Record<keyof Draft, string>> = {}
    const baseUrl = draft.baseUrl.trim()
    const model = draft.model.trim()
    const timeout = Number(draft.timeoutMs)
    if (baseUrl === '') next.baseUrl = t('settings.errors.baseUrl')
    else if (!isAllowedBaseUrl(baseUrl)) next.baseUrl = t('settings.errors.protocol')
    if (model === '') next.model = t('settings.errors.model')
    if (!Number.isFinite(timeout) || timeout <= 0) next.timeoutMs = t('settings.errors.timeout')
    setErrors(next)
    const firstInvalid = (['baseUrl', 'model', 'timeoutMs'] as const).find(
      (field) => next[field] !== undefined,
    )
    if (firstInvalid === undefined) return true
    document.getElementById(fieldIds[firstInvalid])?.focus()
    return false
  }

  const save = (): void => {
    if (!validate()) return
    settingsStore.getState().setLlmConfig({
      baseUrl: draft.baseUrl.trim(),
      apiKey: draft.apiKey,
      model: draft.model.trim(),
      timeoutMs: Number(draft.timeoutMs),
    })
    settingsStore.getState().setGoogleClientId(draft.googleClientId.trim())
    setSaved(true)
  }

  const testConnection = async (): Promise<void> => {
    if (!validate()) return
    const id = requestId.current + 1
    requestId.current = id
    setConnection({ status: 'testing' })
    const config: LLMClientConfig = {
      baseUrl: draft.baseUrl.trim(),
      apiKey: draft.apiKey,
      model: draft.model.trim(),
      timeoutMs: Number(draft.timeoutMs),
    }
    try {
      const result = await testLLMConnection(
        config,
        createClient === undefined ? undefined : { createClient },
      )
      if (id !== requestId.current) return
      if (result.ok) {
        setConnection({
          status: 'ok',
          message: t('settings.connection.ok', { model: config.model }),
        })
        return
      }
      if (result.error.code === 'NETWORK_ERROR' && result.error.httpStatus === 400) {
        setConnection({ status: 'error', message: t('settings.connection.rejected') })
        return
      }
      setConnection({ status: 'error', message: t(result.error.i18nKey) })
    } catch {
      if (id !== requestId.current) return
      setConnection({ status: 'error', message: t('settings.connection.error') })
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{t('settings.llm.title')}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            id={fieldIds.baseUrl}
            label={t('settings.llm.baseUrl.label')}
            placeholder={t('settings.llm.baseUrl.placeholder')}
            help={t('settings.llm.baseUrl.help')}
            error={errors.baseUrl}
            value={draft.baseUrl}
            onChange={(event) => update('baseUrl', event.target.value)}
            autoComplete="url"
          />
          <TextField
            id={fieldIds.model}
            label={t('settings.llm.model.label')}
            placeholder={t('settings.llm.model.placeholder')}
            help={t('settings.llm.model.help')}
            error={errors.model}
            value={draft.model}
            onChange={(event) => update('model', event.target.value)}
            autoComplete="off"
          />
          <TextField
            id={fieldIds.apiKey}
            label={t('settings.llm.apiKey.label')}
            placeholder={t('settings.llm.apiKey.placeholder')}
            help={t('settings.llm.apiKey.help')}
            type="password"
            autoComplete="off"
            value={draft.apiKey}
            onChange={(event) => update('apiKey', event.target.value)}
          />
          <TextField
            id={fieldIds.timeoutMs}
            label={t('settings.llm.timeout.label')}
            help={t('settings.llm.timeout.help')}
            error={errors.timeoutMs}
            inputMode="numeric"
            value={draft.timeoutMs}
            onChange={(event) => update('timeoutMs', event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => void testConnection()}
            loading={connection.status === 'testing'}
          >
            {connection.status === 'testing'
              ? t('settings.connection.testing')
              : t('settings.connection.test')}
          </Button>
          {connection.status === 'testing' ? (
            <StatusAnnouncer message={t('settings.connection.testing')} />
          ) : null}
          {connection.message === undefined ? null : (
            <StatusAnnouncer
              message={connection.message}
              tone={connection.status === 'ok' ? 'success' : 'error'}
            />
          )}
        </div>
        <p className="text-xs text-slate-500">{t('settings.connection.hint')}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{t('settings.google.title')}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            id={fieldIds.googleClientId}
            label={t('settings.google.clientId.label')}
            placeholder={t('settings.google.clientId.placeholder')}
            help={t('settings.google.clientId.help')}
            value={draft.googleClientId}
            onChange={(event) => update('googleClientId', event.target.value)}
            autoComplete="off"
          />
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">{t('settings.save')}</Button>
        <StatusAnnouncer message={saved ? t('settings.saved') : undefined} tone="success" />
      </div>
      <p className="text-xs text-slate-500">{t('settings.security.note')}</p>
    </form>
  )
}
