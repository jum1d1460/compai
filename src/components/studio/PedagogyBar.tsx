import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PedagogyConfigPatch } from '../../store/useMemoryStore'
import type { CompAIMemory, Register, Strictness } from '../../types/memory'
import { Button } from '../ui/Button'
import { Select } from '../ui/Select'
import { TextField } from '../ui/TextField'

export interface PedagogyBarProps {
  readonly memory: CompAIMemory
  readonly onPatch: (patch: PedagogyConfigPatch) => Promise<void>
  readonly disabled?: boolean
}

const REGISTERS: readonly Register[] = ['casual', 'neutral', 'formal']
const STRICTNESS: readonly Strictness[] = ['lenient', 'balanced', 'strict']

export function PedagogyBar({ memory, onPatch, disabled = false }: PedagogyBarProps) {
  const { t } = useTranslation()
  const [domain, setDomain] = useState(memory.pedagogy_config.domain_context)

  const commitDomain = (): void => {
    if (domain === memory.pedagogy_config.domain_context) return
    void onPatch({ domain_context: domain })
  }

  return (
    <section className="rounded-xl bg-white p-3 ring-1 ring-slate-200" aria-label={t('studio.pedagogy.label')}>
      <div className="grid gap-3 md:grid-cols-3">
        <Select
          label={t('studio.pedagogy.register')}
          value={memory.pedagogy_config.register}
          options={REGISTERS.map((value) => ({ value, label: t(`register.${value}`) }))}
          disabled={disabled}
          onChange={(event) => {
            void onPatch({ register: event.target.value as Register })
          }}
        />
        <TextField
          label={t('studio.pedagogy.domain')}
          placeholder={t('studio.pedagogy.domainPlaceholder')}
          value={domain}
          disabled={disabled}
          onChange={(event) => setDomain(event.target.value)}
          onBlur={commitDomain}
        />
        <Select
          label={t('studio.pedagogy.strictness')}
          value={memory.pedagogy_config.strictness}
          options={STRICTNESS.map((value) => ({ value, label: t(`strictness.${value}`) }))}
          disabled={disabled}
          onChange={(event) => {
            void onPatch({ strictness: event.target.value as Strictness })
          }}
        />
      </div>
      <div className="mt-2 flex justify-end">
        <Button variant="secondary" onClick={commitDomain} disabled={disabled}>
          {t('common.confirm')}
        </Button>
      </div>
    </section>
  )
}
