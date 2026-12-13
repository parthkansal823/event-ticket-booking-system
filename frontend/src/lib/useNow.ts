import { useEffect, useState } from 'react'

// The page's one clock (decision 65): read again every 30 seconds, so a card turns Started while
// the page is open, up to 30 seconds late; the server's 409 EVENT_STARTED covers that gap.
// The interval goes when the page closes. Tests fix or move Date (F-240).
export function useNow(every = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), every)
    return () => clearInterval(timer)
  }, [every])
  return now
}
