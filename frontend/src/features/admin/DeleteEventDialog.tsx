import type { TicketEvent } from '../../api/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'

interface Props {
  event: TicketEvent
  onClose: () => void
}

// frontend-design.md 4.6, Delete event: asks first, with the safe choice focused.
export function DeleteEventDialog({ event, onClose }: Props) {
  return (
    <ConfirmDialog
      title="Delete event"
      message={`Delete ${event.name} (${event.code})? This cannot be undone.`}
      confirmLabel="Delete event"
      cancelLabel="Keep event"
      onConfirm={() => undefined}
      onCancel={onClose}
    />
  )
}
