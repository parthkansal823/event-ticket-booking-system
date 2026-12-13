import type { Role } from '../api/types'

// Where each role lands (frontend-design.md 2): root only manages users (FR-UI-09).
export function roleHome(role: Role): string {
  return role === 'root' ? '/users' : '/'
}
