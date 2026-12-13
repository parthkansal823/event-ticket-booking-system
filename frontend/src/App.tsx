import { Route, Routes } from 'react-router-dom'
import { LoginPage } from './features/auth/LoginPage'
import { MyBookingsPage } from './features/bookings/MyBookingsPage'
import { GuestRoute } from './routes/GuestRoute'
import { ProtectedRoute } from './routes/ProtectedRoute'

// The router and SessionProvider come from main.tsx, or from renderWithProviders in tests (F-95).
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
          path="/bookings"
          element={
            <ProtectedRoute>
              <MyBookingsPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  )
}
