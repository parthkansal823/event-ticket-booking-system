import { apiRequest } from './client'
import type { RegisterRequest, User } from './types'

// GET /auth/me: the logged-in person, with the role the server holds now (api.md).
export function getMe(): Promise<User> {
  return apiRequest<User>('/auth/me')
}

// POST /auth/register. Not built yet: the Register page section adds it.
export function register(details: RegisterRequest): Promise<User> {
  void details
  return Promise.reject(new Error('register is not built yet.'))
}
