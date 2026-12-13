import { useEffect, useRef, useState, type FocusEvent } from 'react'
import { Link } from 'react-router-dom'

const SHOWN_FOR_MS = 5000

interface Props {
  // A new id is a new toast, so the same text twice still gets its own 5 seconds (F-192).
  id: number
  message: string | null
  // A page to go on to after the message, such as My Bookings after booking (frontend-design.md 4.4).
  link?: ToastLink
  onClose: () => void
}

export interface ToastLink {
  to: string
  label: string
}

// The live region is always on the page, so screen readers announce a message put into it
// (frontend-design.md 7, Toast). Bottom of the screen on phones, bottom right from 768 px.
export function Toast({ id, message, link, onClose }: Props) {
  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-20 md:inset-x-auto md:right-6 md:bottom-6 md:w-96">
      {/* Keyed by id, so each toast starts with its own timer and no hover or focus left over
          from one that was closed under the pointer (F-201). */}
      {message && <ToastCard key={id} message={message} link={link} onClose={onClose} />}
    </div>
  )
}

function ToastCard({ message, link, onClose }: { message: string; link?: ToastLink; onClose: () => void }) {
  // The latest onClose, so a page that re-renders with a new function does not restart the timer.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  // The toast waits while the pointer is on it or focus is in it, so it can be read and its
  // Close reached (frontend-design.md 7). Two flags, so leaving one while the other holds still waits.
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const paused = hovered || focused

  useEffect(() => {
    if (paused) return
    const timer = setTimeout(() => onCloseRef.current(), SHOWN_FOR_MS)
    return () => clearTimeout(timer)
  }, [message, paused])

  function onBlur(event: FocusEvent) {
    // Focus moving between elements inside the toast is not leaving it.
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
  }

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 shadow-xl"
    >
      {/* A green check in a soft green circle (design reference); the text carries the meaning. */}
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 text-emerald-700">
          <path d="M5 10.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <p className="flex-1 self-center">
        {message}
        {link && (
          <>
            {' '}
            <Link
              to={link.to}
              className="rounded font-medium text-brand underline underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
            >
              {link.label}
            </Link>
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="-m-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="size-4"
        >
          <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
        </svg>
        <span className="sr-only">Close</span>
      </button>
    </div>
  )
}
