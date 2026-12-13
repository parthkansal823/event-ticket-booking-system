import { deleteEvent } from '../../api/events'
import type { TicketEvent } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'

interface Props {
  event: TicketEvent
  onClose: () => void
  // Called with the toast's text once the server has deleted it.
  onDeleted: (message: string) => void
}

// frontend-design.md 4.6, Delete event: asks first, with the safe choice focused.
export function DeleteEventDialog({ event, onClose, onDeleted }: Props) {
  async function remove() {
    await deleteEvent(event.id)
    onDeleted('Event deleted.')
  }

  return (
    <ConfirmDialog
      title="Delete event"
      message={`Delete ${event.name} (${event.code})? This cannot be undone.`}
      confirmLabel="Delete event"
      cancelLabel="Keep event"
      onConfirm={remove}
      onCancel={onClose}
    />
  )
}
