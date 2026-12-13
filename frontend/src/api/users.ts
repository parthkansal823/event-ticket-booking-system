import { apiRequest } from './client'
import type { Role, User } from './types'

// GET /root/users: every user in id order, so root comes first (api.md). The whole list, not a
// page (think.md decision 21).
export function listUsers(): Promise<User[]> {
  return apiRequest<User[]>('/root/users')
}

// PATCH /root/users/{id}/role with only the role. Root's own role can never be set (FR-ROLE-04).
export function changeRole(id: number, role: Exclude<Role, 'root'>): Promise<User> {
  return apiRequest<User>(`/root/users/${id}/role`, { method: 'PATCH', body: { role } })
}
