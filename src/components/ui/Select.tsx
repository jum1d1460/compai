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
      <label htmlFor={selectId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className={cn(
          'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none',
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
        <p id={describedBy} className="text-sm text-red-700">
          {error}
        </p>
      )}
      {error === undefined && help !== undefined ? (
        <p id={describedBy} className="text-xs text-slate-500">
          {help}
        </p>
      ) : null}
    </div>
  )
}
