import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'

interface Props {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
}

// A native <dialog> opened with showModal(), so the browser keeps the rest of the page inert
// (frontend-design.md 7, Dialog and ConfirmDialog). It is on the page only while it is open.
export function ConfirmDialog({ title, message, confirmLabel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <p className="mt-3">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <Button variant="secondary" type="button">
          Cancel
        </Button>
        {/* The risky action is red (frontend-design.md 7). */}
        <Button type="button" onClick={onConfirm} className="bg-red-700 hover:bg-red-800">
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
