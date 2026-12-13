import { useState } from 'react'
import { errorLines } from '../../api/errorMessages'
import { ApiError } from '../../api/errors'
import { deleteEvent } from '../../api/events'
import type { TicketEvent } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'

interface Props {
  event: TicketEvent
  onClose: () => void
  // Called with the toast's text once the server has deleted it.
  onDeleted: (message: string) => void
  // Called with the page's message when the event is already gone (404).
  onGone: (message: string) => void
}

// Delete's own words for its errors (frontend-design.md 4.6); any other code gets the usual text.
const DELETE_MESSAGES: Partial<Record<string, string>> = {
  EVENT_HAS_BOOKINGS: 'This event has bookings, so it cannot be deleted. Bookings are kept, even cancelled ones.',
  EVENT_STARTED: 'This event has started, so it can no longer be deleted.',
}

// frontend-design.md 4.6, Delete event: asks first, with the safe choice focused.
export function DeleteEventDialog({ event, onClose, onDeleted, onGone }: Props) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function remove() {
    setBusy(true)
    try {
      await deleteEvent(event.id)
    } catch (failure) {
      setBusy(false)
      if (!(failure instanceof ApiError)) throw failure
      // Deleted by another admin meanwhile (frontend-design.md 4.6).
      if (failure.code === 'NOT_FOUND') {
        onGone('This event was already deleted.')
        return
      }
      setError(DELETE_MESSAGES[failure.code] ?? errorLines(failure).join(' '))
      return
    }
    onDeleted('Event deleted.')
  }

  return (
    <ConfirmDialog
      title="Delete event"
      message={`Delete ${event.name} (${event.code})? This cannot be undone.`}
      confirmLabel="Delete event"
      cancelLabel="Keep event"
      error={error}
      busy={busy}
      busyLabel="Deleting…"
      onConfirm={remove}
      onCancel={onClose}
    />
  )
}
