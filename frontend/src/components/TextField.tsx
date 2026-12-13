import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { ErrorIcon } from './ErrorIcon'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'aria-invalid' | 'aria-describedby'> {
  id: string
  label: string
  // Shown at all times, below the field.
  hint?: string
  // A message of its own, below the hint.
  error?: string
  // Wrong even without a message of its own: the password's hint is its short-password error (F-129).
  invalid?: boolean
  // A control next to the input, such as the password's Show button.
  action?: ReactNode
  // A sign inside the field on the left, such as ₹ for a price. Decorative: the label says it.
  prefix?: string
  ref?: Ref<HTMLInputElement>
}

// A visible label above the field, and the hint and error linked by aria-describedby
// (frontend-design.md 7, TextField).
export function TextField({
  id,
  label,
  hint,
  error,
  invalid = Boolean(error),
  action,
  prefix,
  ref,
  className = '',
  ...props
}: Props) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      {/* An action, such as the password's Show button, sits inside the field on the right. */}
      <div className="relative">
        <input
          id={id}
          ref={ref}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={`block min-h-11 w-full rounded-lg border border-slate-500 bg-white py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring aria-invalid:border-red-700 ${action ? 'pr-20' : 'pr-3'} ${prefix ? 'pl-8' : 'pl-3'} ${className}`}
          {...props}
        />
        {prefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-600"
          >
            {prefix}
          </span>
        )}
        {action && <div className="absolute inset-y-0 right-0 flex items-center">{action}</div>}
      </div>
      {hint && (
        // Red when the hint itself is the error.
        <p id={hintId} className={`flex gap-1 text-sm ${invalid && !error ? 'text-red-700' : 'text-slate-600'}`}>
          {invalid && !error && <ErrorIcon />}
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex gap-1 text-sm text-red-700">
          <ErrorIcon />
          {error}
        </p>
      )}
    </div>
  )
}
