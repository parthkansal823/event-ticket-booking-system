import type { ReactNode } from 'react'

// White, with a thin border and a small shadow (frontend-design.md 7, Card).
export function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">{children}</div>
}
