import { startTransition, useRef, useState, type KeyboardEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { logout as endServerSession } from '../../api/auth'
import type { Role } from '../../api/types'
import { Button } from '../../components/Button'
import { LogoMark } from '../../components/LogoMark'
import { RoleBadge } from '../../components/RoleBadge'
import { roleHome } from '../../routes/roleHome'
import { useSession } from '../../session/useSession'

// Each role's links (frontend-design.md 3): root only manages users (FR-UI-09).
const MEMBER_LINKS = [
  { to: '/', label: 'Events' },
  { to: '/bookings', label: 'My Bookings' },
]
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
  // The logout call is on its way: the button says so and ignores clicks (F-192, F-330).
  const [loggingOut, setLoggingOut] = useState(false)

  // First the server deletes the refresh token and its cookie, so a reload cannot log the person
  // back in (FR-AUTH-09). If that fails, the person still leaves here: they asked to (design 3).
  async function logOut() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await endServerSession()
    } catch {
      // Nothing to show: the cookie runs out by itself, and the token here is cleared below.
    }
    // The router changes the address inside a transition, so the session is cleared in the same
    // one: React renders both together, and ProtectedRoute never sees nobody on the old page and
    // adds a from. So /login opens even from the 404 page, and the next login lands at home (F-172).
    startTransition(() => {
      // Back to normal, so the button is ready after the next login.
      setLoggingOut(false)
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
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3 md:h-16 md:flex-nowrap md:px-6 md:py-0"
      >
        {/* Home is each role's own first page; a visitor's is the login page (frontend-design.md 3). */}
        <Link
          to={user ? roleHome(user.role) : '/login'}
          className="flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
        >
          <LogoMark />
          <span className="text-lg font-semibold">Event Ticket Booking</span>
        </Link>
        {user && (
          <>
            <Button
              variant="secondary"
              ref={menuButton}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="header-menu"
              onClick={() => setMenuOpen((open) => !open)}
              className="ml-auto md:hidden"
            >
              Menu
            </Button>
            {/* One copy of the links: below md the Menu shows it as a column, from md it is the row. */}
            <div
              id="header-menu"
              className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-3 border-t border-slate-200 pt-3 md:flex md:h-full md:w-auto md:flex-1 md:flex-row md:items-center md:gap-6 md:border-t-0 md:pt-0`}
            >
              <nav aria-label="Main" className="flex flex-col gap-1 md:h-full md:flex-row md:gap-6">
                {LINKS[user.role].map(({ to, label }) => (
                  // NavLink sets aria-current="page" ("/" only on "/" itself, by react-router's rule). The
                  // current link is marked by more than colour: a tinted row in the menu, and a 2 px bottom
                  // border along the header from md (frontend-design.md 3).
                  <NavLink
                    key={to}
                    to={to}
                    // On a phone the chosen page is what matters now, so the menu gets out of its way.
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center rounded-lg px-3 text-base font-medium transition-colors duration-150 ease-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring md:h-full md:rounded-none md:border-b-2 md:px-1 ${isActive ? 'bg-brand-soft text-brand md:border-brand md:bg-transparent' : 'text-slate-900 hover:bg-brand-soft hover:text-brand md:border-transparent md:hover:bg-transparent'}`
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
                {/* Admin and root are named in a badge; a user has none (frontend-design.md 3). */}
                {user.role !== 'user' && <RoleBadge role={user.role} />}
                <Button variant="secondary" type="button" aria-disabled={loggingOut || undefined} onClick={logOut}>
                  {loggingOut ? 'Logging out…' : 'Log out'}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  )
}
