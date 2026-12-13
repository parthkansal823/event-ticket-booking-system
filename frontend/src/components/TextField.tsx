import type { InputHTMLAttributes, Ref } from 'react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'aria-invalid' | 'aria-describedby'> {
  id: string
  label: string
  // Shown at all times, below the field.
  hint?: string
  // A message of its own, below the hint.
  error?: string
  // Wrong even without a message of its own: the password's hint is its short-password error (F-129).
  invalid?: boolean
  ref?: Ref<HTMLInputElement>
}

// A visible label above the field, and the hint and error linked by aria-describedby
// (frontend-design.md 7, TextField).
export function TextField({ id, label, hint, error, invalid = Boolean(error), ref, className = '', ...props }: Props) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={`block w-full rounded-lg border border-slate-500 bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring aria-invalid:border-red-700 ${className}`}
        {...props}
      />
      {hint && (
        // Red when the hint itself is the error.
        <p id={hintId} className={`text-sm ${invalid && !error ? 'text-red-700' : 'text-slate-600'}`}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
