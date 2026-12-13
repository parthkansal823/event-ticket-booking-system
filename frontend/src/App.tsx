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
    <>
      <header>
        <p>Event Ticket Booking</p>
      </header>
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
    </>
  )
}
