import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { login } from '../../api/auth'
import { ApiError } from '../../api/errors'
import { errorLines } from '../../api/errorMessages'
import { Alert } from '../../components/Alert'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { PasswordField } from '../../components/PasswordField'
import { TextField } from '../../components/TextField'
import { useSession } from '../../session/useSession'

// location.state can hold anything, so each value is checked before use.
interface LoginState {
  // Set by ProtectedRoute when a 401 ended the session there (frontend-design.md 5, F-110).
  reason?: unknown
  // Set by the Register page after a new account (decision 60).
  email?: unknown
  registered?: unknown
}

// frontend-design.md 4.2. Only the browser's required checks: login never hints at the
// register rules (decision 52).
export function LoginPage() {
  const state = useLocation().state as LoginState | null
  const session = useSession()
  const [email, setEmail] = useState(typeof state?.email === 'string' ? state.email : '')
  const [password, setPassword] = useState('')
  const [serverError, setServerError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // The notes say how the visitor got here; once the form is sent, only its answer shows (F-151).
  const [sent, setSent] = useState(false)
  const passwordField = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // The last answer's alert is about the last send, not this one (F-151).
    setServerError(null)
    setSent(true)
    // Disabled while the request runs, so a double click cannot send it twice (NFR-UX-05).
    setSubmitting(true)
    try {
      // Only the session changes here; GuestRoute then opens the next page (F-101).
      session.login(await login({ email, password }))
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setServerError(error)
      // The email was probably right; the password is typed again (frontend-design.md 4.2).
      if (error.code === 'INVALID_CREDENTIALS') {
        setPassword('')
        passwordField.current?.focus()
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="text-2xl font-semibold md:text-3xl">Log in</h1>
        <div className="mt-4 space-y-4">
          {/* Info and success, not errors, so role="status" (frontend-design.md 4.2 and 7). */}
          {!sent && state?.reason === 'INVALID_TOKEN' && (
            <Alert kind="info">{errorLines({ code: state.reason, message: '' })[0]}</Alert>
          )}
          {!sent && state?.registered === true && <Alert kind="success">Your account is ready. Please log in.</Alert>}
          {/* The text comes from error.code, never from the server's message (frontend-design.md 5). */}
          {serverError && (
            <Alert kind="error">
              {errorLines(serverError).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </Alert>
          )}
          <form onSubmit={submit} className="space-y-4">
            {/* One line for the form, not a mark on each label: every field here is required (F-141). */}
            <p className="text-sm text-slate-600">All fields are required.</p>
            <TextField
              id="login-email"
              label="Email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <PasswordField
              id="login-password"
              ref={passwordField}
              label="Password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Logging in…' : 'Log in'}
            </Button>
          </form>
          <p className="text-sm text-slate-600">
            New here?{' '}
            <Link to="/register" className="font-medium text-brand underline hover:text-brand-hover">
              Create an account
            </Link>
          </p>
        </div>
      </Card>
    </div>
  )
}
