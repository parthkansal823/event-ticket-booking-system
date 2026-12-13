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
        // Inside the field, as tall as it (44 px), in brand text (frontend-design.md 7).
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          className="h-full min-w-16 rounded-r-lg px-3 text-sm font-medium text-brand transition-colors duration-150 ease-out hover:bg-brand-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-ring motion-reduce:transition-none"
        >
          {/* The space stays outside the span: a name is built from trimmed parts. */}
          {shown ? 'Hide' : 'Show'} <span className="sr-only">password</span>
        </button>
      }
    />
  )
}
