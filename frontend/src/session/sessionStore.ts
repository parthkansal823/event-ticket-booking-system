import type { User } from '../api/types'

// The token and user live only in memory: never localStorage, sessionStorage or a JS cookie.
let token: string | null = null
let user: User | null = null
let onExpired: (() => void) | null = null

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

// Who to tell when the session ends on a 401 INVALID_TOKEN: SessionProvider, which opens login.
export function setOnExpired(listener: (() => void) | null): void {
  onExpired = listener
}

// The client passes the token the failed request was sent with. A request sent without one
// ends nothing: there was no session for its answer to end (F-90). Once a 401 has ended the
// session, the other requests that were in flight end nothing more, so there is one logout.
export function expireSession(sentWith: string | null): void {
  if (sentWith === null || token === null) return
  token = null
  user = null
  onExpired?.()
}
