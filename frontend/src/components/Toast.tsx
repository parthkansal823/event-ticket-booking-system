// The live region is always on the page, so screen readers announce a message put into it
// (frontend-design.md 7, Toast). Bottom of the screen on phones, bottom right from 768 px.
// onClose is not used yet: the toast's own rows add it.
export function Toast({ message }: { message: string | null; onClose?: () => void }) {
  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-20 md:inset-x-auto md:right-6 md:bottom-6 md:w-96">
      {message && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900 shadow-xl">
          {message}
        </div>
      )}
    </div>
  )
}
