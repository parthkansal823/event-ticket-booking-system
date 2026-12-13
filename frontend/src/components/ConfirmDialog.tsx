import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { Button } from './Button'

interface Props {
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

// A native <dialog> opened with showModal(), so the browser keeps the rest of the page inert
// (frontend-design.md 7, Dialog and ConfirmDialog). It is on the page only while it is open.
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    // The button that opened the dialog gets focus back when it closes (frontend-design.md 8).
    const opener = document.activeElement
    ref.current?.showModal()
    // The safe button first, so a stray Enter changes nothing (frontend-design.md 7). Done here, not
    // with autoFocus, which React runs before this effect and so before the opener is read.
    cancelRef.current?.focus()
    const dialog = ref.current
    return () => {
      // StrictMode runs this effect twice in development; closing first lets showModal() run again.
      dialog?.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  // Escape is handled here, not left to the browser's own close, so the page decides when the
  // dialog goes and focus always returns the same way.
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onCancel={(event) => event.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <p className="mt-3">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <Button ref={cancelRef} variant="secondary" type="button" onClick={onCancel}>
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
