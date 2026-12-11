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
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className={cn(
          'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none',
          className,
        )}
        {...rest}
      />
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
