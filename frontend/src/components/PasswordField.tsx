import { useState, type ComponentProps } from 'react'
import { Button } from './Button'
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
        <Button variant="secondary" type="button" onClick={() => setShown((current) => !current)} className="shrink-0">
          {/* The space stays outside the span: a name is built from trimmed parts. */}
          {shown ? 'Hide' : 'Show'} <span className="sr-only">password</span>
        </Button>
      }
    />
  )
}
