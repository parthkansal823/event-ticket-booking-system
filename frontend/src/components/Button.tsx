import type { ButtonHTMLAttributes, Ref } from 'react'

// Shared by both: 44 px high, the brand focus ring, and a reason-keeping disabled look. aria-disabled
// looks the same: it is for a button that must keep focus while it waits (F-192). Its hover is named
// too, so the variants' hover colours never show on it, whatever order the CSS rules come in (F-204).
const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-lg font-medium transition-colors duration-150 ease-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-100 aria-disabled:text-slate-600 aria-disabled:hover:bg-slate-100'

const VARIANTS = {
  // The main action (frontend-design.md 7). White text only on brand orange-700 or darker:
  // lighter oranges are below 4.5:1 (F-140).
  primary: 'bg-brand px-4 py-2 text-base text-white hover:bg-brand-hover',
  // Everything else, such as Menu, Log out and Show: white with a slate-500 border (F-172).
  secondary: 'border border-slate-500 bg-white px-3 text-sm text-slate-900 hover:bg-brand-soft',
  // Only in confirm dialogs, beside a secondary Cancel, and always naming its action: red-600 and
  // the brand orange are close in hue (F-140). White on red-600 is 4.77:1.
  danger: 'bg-red-600 px-4 py-2 text-base text-white hover:bg-red-700',
  // A quiet action in a row of them, such as an admin's Edit on a card (frontend-design.md 7, Event
  // card look): brand text, no border, tinted on hover.
  ghost: 'px-3 text-sm text-brand hover:bg-brand-soft',
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
  // React 19 passes ref as a prop; the Menu button needs it to take focus back.
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'primary', className = '', ...props }: Props) {
  return <button className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />
}
