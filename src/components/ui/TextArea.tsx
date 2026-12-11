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
      <label htmlFor={areaId} className="text-sm font-medium text-ink-soft">
        {label}
      </label>
      <textarea
        id={areaId}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy}
        className={cn(
          'min-h-24 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:outline-none',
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
