import { apiRequest } from './client'
import type { LoginRequest, LoginResponse, RefreshResponse, RegisterRequest, User } from './types'

// GET /auth/me: the logged-in person, with the role the server holds now (api.md).
export function getMe(): Promise<User> {
  return apiRequest<User>('/auth/me')
}

// POST /auth/register. The body is built field by field, so nothing else is ever sent (decision 34).
export function register({ name, email, password }: RegisterRequest): Promise<User> {
  return apiRequest<User>('/auth/register', { method: 'POST', body: { name, email, password } })
}

// POST /auth/login, with only the email and password. Only a visitor sees the login page, so it
// goes without a token, and its 401 is a wrong password, never an ended session (F-90).
export function login({ email, password }: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', { method: 'POST', body: { email, password } })
}

// POST /auth/refresh: a new access token from the refresh cookie, which the browser sends itself,
// as the app and /api share one origin (F-314). No access token: it may be old or gone.
export function refresh(): Promise<RefreshResponse> {
  return apiRequest<RefreshResponse>('/auth/refresh', { method: 'POST', sendToken: false })
}

// POST /auth/logout (public): the server deletes the refresh token and clears its cookie; 204.
export function logout(): Promise<void> {
  return apiRequest<void>('/auth/logout', { method: 'POST' })
}
