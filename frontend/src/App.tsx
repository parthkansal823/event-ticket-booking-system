import { Route, Routes } from 'react-router-dom'
import { LoginPage } from './features/auth/LoginPage'
import { ProtectedRoute } from './routes/ProtectedRoute'

// The router comes from main.tsx (BrowserRouter) or from a test (MemoryRouter).
export default function App() {
  return (
    <>
      <header>
        <p>Event Ticket Booking</p>
      </header>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/bookings" element={<ProtectedRoute />} />
      </Routes>
    </>
  )
}
