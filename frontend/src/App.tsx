import { Route, Routes } from 'react-router-dom'
import { LoginPage } from './features/auth/LoginPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { DashboardPage } from './features/events/DashboardPage'
import { GuestRoute } from './routes/GuestRoute'
import { ProtectedRoute } from './routes/ProtectedRoute'

// The router and SessionProvider come from main.tsx, or from renderWithProviders in tests (F-95).

// Events and bookings are for users and admins only, like the backend's require_member.
const MEMBERS = ['user', 'admin'] as const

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
      </Routes>
    </>
  )
}
