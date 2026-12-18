import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

const controlBase =
  'w-full rounded-control border bg-surface text-[15px] text-ink placeholder:text-muted transition-colors sm:text-sm ' +
  'focus:outline-none focus:ring-3 focus:ring-sage-500/20 disabled:cursor-not-allowed disabled:bg-subtle disabled:text-muted'

function controlState(invalid?: boolean) {
  return invalid
    ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-500/15'
    : 'border-line-strong hover:border-sage-300 focus:border-sage-500'
}

interface FieldWrapperProps {
  label?: ReactNode
  hint?: ReactNode
  error?: string | null
  required?: boolean
  className?: string
  children: (ids: { id: string; describedBy?: string }) => ReactNode
  labelAction?: ReactNode
}

/** Label + control + hint/error, with correct aria wiring. */
export function FieldWrapper({ label, hint, error, required, className, children, labelAction }: FieldWrapperProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = error ? errorId : hint ? hintId : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-label text-ink">
            {label}
            {required && <span className="ml-0.5 text-danger-500" aria-hidden>*</span>}
          </label>
          {labelAction}
        </div>
      )}
      {children({ id, describedBy })}
      {error ? (
        <p id={errorId} className="text-xs font-medium text-danger-500" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-meta">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type CommonProps = { label?: ReactNode; hint?: ReactNode; error?: string | null; wrapperClassName?: string; labelAction?: ReactNode }

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, CommonProps {
  leftIcon?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, wrapperClassName, className, leftIcon, required, labelAction, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required} className={wrapperClassName} labelAction={labelAction}>
      {({ id, describedBy }) => (
        <div className="relative">
          {leftIcon && (
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted [&_svg]:size-4">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={rest.id ?? id}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(controlBase, controlState(!!error), 'h-11 px-3.5 sm:h-10', leftIcon ? 'pl-9' : undefined, className)}
            {...rest}
          />
        </div>
      )}
    </FieldWrapper>
  )
})

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, CommonProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, wrapperClassName, className, required, rows = 3, labelAction, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required} className={wrapperClassName} labelAction={labelAction}>
      {({ id, describedBy }) => (
        <textarea
          ref={ref}
          id={rest.id ?? id}
          rows={rows}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(controlBase, controlState(!!error), 'resize-y px-3.5 py-2.5', className)}
          {...rest}
        />
      )}
    </FieldWrapper>
  )
})

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, CommonProps {
  options: Array<{ value: string; label: string }>
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, wrapperClassName, className, options, required, labelAction, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required} className={wrapperClassName} labelAction={labelAction}>
      {({ id, describedBy }) => (
        <div className="relative">
          <select
            ref={ref}
            id={rest.id ?? id}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(controlBase, controlState(!!error), 'h-11 appearance-none pl-3.5 pr-9 sm:h-10', className)}
            {...rest}
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        </div>
      )}
    </FieldWrapper>
  )
})
