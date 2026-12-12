// The token lives only in memory: never localStorage, sessionStorage or a JS cookie.
let token: string | null = null

export function getToken(): string | null {
  return token
}

export function setToken(next: string | null): void {
  token = next
}
