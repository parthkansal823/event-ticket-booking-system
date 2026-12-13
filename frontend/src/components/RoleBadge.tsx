import type { Role } from '../api/types'

// User in neutral slate; admin and root, the roles with more rights, in brand orange
// (frontend-design.md 7, F-178). The word carries the meaning; the colour only adds to it.
const BADGES: Record<Role, { label: string; colours: string }> = {
  user: { label: 'User', colours: 'bg-slate-100 text-slate-700' },
  admin: { label: 'Admin', colours: 'bg-brand-soft text-brand' },
  root: { label: 'Root', colours: 'bg-brand-soft text-brand' },
}

export function RoleBadge({ role }: { role: Role }) {
  const { label, colours } = BADGES[role]
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${colours}`}>{label}</span>
}
