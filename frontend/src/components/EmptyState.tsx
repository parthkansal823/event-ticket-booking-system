import type { ReactNode } from 'react'

// One sentence, and an optional action, centred in a dashed box (frontend-design.md 7, EmptyState).
export function EmptyState({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
      <p className="text-slate-600">{message}</p>
      {children}
    </div>
  )
}
