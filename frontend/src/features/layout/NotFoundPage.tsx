import { Link } from 'react-router-dom'

// One link for everyone: the routes send a visitor on to /login and root on to /users (F-106).
export function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p>This page does not exist.</p>
      <Link to="/">Go to the home page</Link>
    </>
  )
}
