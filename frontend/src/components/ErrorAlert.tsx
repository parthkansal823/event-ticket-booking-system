import type { ReactNode } from 'react'
import { errorLines } from '../api/errorMessages'
import type { ApiError } from '../api/errors'
import { Alert } from './Alert'

interface Props {
  error: Pick<ApiError, 'code' | 'message'>
  // A place's own words for some codes, such as Delete's for EVENT_STARTED (frontend-design.md 4.6).
  messages?: Partial<Record<string, string>>
  children?: ReactNode
}

// An API error as the user reads it: the lines come from error.code, never from the server's
// message (frontend-design.md 5). Children add to it, such as register's link to log in.
export function ErrorAlert({ error, messages = {}, children }: Props) {
  const own = messages[error.code]
  return (
    <Alert kind="error">
      {(own ? [own] : errorLines(error)).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {children}
    </Alert>
  )
}
