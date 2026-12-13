import { useEffect, useRef } from 'react'

const SHOWN_FOR_MS = 5000

interface Props {
  message: string | null
  onClose: () => void
}

// The live region is always on the page, so screen readers announce a message put into it
// (frontend-design.md 7, Toast). Bottom of the screen on phones, bottom right from 768 px.
export function Toast({ message, onClose }: Props) {
  // The latest onClose, so a page that re-renders with a new function does not restart the timer.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => onCloseRef.current(), SHOWN_FOR_MS)
    return () => clearTimeout(timer)
  }, [message])

  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-20 md:inset-x-auto md:right-6 md:bottom-6 md:w-96">
      {message && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 shadow-xl">
          {message}
        </div>
      )}
    </div>
  )
}
