import type { ButtonHTMLAttributes } from 'react'

// The primary button (frontend-design.md 7). White text only on brand orange-700 or darker:
// lighter oranges are below 4.5:1 (F-140). At least 44 px high.
export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 py-2 text-base font-medium text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 ${className}`}
      {...props}
    />
  )
}
