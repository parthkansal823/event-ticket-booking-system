import type { User } from '../api/types'

// The token and user live only in memory: never localStorage, sessionStorage or a JS cookie.
let token: string | null = null
let user: User | null = null

export function getToken(): string | null {
  return token
}

export function setToken(next: string | null): void {
  token = next
}

export function getUser(): User | null {
  return user
}

export function setUser(next: User | null): void {
  user = next
}
