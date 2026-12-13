import { useState, type FormEvent } from 'react'
import { register } from '../../api/auth'

// frontend-design.md 4.1. No noValidate: the browser's required and type="email" checks stay on (F-60).
export function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
          autoComplete="name"
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <label htmlFor="register-email">Email</label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label htmlFor="register-password">Password</label>
        <input
          id="register-password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button type="submit">Create account</button>
      </form>
    </>
  )
}
