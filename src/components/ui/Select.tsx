import { useId, type SelectHTMLAttributes } from 'react'
import { cn } from './cn'

export interface SelectOption {
  readonly value: string
  readonly label: string
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  readonly label: string
  readonly options: readonly SelectOption[]
  readonly error?: string
  readonly help?: string
}

export function Select({ label, options, error, help, className, id, ...rest }: SelectProps) {
  const generated = useId()
  const selectId = id ?? generated
  const describedBy = error === undefined && help === undefined ? undefined : `${selectId}-help`
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={selectId} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className={cn(
          'min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none',
          className,
        )}
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error === undefined ? null : (
        <p id={describedBy} className="text-sm text-danger">
          {error}
        </p>
      )}
      {error === undefined && help !== undefined ? (
        <p id={describedBy} className="text-xs text-ink-soft">
          {help}
        </p>
      ) : null}
    </div>
  )
}
