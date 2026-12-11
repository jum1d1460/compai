import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { TargetLanguagePicker } from '../../components/layout/TargetLanguagePicker'
import { createI18n } from '../../config/i18n'

const OPTIONS = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'de-DE', label: 'Deutsch' },
]

function renderPicker(overrides: Partial<Parameters<typeof TargetLanguagePicker>[0]> = {}) {
  const i18n = createI18n({ lng: 'en' })
  const onChange = vi.fn()
  render(
    <I18nextProvider i18n={i18n}>
      <TargetLanguagePicker
        value="de-DE"
        options={OPTIONS}
        onChange={onChange}
        {...overrides}
      />
    </I18nextProvider>,
  )
  return { i18n, onChange }
}

describe('TargetLanguagePicker', () => {
  it('shows the active language and calls onChange for a preset', async () => {
    const user = userEvent.setup()
    const { i18n, onChange } = renderPicker()
    const select = screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))

    expect(select).toHaveValue('de-DE')
    await user.selectOptions(select, 'en-US')
    expect(onChange).toHaveBeenCalledWith('en-US')
  })

  it('accepts a valid custom language code', async () => {
    const user = userEvent.setup()
    const { i18n, onChange } = renderPicker()
    const select = screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))

    await user.selectOptions(select, '__custom__')
    const input = screen.getByPlaceholderText(
      i18n.t('topbar.targetLanguage.customPlaceholder'),
    )
    await user.type(input, 'pt-BR')
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.targetLanguage.apply') }))

    expect(onChange).toHaveBeenCalledWith('pt-BR')
    expect(
      screen.queryByPlaceholderText(i18n.t('topbar.targetLanguage.customPlaceholder')),
    ).toBeNull()
  })

  it('rejects an invalid custom code with the translated message', async () => {
    const user = userEvent.setup()
    const { i18n, onChange } = renderPicker()
    const select = screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))

    await user.selectOptions(select, '__custom__')
    await user.type(
      screen.getByPlaceholderText(i18n.t('topbar.targetLanguage.customPlaceholder')),
      'not a code',
    )
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.targetLanguage.apply') }))

    expect(screen.getByText(i18n.t('topbar.targetLanguage.invalidCode'))).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps a stored custom code selectable', () => {
    const { i18n } = renderPicker({ value: 'pt-BR' })
    expect(
      screen.getByRole('option', { name: 'pt-BR' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))).toHaveValue('pt-BR')
  })

  it('cancels a custom edit without changing the language', async () => {
    const user = userEvent.setup()
    const { i18n, onChange } = renderPicker()
    await user.selectOptions(
      screen.getByLabelText(i18n.t('topbar.targetLanguage.label')),
      '__custom__',
    )
    await user.type(
      screen.getByPlaceholderText(i18n.t('topbar.targetLanguage.customPlaceholder')),
      'pt-BR',
    )
    await user.click(screen.getByRole('button', { name: i18n.t('common.cancel') }))

    expect(onChange).not.toHaveBeenCalled()
    expect(
      screen.queryByPlaceholderText(i18n.t('topbar.targetLanguage.customPlaceholder')),
    ).toBeNull()
  })
})
