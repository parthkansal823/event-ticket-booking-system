export const CURRENCY_SYMBOL = '₹'

// Grouped by hand on the string, never through Number, so no amount loses precision.
// Indian grouping, as en-IN does: the last three digits, then groups of two.
function groupIndian(whole: string): string {
  if (whole.length <= 3) return whole
  const lastThree = whole.slice(-3)
  const rest = whole.slice(0, -3)
  const pairs = rest.replace(/\B(?=(\d{2})+$)/g, ',')
  return `${pairs},${lastThree}`
}

export function formatMoney(amount: string): string {
  const [whole, fraction] = amount.split('.')
  return `${CURRENCY_SYMBOL}${groupIndian(whole)}.${fraction}`
}
