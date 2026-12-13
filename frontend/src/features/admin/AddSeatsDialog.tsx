import { useState, type FormEvent } from 'react'
import { addSeats } from '../../api/events'
import type { TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { TextField } from '../../components/TextField'
import { formatCount } from '../../lib/numbers'

interface Props {
  event: TicketEvent
  onClose: () => void
  // Called with the event as the server now has it, to put on its card.
  onAdded: (event: TicketEvent) => void
}

// frontend-design.md 4.6, Add seats: a small dialog with the seats now and the number to add.
export function AddSeatsDialog({ event, onClose, onAdded }: Props) {
  const [seats, setSeats] = useState('')

  async function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault()
    onAdded(await addSeats(event.id, Number(seats)))
  }

  return (
    <Dialog title="Add seats" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <p>Currently {formatCount(event.seats_available)} seats left.</p>
        <TextField
          id="add-seats"
          label="Seats to add"
          type="number"
          min={1}
          required
          value={seats}
          onChange={(change) => setSeats(change.target.value)}
        />
        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add seats</Button>
        </div>
      </form>
    </Dialog>
  )
}
