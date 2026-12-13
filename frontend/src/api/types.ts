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

export interface RegisterRequest {
  name: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}
