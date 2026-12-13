// Shapes from api.md. Trusted, not checked at run time (F-62).
export type Role = 'user' | 'admin' | 'root'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

export interface LoginResponse {
  access_token: string
  user: User
}
