import { useState, type ComponentProps } from 'react'
import { TextField } from './TextField'

type Props = Omit<ComponentProps<typeof TextField>, 'type' | 'action'>

// A TextField whose Show button switches between hidden and shown text (frontend-design.md 7).
// The button says Show or Hide; " password" is for screen readers, so its name stays clear.
export function PasswordField(props: Props) {
  const [shown, setShown] = useState(false)
  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      action={
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          className="min-h-11 shrink-0 rounded-lg border border-slate-500 bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
        >
          {/* The space stays outside the span: a name is built from trimmed parts. */}
          {shown ? 'Hide' : 'Show'} <span className="sr-only">password</span>
        </button>
      }
    />
  )
}
