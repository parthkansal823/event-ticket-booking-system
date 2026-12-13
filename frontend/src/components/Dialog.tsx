import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  // A confirm is narrower than a form (frontend-design.md 7).
  narrow?: boolean
}

// A native <dialog> opened with showModal(), so the browser keeps the rest of the page inert
// (frontend-design.md 7, Dialog). It is on the page only while it is open; the caller's content
// decides where focus starts.
export function Dialog({ title, onClose, children, narrow = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    // The button that opened the dialog gets focus back when it closes (frontend-design.md 8).
    const opener = document.activeElement
    ref.current?.showModal()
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
      onClose()
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onCancel={(event) => event.preventDefault()}
      className={`m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] ${narrow ? 'max-w-md' : 'max-w-lg'} overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50`}
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
