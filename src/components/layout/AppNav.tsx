import { useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { ViewId } from '../../types/ui'
import { cn } from '../ui/cn'

const VIEWS: readonly ViewId[] = ['studio', 'voice', 'wiki', 'settings']

export interface AppNavProps {
  readonly view: ViewId
  readonly onViewChange: (view: ViewId) => void
}

export function AppNav({ view, onViewChange }: AppNavProps) {
  const { t } = useTranslation()
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const focusAndSelect = (index: number): void => {
    const next = VIEWS[index]
    if (next === undefined) return
    onViewChange(next)
    refs.current[index]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      focusAndSelect((index + 1) % VIEWS.length)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      focusAndSelect((index - 1 + VIEWS.length) % VIEWS.length)
    } else if (event.key === 'Home') {
      event.preventDefault()
      focusAndSelect(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      focusAndSelect(VIEWS.length - 1)
    }
  }

  return (
    <nav className="border-b border-slate-200 bg-white">
      <div
        role="tablist"
        aria-label={t('nav.label')}
        className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 py-2 sm:px-6"
      >
        {VIEWS.map((item, index) => {
          const selected = item === view
          return (
            <button
              key={item}
              ref={(element) => {
                refs.current[index] = element
              }}
              role="tab"
              id={`tab-${item}`}
              aria-selected={selected}
              aria-controls={`panel-${item}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onViewChange(item)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                'whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition',
                selected
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              {t(`nav.${item}`)}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
