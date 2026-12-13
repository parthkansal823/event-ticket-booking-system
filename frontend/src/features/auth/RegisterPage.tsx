import { useState, type FormEvent } from 'react'
import { register } from '../../api/auth'
import { validateEmail, validateName, validatePassword } from '../../lib/validation'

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // The browser has checked required and the email format; these are the API's limits (api.md).
    const found: FieldErrors = {
      name: validateName(name),
      email: validateEmail(email),
      password: validatePassword(password),
    }
    setErrors(found)
    if (found.name || found.email || found.password) return
    // Exactly these three fields: the API refuses any other with 422 (decision 34).
    void register({ name: name.trim(), email, password })
  }

  return (
    <>
      <h1>Create an account</h1>
      <form onSubmit={submit}>
        <label htmlFor="register-name">Name</label>
        <input
          id="register-name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'register-name-error' : undefined}
          autoComplete="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {errors.name && <p id="register-name-error">{errors.name}</p>}
        <label htmlFor="register-email">Email</label>
        <input
          id="register-email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'register-email-error' : undefined}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        {errors.email && <p id="register-email-error">{errors.email}</p>}
        <label htmlFor="register-password">Password</label>
        <input
          id="register-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? 'register-password-error' : undefined}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {errors.password && <p id="register-password-error">{errors.password}</p>}
        <button type="submit">Create account</button>
      </form>
    </>
  )
}
