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

// Prices from the API always have two decimals, such as "4500.00".
function toCents(amount: string): bigint {
  const [whole, fraction] = amount.split('.')
  return BigInt(whole + fraction)
}

function fromCents(cents: bigint): string {
  const digits = cents.toString().padStart(3, '0')
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`
}

export function multiplyMoney(price: string, tickets: number): string {
  return fromCents(toCents(price) * BigInt(tickets))
}

export function formatEventPrice(price: string): string {
  return toCents(price) === 0n ? 'Free' : formatMoney(price)
}

export function isMinPriceAfterMax(min: string, max: string): boolean {
  return toCents(min) > toCents(max)
}
