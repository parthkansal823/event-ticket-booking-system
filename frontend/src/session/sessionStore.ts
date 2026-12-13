import type { User } from '../api/types'

// The token and user live only in memory: never localStorage, sessionStorage or a JS cookie.
let token: string | null = null
let user: User | null = null
let onExpired: (() => void) | null = null
let onForbidden: (() => void) | null = null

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
// ends nothing: there was no session for its answer to end (F-90). Nor does one sent with
// another token than the store's: either a 401 already ended that session, so there is one
// logout, or a new login replaced it, and the new session stays.
export function expireSession(sentWith: string | null): void {
  if (sentWith === null || sentWith !== token) return
  token = null
  user = null
  onExpired?.()
}

// Who to tell when a 403 may mean the role changed: SessionProvider, which reloads the user.
export function setOnForbidden(listener: (() => void) | null): void {
  onForbidden = listener
}

// Only a 403 for the session's own token says anything about its role. One for an older token
// came from the session before a new login (F-117).
export function reportForbidden(sentWith: string | null): void {
  if (sentWith !== token) return
  onForbidden?.()
}
