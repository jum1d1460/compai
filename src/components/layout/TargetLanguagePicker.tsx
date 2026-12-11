import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isValidLanguageCode } from '../../config/languagePresets'
import { Button } from '../ui/Button'
import { Select, type SelectOption } from '../ui/Select'
import { TextField } from '../ui/TextField'

const CUSTOM = '__custom__'

export interface TargetLanguagePickerProps {
  readonly value: string
  readonly options: readonly SelectOption[]
  readonly onChange: (code: string) => void
  readonly label?: string
  readonly disabled?: boolean
  readonly className?: string
}

export function TargetLanguagePicker({
  value,
  options,
  onChange,
  label,
  disabled = false,
  className,
}: TargetLanguagePickerProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const [customOpen, setCustomOpen] = useState(false)
  const [customCode, setCustomCode] = useState('')
  const [customError, setCustomError] = useState<string | null>(null)

  const selectOptions: SelectOption[] = [...options]
  if (!selectOptions.some((option) => option.value === value)) {
    selectOptions.push({ value, label: value })
  }
  selectOptions.push({ value: CUSTOM, label: t('topbar.targetLanguage.custom') })

  const closeCustom = (): void => {
    setCustomOpen(false)
    setCustomCode('')
    setCustomError(null)
  }

  const applyCustom = (): void => {
    const code = customCode.trim()
    if (!isValidLanguageCode(code)) {
      setCustomError(t('topbar.targetLanguage.invalidCode'))
      return
    }
    closeCustom()
    onChange(code)
  }

  return (
    <div className={className}>
      <Select
        label={label ?? t('topbar.targetLanguage.label')}
        value={customOpen ? CUSTOM : value}
        options={selectOptions}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value
          if (next === CUSTOM) {
            setCustomOpen(true)
            setCustomError(null)
            return
          }
          closeCustom()
          onChange(next)
        }}
      />
      {customOpen ? (
        <div className="mt-2 flex flex-col gap-2 bg-paper p-3">
          <TextField
            id={inputId}
            label={t('topbar.targetLanguage.custom')}
            placeholder={t('topbar.targetLanguage.customPlaceholder')}
            value={customCode}
            error={customError ?? undefined}
            disabled={disabled}
            onChange={(event) => {
              setCustomCode(event.target.value)
              setCustomError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                applyCustom()
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={applyCustom} disabled={disabled}>
              {t('topbar.targetLanguage.apply')}
            </Button>
            <Button variant="ghost" onClick={closeCustom} disabled={disabled}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
