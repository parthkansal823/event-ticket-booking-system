import { formatCount } from '../lib/numbers'
import { Button } from './Button'

interface Props {
  offset: number
  // How many items the shown page has.
  count: number
  limit: number
  total: number
  onPage: (offset: number) => void
}

// Previous and Next in words, with "Page 2 of 3" between them (frontend-design.md 6 and 7).
export function Pagination({ offset, count, limit, total, onPage }: Props) {
  const page = Math.floor(offset / limit) + 1
  const pages = Math.ceil(total / limit)
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      <Button
        variant="secondary"
        type="button"
        disabled={offset === 0}
        onClick={() => onPage(Math.max(0, offset - limit))}
      >
        Previous
      </Button>
      <p className="text-sm text-slate-600">
        Page {formatCount(page)} of {formatCount(pages)}
      </p>
      {/* The last page is the one whose items reach the total (frontend-design.md 6). */}
      <Button
        variant="secondary"
        type="button"
        disabled={offset + count >= total}
        onClick={() => onPage(offset + limit)}
      >
        Next
      </Button>
    </nav>
  )
}
