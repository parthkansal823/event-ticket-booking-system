// Without a locale, Intl uses the browser's language.
export function formatDateTime(iso: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

// A datetime-local value has no zone, and JavaScript reads such a value as local time.
export function localInputToIso(value: string): string {
  return new Date(value).toISOString()
}
