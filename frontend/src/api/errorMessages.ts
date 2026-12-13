import type { ApiError } from './errors'

// The lines people see for an error, one per element. Decided by code, never by message (F-80).
export function errorLines(_error: Pick<ApiError, 'code' | 'message'>): string[] {
  return []
}
