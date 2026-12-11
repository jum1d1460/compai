import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it } from 'vitest'
import { SettingsView } from '../../components/views/SettingsView'
import { createI18n } from '../../config/i18n'
import { useSettingsStore } from '../../store/useSettingsStore'

function renderSettings() {
  const i18n = createI18n({ lng: 'en' })
  render(
    <I18nextProvider i18n={i18n}>
      <SettingsView settingsStore={useSettingsStore} />
    </I18nextProvider>,
  )
  return i18n
}

describe('SettingsView', () => {
  beforeEach(() => {
    localStorage.clear()
    useSettingsStore.getState().resetSettings()
  })

  it('rejects a non-https endpoint and does not save', async () => {
    const user = userEvent.setup()
    const i18n = renderSettings()

    await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'http://example.com')
    await user.type(screen.getByLabelText(i18n.t('settings.llm.model.label')), 'model-x')
    await user.click(screen.getByRole('button', { name: i18n.t('settings.save') }))

    expect(screen.getByText(i18n.t('settings.errors.protocol'))).toBeInTheDocument()
    expect(useSettingsStore.getState().llmConfig.baseUrl).toBe('')
  })

  it('renders the translated LLM and Google section headings', () => {
    const i18n = renderSettings()

    expect(
      screen.getByRole('heading', { name: i18n.t('settings.llm.title') }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: i18n.t('settings.google.title') }),
    ).toBeInTheDocument()
  })

  it('focuses the first invalid field when validation fails', async () => {
    const user = userEvent.setup()
    const i18n = renderSettings()

    await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'ftp://nope')
    await user.click(screen.getByRole('button', { name: i18n.t('settings.save') }))

    expect(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label'))).toHaveFocus()
  })

  it('saves non-secret settings and keeps the API key out of localStorage', async () => {
    const user = userEvent.setup()
    const i18n = renderSettings()

    await user.type(screen.getByLabelText(i18n.t('settings.llm.baseUrl.label')), 'https://api.example.com/v1')
    await user.type(screen.getByLabelText(i18n.t('settings.llm.model.label')), 'model-x')
    const timeout = screen.getByLabelText(i18n.t('settings.llm.timeout.label'))
    await user.clear(timeout)
    await user.type(timeout, '45000')
    await user.type(screen.getByLabelText(i18n.t('settings.llm.apiKey.label')), 'secret-value')
    await user.type(
      screen.getByLabelText(i18n.t('settings.google.clientId.label')),
      'client-id.apps.googleusercontent.com',
    )
    await user.click(screen.getByRole('button', { name: i18n.t('settings.save') }))

    expect(screen.getByText(i18n.t('settings.saved'))).toBeInTheDocument()
    const state = useSettingsStore.getState()
    expect(state.llmConfig.baseUrl).toBe('https://api.example.com/v1')
    expect(state.llmConfig.model).toBe('model-x')
    expect(state.llmConfig.apiKey).toBe('secret-value')
    expect(state.llmConfig.timeoutMs).toBe(45000)
    expect(state.googleClientId).toBe('client-id.apps.googleusercontent.com')

    const raw = localStorage.getItem('compai_settings_v1') ?? ''
    expect(raw).not.toContain('secret-value')
    expect(raw).not.toContain('apiKey')
  })
})
