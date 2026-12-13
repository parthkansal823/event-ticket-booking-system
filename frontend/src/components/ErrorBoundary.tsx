import { Component, type ReactNode } from 'react'
import { Alert } from './Alert'
import { Button } from './Button'

interface State {
  failed: boolean
}

// Catches an error thrown while a page draws, so the page shows what to do instead of going
// blank (F-269). React has error boundaries only as class components.
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Alert kind="error">
        <p>Something went wrong. Reload the page.</p>
        <Button variant="secondary" type="button" onClick={() => window.location.reload()} className="mt-2">
          Reload page
        </Button>
      </Alert>
    )
  }
}
