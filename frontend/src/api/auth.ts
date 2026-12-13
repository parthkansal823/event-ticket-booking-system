import { apiRequest } from './client'
import type { LoginRequest, LoginResponse, RegisterRequest, User } from './types'

// GET /auth/me: the logged-in person, with the role the server holds now (api.md).
export function getMe(): Promise<User> {
  return apiRequest<User>('/auth/me')
}

// POST /auth/register. The body is built field by field, so nothing else is ever sent (decision 34).
export function register({ name, email, password }: RegisterRequest): Promise<User> {
  return apiRequest<User>('/auth/register', { method: 'POST', body: { name, email, password } })
}

// POST /auth/login. Not built yet: the Login page section adds it.
export function login(details: LoginRequest): Promise<LoginResponse> {
  void details
  return Promise.reject(new Error('login is not built yet.'))
}
