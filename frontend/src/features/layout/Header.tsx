import { startTransition, useRef, useState, type KeyboardEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import type { Role } from '../../api/types'
import { roleHome } from '../../routes/roleHome'
import { useSession } from '../../session/useSession'

// Each role's links (frontend-design.md 3): root only manages users (FR-UI-09).
const MEMBER_LINKS = [
  { to: '/', label: 'Events' },
  { to: '/bookings', label: 'My Bookings' },
]
// Admin and root are named in a badge; a user has none (frontend-design.md 3).
const BADGES: Record<Role, string | null> = { user: null, admin: 'Admin', root: 'Root' }
const LINKS: Record<Role, { to: string; label: string }[]> = {
  user: MEMBER_LINKS,
  admin: MEMBER_LINKS,
  root: [{ to: '/users', label: 'Users' }],
}

// White, with the decorative accent strip on top (frontend-design.md 3 and 7).
export function Header() {
  const { user, logout } = useSession()
  // The menu matters below 768 px only; from md up CSS shows its contents in the row anyway.
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()

  // The router changes the address inside a transition, so the session is cleared in the same
  // one: React renders both together, and ProtectedRoute never sees nobody on the old page and
  // adds a from. So /login opens even from the 404 page, and the next login lands at home (F-172).
  function logOut() {
    startTransition(() => {
      logout()
      navigate('/login', { replace: true })
    })
  }

  // Escape closes the menu from anywhere in the header, and focus goes back to the button.
  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !menuOpen) return
    setMenuOpen(false)
    menuButton.current?.focus()
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      {/* Decorative only, with no text on it: its colours are too light for text. */}
      <div aria-hidden="true" className="h-[3px] bg-linear-to-r from-accent-start to-accent-end" />
      <div
        onKeyDown={closeOnEscape}
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3 md:flex-nowrap md:px-6"
      >
        {/* Home is each role's own first page; a visitor's is the login page (frontend-design.md 3). */}
        <Link
          to={user ? roleHome(user.role) : '/login'}
          className="flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
        >
          <span aria-hidden="true" className="size-6 rounded-md bg-linear-to-br from-accent-start to-accent-end" />
          <span className="text-lg font-semibold">Event Ticket Booking</span>
        </Link>
        {user && (
          <>
            <button
              ref={menuButton}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="header-menu"
              onClick={() => setMenuOpen((open) => !open)}
              className="ml-auto min-h-11 rounded-lg border border-slate-500 bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring md:hidden"
            >
              Menu
            </button>
            {/* One copy of the links: below md the Menu shows it as a column, from md it is the row. */}
            <div
              id="header-menu"
              className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-3 md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:gap-4`}
            >
              <nav aria-label="Main" className="flex gap-4">
                {LINKS[user.role].map(({ to, label }) => (
                  // NavLink sets aria-current="page" ("/" only on "/" itself, by react-router's rule). The
                  // current link is underlined, not only coloured (frontend-design.md 3).
                  <NavLink
                    key={to}
                    to={to}
                    // On a phone the chosen page is what matters now, so the menu gets out of its way.
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `text-sm font-medium hover:text-brand ${isActive ? 'text-brand underline decoration-2 underline-offset-8' : 'text-slate-900'}`
                    }
                  >
                    {label}
                  </NavLink>
                ))}
              </nav>
              <div className="flex items-center gap-3 md:ml-auto">
                {/* Cut with an ellipsis when long, so the full name is in the title. */}
                <span title={user.name} className="max-w-32 truncate text-sm text-slate-600 lg:max-w-48">
                  {user.name}
                </span>
                {BADGES[user.role] && (
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
                    {BADGES[user.role]}
                  </span>
                )}
                <button
                  type="button"
                  onClick={logOut}
                  className="min-h-11 rounded-lg border border-slate-500 bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
                >
                  Log out
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  )
}
