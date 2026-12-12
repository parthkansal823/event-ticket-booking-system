import { getToken } from '../session/sessionStore'

// Every request goes through here. The base URL is read on each call, not when the module loads.
export async function apiRequest(path: string): Promise<void> {
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  // Without it, requests would go to "undefined/..." or to the frontend's own address.
  if (!baseUrl) throw new Error('VITE_API_BASE_URL is not set. Copy .env.example to .env.')
  const token = getToken()
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  await fetch(`${baseUrl}${path}`, { headers })
}
