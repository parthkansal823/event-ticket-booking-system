import { Route, Routes, useLocation } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Spinner } from './components/Spinner'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { DashboardPage } from './features/events/DashboardPage'
import { Header } from './features/layout/Header'
import { NotFoundPage } from './features/layout/NotFoundPage'
import { UsersPage } from './features/users/UsersPage'
import { GuestRoute } from './routes/GuestRoute'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { useSession } from './session/useSession'

// The router and SessionProvider come from main.tsx, or from renderWithProviders in tests (F-95).

// Events and bookings are for users and admins only, like the backend's require_member.
const MEMBERS = ['user', 'admin'] as const
// User management is for root only (FR-UI-09).
const ROOT_ONLY = ['root'] as const

export default function App() {
  const location = useLocation()
  const { restoring } = useSession()
  // While the start-up refresh runs, a spinner over the whole page: no route has run yet, so no
  // one is sent to /login, and a logged-in person never sees it flash (frontend-design.md 5).
  if (restoring) {
    return (
      <div
        aria-busy="true"
        className="flex min-h-screen items-center justify-center bg-linear-to-b from-brand-soft to-white"
      >
        <Spinner />
      </div>
    )
  }
  return (
    // A light orange tint at the top fading to white (frontend-design.md 7, F-140).
    <div className="min-h-screen bg-linear-to-b from-brand-soft to-white text-slate-900">
      {/* The first focusable item, hidden until focused, so keyboard users can pass the header
          (frontend-design.md 3). */}
      <a
        href="#main-content"
        className="sr-only rounded-lg bg-white px-3 py-2 text-sm font-medium text-brand focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus-visible:outline-2 focus-visible:outline-brand-ring"
      >
        Skip to content
      </a>
      <Header />
      {/* tabIndex -1, so the skip link moves focus here as well as the scroll position. */}
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 md:px-6">
        {/* A new key on each path, so a link in the header clears a failed page (F-269). */}
        <ErrorBoundary key={location.pathname}>
          <Routes>
            <Route
              path="/login"
              element={
                <GuestRoute>
                  <LoginPage />
                </GuestRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestRoute>
                  <RegisterPage />
                </GuestRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute roles={MEMBERS}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute roles={MEMBERS}>
                  <MyBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute roles={ROOT_ONLY}>
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>
    </div>
  )
}
