import type { LoginResponse, User } from '../api/types'

// The user from api.md's login example.
export const ASHA: User = { id: 2, name: 'Asha', email: 'asha@example.com', role: 'user' }

export const ASHA_LOGIN: LoginResponse = { access_token: 'abc.def.ghi', user: ASHA }
