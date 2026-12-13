import type { Role, User } from './types'

// Not built yet: the Root users page section adds them.
export function listUsers(): Promise<User[]> {
  return Promise.reject(new Error('listUsers is not built yet.'))
}

export function changeRole(id: number, role: Exclude<Role, 'root'>): Promise<User> {
  void id
  void role
  return Promise.reject(new Error('changeRole is not built yet.'))
}
