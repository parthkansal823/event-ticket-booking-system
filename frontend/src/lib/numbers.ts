// Counts (seats, tickets) are whole numbers well inside Number's range, so Intl is safe here.
// Always en-IN, so counts are grouped like money ("1,00,000"), whatever the browser's language.
const indianGrouping = new Intl.NumberFormat('en-IN')

export function formatCount(count: number): string {
  return indianGrouping.format(count)
}
