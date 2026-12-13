import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { register } from '../../api/auth'
import { ApiError } from '../../api/errors'
import { errorLines } from '../../api/errorMessages'
import { Alert } from '../../components/Alert'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { PasswordField } from '../../components/PasswordField'
import { TextField } from '../../components/TextField'
import { PASSWORD_HINT, validateEmail, validateName, validatePassword } from '../../lib/validation'

interface FieldErrors {
  name?: string
  email?: string
  password?: string
}

// frontend-design.md 4.1. No noValidate: the browser's required and type="email" checks stay on (F-60).
export function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<ApiError | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  // In form order, so focus goes to the first field with an error (NFR-UX-04).
  const fields = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  }
  // A password message of its own, such as too long; a short password is shown by the hint.
  const passwordMessage = errors.password === PASSWORD_HINT ? undefined : errors.password

  // A field's error goes once it changes; nothing is checked while typing, only on submit.
  function clearError(field: keyof FieldErrors) {
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // The last answer's alert is about the last send, not this one.
    setServerError(null)
    // The browser has checked required and the email format; these are the API's limits (api.md).
    const found: FieldErrors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validatePassword(password),
    }
    setErrors(found)
    const firstWrong = (['name', 'email', 'password'] as const).find((field) => found[field])
    if (firstWrong) {
      fields[firstWrong].current?.focus()
      return
    }
    // Disabled while the request runs, so a double click cannot send it twice (NFR-UX-05).
    setSubmitting(true)
    try {
      // Exactly these three fields: the API refuses any other with 422 (decision 34).
      await register({ name: name.trim(), email, password })
      // The email goes in location.state, never in the URL, so it stays out of history and
      // server logs (decision 60).
      navigate('/login', { state: { email, registered: true } })
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setServerError(error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="text-2xl font-semibold md:text-3xl">Create an account</h1>
        <div className="mt-4 space-y-4">
          {/* The text comes from error.code, never from the server's message (frontend-design.md 5). */}
          {serverError && (
            <Alert kind="error">
              {errorLines(serverError).map((line) => (
                <p key={line}>{line}</p>
              ))}
              {/* The account exists, so login gets the email as after a new account, without the note. */}
              {serverError.code === 'EMAIL_ALREADY_REGISTERED' && (
                <Link to="/login" state={{ email }} className="font-medium underline">
                  Log in
                </Link>
              )}
            </Alert>
          )}
          <form onSubmit={submit} className="space-y-4">
            {/* One line for the form, not a mark on each label: every field here is required (F-141). */}
            <p className="text-sm text-slate-600">All fields are required.</p>
            <TextField
              id="register-name"
              ref={fields.name}
              label="Name"
              error={errors.name}
              autoComplete="name"
              required
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                clearError('name')
              }}
            />
            <TextField
              id="register-email"
              ref={fields.email}
              label="Email"
              error={errors.email}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                clearError('email')
              }}
            />
            {/* The hint is the short-password error, so only aria-invalid changes; one line, never two. */}
            <PasswordField
              id="register-password"
              ref={fields.password}
              label="Password"
              hint={PASSWORD_HINT}
              error={passwordMessage}
              invalid={Boolean(errors.password)}
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                clearError('password')
              }}
            />
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Creating account…' : 'Create account'}
            </Button>
          </form>
          <p className="text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand underline hover:text-brand-hover">
              Log in
            </Link>
          </p>
        </div>
      </Card>
    </div>
  )
}
