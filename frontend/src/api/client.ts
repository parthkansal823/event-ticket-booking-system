// Every request goes through here. The base URL is read on each call, not when the module loads.
export async function apiRequest(path: string): Promise<void> {
  await fetch(`${import.meta.env.VITE_API_BASE_URL}${path}`, {})
}
