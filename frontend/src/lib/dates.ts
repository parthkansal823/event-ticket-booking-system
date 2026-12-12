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

// new Date("2027-01-15") would read the day as UTC, so the parts are passed one by one.
export function startOfLocalDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date).toISOString()
}

export function endOfLocalDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date, 23, 59, 59, 999).toISOString()
}
