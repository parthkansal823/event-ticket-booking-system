// The one error type the client throws. code decides what people see (errorMessages);
// message is the server's text and is only shown where frontend-design.md section 5 says so.
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}
