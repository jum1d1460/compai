import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { TextArea } from '../ui/TextArea'

export interface ComposerProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly onSend: () => void
  readonly sending: boolean
  readonly disabled: boolean
  readonly autoFocus?: boolean
}

export function Composer({ value, onChange, onSend, sending, disabled, autoFocus = false }: ComposerProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface p-3 ring-1 ring-line">
      <TextArea
        label={t('studio.composer.label')}
        placeholder={t('studio.composer.placeholder')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || sending}
        autoFocus={autoFocus}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault()
            onSend()
          }
        }}
      />
      <div className="flex justify-end">
        <Button onClick={onSend} loading={sending} disabled={disabled || value.trim() === ''}>
          {sending ? t('studio.composer.sending') : t('studio.composer.send')}
        </Button>
      </div>
    </div>
  )
}
