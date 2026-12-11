import { useId, type TextareaHTMLAttributes } from 'react'
import { cn } from './cn'

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly label: string
  readonly error?: string
  readonly help?: string
}

export function TextArea({ label, error, help, className, id, ...rest }: TextAreaProps) {
  const generated = useId()
  const areaId = id ?? generated
  const describedBy = error === undefined && help === undefined ? undefined : `${areaId}-help`
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={areaId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={areaId}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className={cn(
          'min-h-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none',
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
