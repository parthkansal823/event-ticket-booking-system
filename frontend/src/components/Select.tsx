import type { SelectHTMLAttributes } from 'react'

// A native <select>, so the keyboard and screen readers work as usual, drawn like the text
// fields: 44 px high, slate-500 border, brand focus ring, and its own chevron in place of the
// browser's arrow, which looked different in every browser (F-229). The label is the caller's.
export function Select({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={`relative ${className}`}>
      <select
        className="block min-h-11 w-full appearance-none rounded-lg border border-slate-500 bg-white py-2 pr-10 pl-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
        {...props}
      >
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-600"
      >
        <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}
