import type { Page } from '../api/types'
import { formatCount } from './numbers'

// "Showing 21–40 of 45 events": which items of a list are on screen (frontend-design.md 6). The
// noun is the list's own, such as event or booking, with its plural.
export function resultLine({ items, total, offset }: Page<unknown>, noun: { one: string; many: string }): string {
  const shown = `${formatCount(offset + 1)}–${formatCount(offset + items.length)}`
  return `Showing ${shown} of ${formatCount(total)} ${total === 1 ? noun.one : noun.many}`
}
