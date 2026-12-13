import type { ReactNode } from 'react'
import { ErrorIcon } from './ErrorIcon'

// Errors are read out at once (role="alert"); success and info wait their turn (role="status").
// The words carry the meaning; the colour only adds to it (frontend-design.md 7).
const KINDS = {
  error: { role: 'alert', colours: 'border-red-200 bg-red-50 text-red-700' },
  success: { role: 'status', colours: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  info: { role: 'status', colours: 'border-slate-200 bg-slate-100 text-slate-700' },
} as const

export function Alert({ kind, children }: { kind: keyof typeof KINDS; children: ReactNode }) {
  const { role, colours } = KINDS[kind]
  // Only errors get the icon; success and info keep their text as the role element's own children.
  if (kind === 'error') {
    return (
      <div role={role} className={`flex gap-2 rounded-lg border px-3 py-2 text-sm ${colours}`}>
        <ErrorIcon />
        <div>{children}</div>
      </div>
    )
  }
  return (
    <div role={role} className={`rounded-lg border px-3 py-2 text-sm ${colours}`}>
      {children}
    </div>
  )
}
