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
    // Grouped in the middle, close together, so the eye finds both at once (F-224).
    <nav aria-label="Pagination" className="flex items-center justify-center gap-2 sm:gap-3">
      <Button
        variant="secondary"
        type="button"
        disabled={offset === 0}
        onClick={() => onPage(Math.max(0, offset - limit))}
        className="gap-1"
      >
        <Chevron direction="left" />
        Previous
      </Button>
      <p className="px-1 text-sm whitespace-nowrap text-slate-600">
        Page {formatCount(page)} of {formatCount(pages)}
      </p>
      {/* The last page is the one whose items reach the total (frontend-design.md 6). */}
      <Button
        variant="secondary"
        type="button"
        disabled={offset + count >= total}
        onClick={() => onPage(offset + limit)}
        className="gap-1"
      >
        Next
        <Chevron direction="right" />
      </Button>
    </nav>
  )
}

// Decorative: the words carry the meaning (frontend-design.md 7).
function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
      <path d={direction === 'left' ? 'M12 5l-5 5 5 5' : 'M8 5l5 5-5 5'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
