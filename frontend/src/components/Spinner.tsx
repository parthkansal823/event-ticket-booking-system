// A small ring for buttons and waits, with hidden text for screen readers (frontend-design.md 7).
export function Spinner() {
  return (
    <span className="inline-flex items-center">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand motion-reduce:animate-none"
      />
      <span className="sr-only">Loading</span>
    </span>
  )
}
