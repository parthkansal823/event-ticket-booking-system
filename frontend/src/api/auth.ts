import { apiRequest } from './client'
import type { RegisterRequest, User } from './types'

// GET /auth/me: the logged-in person, with the role the server holds now (api.md).
export function getMe(): Promise<User> {
  return apiRequest<User>('/auth/me')
}

// POST /auth/register. The body is built field by field, so nothing else is ever sent (decision 34).
export function register({ name, email, password }: RegisterRequest): Promise<User> {
  return apiRequest<User>('/auth/register', { method: 'POST', body: { name, email, password } })
}
