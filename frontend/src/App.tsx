import { Route, Routes } from 'react-router-dom'
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { DashboardPage } from './features/events/DashboardPage'
import { NotFoundPage } from './features/layout/NotFoundPage'
import { UsersPage } from './features/users/UsersPage'
import { GuestRoute } from './routes/GuestRoute'
import { ProtectedRoute } from './routes/ProtectedRoute'

// The router and SessionProvider come from main.tsx, or from renderWithProviders in tests (F-95).

// Events and bookings are for users and admins only, like the backend's require_member.
const MEMBERS = ['user', 'admin'] as const
// User management is for root only (FR-UI-09).
const ROOT_ONLY = ['root'] as const

export default function App() {
  return (
    // A light orange tint at the top fading to white (frontend-design.md 7, F-140).
    <div className="min-h-screen bg-linear-to-b from-brand-soft to-white text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        {/* Decorative only, with no text on it: its colours are too light for text. */}
        <div aria-hidden="true" className="h-[3px] bg-linear-to-r from-accent-start to-accent-end" />
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 md:px-6">
          <span aria-hidden="true" className="size-6 rounded-md bg-linear-to-br from-accent-start to-accent-end" />
          <p className="text-lg font-semibold">Event Ticket Booking</p>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">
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
      </main>
    </div>
  )
}
