import { useState } from 'react'

// The page's one clock (decision 65): the time the page opened. Section 13 makes it tick every
// 30 seconds, so a card turns Started while the page is open. Tests fix Date (F-240).
export function useNow(): Date {
  const [now] = useState(() => new Date())
  return now
}
