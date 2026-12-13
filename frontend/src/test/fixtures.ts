import type { LoginResponse, User } from '../api/types'

// The user from api.md's login example.
export const ASHA: User = { id: 2, name: 'Asha', email: 'asha@example.com', role: 'user' }

export const ADMIN: User = { id: 3, name: 'Ravi', email: 'ravi@example.com', role: 'admin' }

export const ROOT: User = { id: 1, name: 'Root', email: 'root@example.com', role: 'root' }

export const ASHA_LOGIN: LoginResponse = { access_token: 'abc.def.ghi', user: ASHA }

export const ROOT_LOGIN: LoginResponse = { access_token: 'root.token.value', user: ROOT }
