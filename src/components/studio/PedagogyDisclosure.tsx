import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown } from 'lucide-react'
import type { PedagogyConfigPatch } from '../../store/useMemoryStore'
import type { CompAIMemory } from '../../types/memory'
import { cn } from '../ui/cn'
import { PedagogyBar } from './PedagogyBar'

export interface PedagogyDisclosureProps {
  readonly memory: CompAIMemory
  readonly onPatch: (patch: PedagogyConfigPatch) => Promise<void>
  readonly disabled?: boolean
}

export function PedagogyDisclosure({
  memory,
  onPatch,
  disabled = false,
}: PedagogyDisclosureProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { register, domain_context, strictness } = memory.pedagogy_config
  const domain =
    domain_context.trim() === '' ? t('studio.pedagogy.noDomain') : domain_context
  const summary = t('studio.pedagogy.summary', {
    register: t(`register.${register}`),
    domain,
    strictness: t(`strictness.${strictness}`),
  })
  const label = open ? t('studio.pedagogy.hide') : t('studio.pedagogy.show')

  return (
    <div className="rounded-xl border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="pedagogy-controls"
        aria-label={label}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left transition hover:bg-accent-soft/50"
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold text-ink">{label}</span>
          <span className="truncate text-xs text-ink-soft">{summary}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 shrink-0 text-ink-soft transition-transform', open && 'rotate-180')}
        />
      </button>
      {open ? (
        <div id="pedagogy-controls" className="border-t border-line p-3">
          <PedagogyBar
            key={domain_context}
            memory={memory}
            onPatch={onPatch}
            disabled={disabled}
          />
        </div>
      ) : null}
    </div>
  )
}
