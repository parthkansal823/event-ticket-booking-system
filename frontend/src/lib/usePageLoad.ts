import { useEffect, useRef, useState } from 'react'
import type { ApiError } from '../api/errors'

// Loads a page's data, as the Users page and the Dashboard do (F-212). The caller passes its own
// load function, so this never calls the API itself. key names what is being asked for: when it
// changes, the data is loaded again.
//
// - data: the last answer. It stays on screen while a newer request runs.
// - loading: a newer request is on its way (key differs from the answer's), with no error.
// - error and tryAgain: a failed load, and a fresh try of the same key.
// - update: changes the data on screen, such as a user whose role changed.
//
// An answer that comes after the page has gone, or after a newer request, is dropped (F-72).
export function usePageLoad<T>(load: () => Promise<T>, key: string) {
  // The latest load function, so a page that re-renders with a new one does not load again.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })
  const [answer, setAnswer] = useState<{ data: T; key: string } | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  // Try again bumps it, so the same key loads once more.
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${key} ${attempt}`

  useEffect(() => {
    let current = true
    loadRef.current().then(
      (data) => {
        if (!current) return
        setAnswer({ data, key: requestKey })
        // A good answer ends an older failure, so the two never show together (F-234).
        setError(null)
      },
      (failure: ApiError) => {
        if (current) setError(failure)
      },
    )
    return () => {
      current = false
    }
  }, [requestKey])

  return {
    data: answer?.data ?? null,
    error,
    loading: answer !== null && answer.key !== requestKey && !error,
    tryAgain() {
      setError(null)
      setAttempt((count) => count + 1)
    },
    update(change: (data: T) => T) {
      setAnswer((current) => (current ? { ...current, data: change(current.data) } : current))
    },
  }
}
