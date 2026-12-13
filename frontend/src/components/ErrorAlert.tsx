import type { ReactNode } from 'react'
import { errorLines } from '../api/errorMessages'
import type { ApiError } from '../api/errors'
import { Alert } from './Alert'

// An API error as the user reads it: the lines come from error.code, never from the server's
// message (frontend-design.md 5). Children add to it, such as register's link to log in.
export function ErrorAlert({ error, children }: { error: Pick<ApiError, 'code' | 'message'>; children?: ReactNode }) {
  return (
    <Alert kind="error">
      {errorLines(error).map((line) => (
        <p key={line}>{line}</p>
      ))}
      {children}
    </Alert>
  )
}
