import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { register } from '../../api/auth'
import { ApiError } from '../../api/errors'
import { errorLines } from '../../api/errorMessages'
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
    // Exactly these three fields: the API refuses any other with 422 (decision 34).
    // Disabled while the request runs, so a double click cannot send it twice (NFR-UX-05).
    setSubmitting(true)
    try {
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
    <>
      <h1>Create an account</h1>
      {/* The text comes from error.code, never from the server's message (frontend-design.md 5). */}
      {serverError && (
        <div role="alert">
          {errorLines(serverError).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {/* The account exists, so login gets the email as after a new account, without the note. */}
          {serverError.code === 'EMAIL_ALREADY_REGISTERED' && (
            <Link to="/login" state={{ email }}>
              Log in
            </Link>
          )}
        </div>
      )}
      <form onSubmit={submit}>
        <label htmlFor="register-name">Name</label>
        <input
          id="register-name"
          ref={fields.name}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'register-name-error' : undefined}
          autoComplete="name"
          required
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            clearError('name')
          }}
        />
        {errors.name && <p id="register-name-error">{errors.name}</p>}
        <label htmlFor="register-email">Email</label>
        <input
          id="register-email"
          ref={fields.email}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            clearError('email')
          }}
        />
        {errors.email && <p id="register-email-error">{errors.email}</p>}
        <label htmlFor="register-password">Password</label>
        <input
          id="register-password"
          ref={fields.password}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={passwordMessage ? 'register-password-hint register-password-error' : 'register-password-hint'}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            clearError('password')
          }}
        />
        {/* The hint is the short-password error, so only aria-invalid changes; one line, never two. */}
        <p id="register-password-hint">{PASSWORD_HINT}</p>
        {passwordMessage && <p id="register-password-error">{passwordMessage}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </>
  )
}
