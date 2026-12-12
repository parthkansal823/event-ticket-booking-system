import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// A fixed zone, so date tests give the same result on every machine (think.md F-3).
process.env.TZ = 'Asia/Kolkata'

afterEach(() => {
  cleanup()
})
