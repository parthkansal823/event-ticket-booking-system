import type { Category } from '../../api/types'

// The five categories in api.md, with the words people see.
export const CATEGORY_LABELS: Record<Category, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
  other: 'Other',
}

// Dark text on a light tint, each above 4.5:1 (frontend-design.md 7, Category badges). Sky is
// Conference's alone, so no other badge uses it.
export const CATEGORY_COLOURS: Record<Category, string> = {
  concert: 'bg-violet-50 text-violet-700',
  conference: 'bg-sky-50 text-sky-800',
  sports: 'bg-emerald-50 text-emerald-800',
  theatre: 'bg-rose-50 text-rose-700',
  other: 'bg-slate-100 text-slate-700',
}
