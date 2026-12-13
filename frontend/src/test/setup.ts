import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { setOnExpired, setOnForbidden, setToken, setUser } from '../session/sessionStore'

// A fixed zone, so date tests give the same result on every machine (think.md F-3).
process.env.TZ = 'Asia/Kolkata'

afterEach(() => {
  cleanup()
  // The session store is a module variable, so a login must not leak into the next test.
  setToken(null)
  setUser(null)
  setOnExpired(null)
  setOnForbidden(null)
})
