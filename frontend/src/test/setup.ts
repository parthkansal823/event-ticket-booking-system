import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { setOnExpired, setOnForbidden, setToken, setUser } from '../session/sessionStore'

// jsdom has <dialog> but not showModal() or close(). These set and clear `open` as a browser
// does; the inert page and the focus trap are the browser's work and are not tested here.
// Files that run in Node, without jsdom, have no HTMLDialogElement at all.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
}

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
