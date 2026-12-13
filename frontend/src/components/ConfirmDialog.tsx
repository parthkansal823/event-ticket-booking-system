import { useEffect, useRef } from 'react'
import { Alert } from './Alert'
import { Button } from './Button'
import { Dialog } from './Dialog'

interface Props {
  title: string
  message: string
  confirmLabel: string
  // The safe choice, named for what it keeps, such as "Keep event" (frontend-design.md 4.6).
  cancelLabel?: string
  // Why the last confirm failed, shown in the dialog so the person can choose again.
  error?: string
  // While the confirmed request runs: the button keeps focus but says so and ignores clicks (NFR-UX-05).
  busy?: boolean
  busyLabel?: string
  // While busy, the safe button and Escape wait too, as the request may still succeed (My Bookings,
  // design 4.5). Opt-in, so the dialogs that do not ask for it keep their behaviour (F-306).
  waitWhileBusy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

// A question with a safe answer and a red one, on the shared Dialog (frontend-design.md 7,
// ConfirmDialog). Escape and the safe button both cancel.
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  error,
  busy = false,
  busyLabel,
  waitWhileBusy = false,
  onConfirm,
  onCancel,
}: Props) {
  const waiting = busy && waitWhileBusy
  const cancel = waiting ? () => undefined : onCancel
  const cancelRef = useRef<HTMLButtonElement>(null)

  // The safe button first, so a stray Enter changes nothing (frontend-design.md 7). Done in an
  // effect, not with autoFocus, which React runs before Dialog's effect reads the opener; this
  // effect runs after Dialog's, as a parent's effects follow their children's.
  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  return (
    <Dialog title={title} onClose={cancel} narrow>
      <p className="mt-3">{message}</p>
      {error && (
        <div className="mt-4">
          <Alert kind="error">{error}</Alert>
        </div>
      )}
      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <Button ref={cancelRef} variant="secondary" type="button" aria-disabled={waiting || undefined} onClick={cancel}>
          {cancelLabel}
        </Button>
        <Button variant="danger" type="button" aria-disabled={busy || undefined} onClick={busy ? undefined : onConfirm}>
          {busy ? busyLabel : confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
