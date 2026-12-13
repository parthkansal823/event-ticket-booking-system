import { useEffect, useRef, useState } from 'react'
import type { ApiError } from '../../api/errors'
import type { User } from '../../api/types'
import { changeRole, listUsers } from '../../api/users'
import { Alert } from '../../components/Alert'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorAlert } from '../../components/ErrorAlert'
import { RoleBadge } from '../../components/RoleBadge'
import { Toast } from '../../components/Toast'

// frontend-design.md 4.7: root makes users admins and back.
export function UsersPage() {
  const [users, setUsers] = useState<User[] | null>(null)
  const [loadError, setLoadError] = useState<ApiError | null>(null)
  // Try again bumps it, and the effect loads the list once more.
  const [attempt, setAttempt] = useState(0)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const toastCount = useRef(0)
  // The admin whose rights root is about to remove (decision 61: only this direction asks).
  const [confirming, setConfirming] = useState<User | null>(null)
  // Ids of the rows whose change is running. Several can run at once (frontend-design.md 4.7).
  const [saving, setSaving] = useState<ReadonlySet<number>>(new Set())
  // The last role change that failed. Errors show in an alert, never only in a toast (F-178).
  const [roleError, setRoleError] = useState<ApiError | null>(null)

  useEffect(() => {
    // An answer that arrives after the page has gone, or after a newer try, is dropped.
    let current = true
    listUsers()
      .then((list) => {
        if (current) setUsers(list)
      })
      .catch((error: ApiError) => {
        if (current) setLoadError(error)
      })
    return () => {
      current = false
    }
  }, [attempt])

  async function setRole(user: User, role: 'admin' | 'user') {
    setSaving((ids) => new Set(ids).add(user.id))
    setRoleError(null)
    try {
      const updated = await changeRole(user.id, role)
      // The API's answer replaces the row, so the page shows what the server saved.
      setUsers((list) => list?.map((each) => (each.id === updated.id ? updated : each)) ?? null)
      toastCount.current += 1
      setToast({
        id: toastCount.current,
        message: `${updated.name} is now ${role === 'admin' ? 'an admin' : 'a user'}.`,
      })
    } catch (error) {
      setRoleError(error as ApiError)
      // The user was deleted, so the list is stale: load it again (frontend-design.md 4.7).
      if ((error as ApiError).code === 'NOT_FOUND') setAttempt((count) => count + 1)
    } finally {
      setSaving((ids) => {
        const rest = new Set(ids)
        rest.delete(user.id)
        return rest
      })
    }
  }

  function confirmMakeUser(user: User) {
    setConfirming(null)
    void setRole(user, 'user')
  }

  function tryAgain() {
    setLoadError(null)
    setAttempt((count) => count + 1)
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold md:text-3xl">Users</h1>
        <p className="text-sm text-slate-600">Make a user an admin, or change an admin back to a user.</p>
      </div>
      {loadError && (
        <ErrorAlert error={loadError}>
          <Button variant="secondary" type="button" onClick={tryAgain} className="mt-2">
            Try again
          </Button>
        </ErrorAlert>
      )}
      {roleError &&
        (roleError.code === 'NOT_FOUND' ? (
          // On this page a 404 can only mean the user, so it says so (frontend-design.md 4.7).
          <Alert kind="error">
            <p>This user no longer exists.</p>
          </Alert>
        ) : (
          <ErrorAlert error={roleError} />
        ))}
      {users === null && !loadError && (
        // Five grey rows in the table's shape; screen readers hear the hidden text instead
        // (frontend-design.md 7, Skeleton).
        <div aria-busy="true" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="sr-only">Loading users</span>
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              aria-hidden="true"
              className="h-6 animate-pulse rounded bg-slate-100 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {/* Root alone has no one to manage, so a sentence instead of a table of one. */}
      {users?.every((user) => user.role === 'root') && (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-slate-600">
          No other users yet. People appear here after they register.
        </p>
      )}
      {users?.some((user) => user.role !== 'root') && (
        // One table at every width: on phones CSS shows each row as a card. The explicit roles keep
        // it a table for screen readers when the display changes (F-178).
        <table
          role="table"
          aria-label="Users"
          className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-left md:table"
        >
          <thead className="hidden bg-brand-soft md:table-header-group">
            <tr role="row">
              <th role="columnheader" scope="col" className="px-4 py-3 text-sm font-medium">
                Name
              </th>
              <th role="columnheader" scope="col" className="px-4 py-3 text-sm font-medium">
                Email
              </th>
              <th role="columnheader" scope="col" className="px-4 py-3 text-sm font-medium">
                Role
              </th>
              <th role="columnheader" scope="col" className="px-4 py-3 text-right text-sm font-medium">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-slate-200 md:table-row-group">
            {users.map((user) => (
              <tr key={user.id} role="row" className="block p-4 md:table-row md:p-0">
                <td role="cell" className="block font-semibold md:table-cell md:px-4 md:py-4">
                  {user.name}
                </td>
                <td role="cell" className="block break-all text-slate-600 md:table-cell md:px-4 md:py-4">
                  {user.email}
                </td>
                <td role="cell" className="block pt-2 md:table-cell md:px-4 md:py-4">
                  <RoleBadge role={user.role} />
                </td>
                <td role="cell" className="block pt-2 md:table-cell md:px-4 md:py-4 md:text-right">
                  {user.role !== 'root' && (
                    // One button whose text changes, so React keeps the same element.
                    <Button
                      variant="secondary"
                      type="button"
                      // aria-disabled, not disabled, so keyboard focus stays on it (F-192).
                      aria-disabled={saving.has(user.id) || undefined}
                      onClick={() => {
                        // aria-disabled does not stop clicks, so the handler does (F-192).
                        if (saving.has(user.id)) return
                        if (user.role === 'user') void setRole(user, 'admin')
                        else setConfirming(user)
                      }}
                    >
                      {saving.has(user.id) ? 'Saving…' : user.role === 'user' ? 'Make admin' : 'Make user'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {confirming && (
        <ConfirmDialog
          title="Make user"
          message={`Remove admin rights from ${confirming.name}? They can still book events.`}
          confirmLabel="Make user"
          onConfirm={() => confirmMakeUser(confirming)}
          onCancel={() => setConfirming(null)}
        />
      )}
      <Toast id={toast?.id ?? 0} message={toast?.message ?? null} onClose={() => setToast(null)} />
    </div>
  )
}
