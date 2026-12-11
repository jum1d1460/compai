import { useId, type InputHTMLAttributes } from 'react'
import { cn } from './cn'

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string
  readonly error?: string
  readonly help?: string
}

export function TextField({ label, error, help, className, id, ...rest }: TextFieldProps) {
  const generated = useId()
  const inputId = id ?? generated
  const describedBy = error === undefined && help === undefined ? undefined : `${inputId}-help`
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className={cn(
          'min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:outline-none',
          className,
        )}
        {...rest}
      />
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
