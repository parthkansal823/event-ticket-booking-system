from typing import ClassVar


class AppError(Exception):
    """A broken business rule, returned to the client in the standard error format."""

    status_code: int
    code: str
    message: str
    # Shared by every error of the class, and never changed.
    headers: ClassVar[dict[str, str]] = {}


class EmailAlreadyRegistered(AppError):
    status_code = 409
    code = "EMAIL_ALREADY_REGISTERED"
    message = "This email is already registered."


class InvalidCredentials(AppError):
    status_code = 401
    code = "INVALID_CREDENTIALS"
    message = "Email or password is incorrect."


class InvalidToken(AppError):
    status_code = 401
    code = "INVALID_TOKEN"
    message = "Log in again."
    headers: ClassVar[dict[str, str]] = {"WWW-Authenticate": "Bearer"}


class InvalidRefreshToken(AppError):
    """No WWW-Authenticate header: the refresh token is a cookie, not a Bearer token."""

    status_code = 401
    code = "INVALID_REFRESH_TOKEN"
    message = "Please log in again."


class Forbidden(AppError):
    status_code = 403
    code = "FORBIDDEN"
    message = "You do not have permission for this action."


class EventCodeTaken(AppError):
    status_code = 409
    code = "EVENT_CODE_TAKEN"
    message = "Another event uses this code."


class EventStarted(AppError):
    status_code = 409
    code = "EVENT_STARTED"
    message = "This event has already started."


class SeatsLimitExceeded(AppError):
    status_code = 409
    code = "SEATS_LIMIT_EXCEEDED"

    def __init__(self, limit: int) -> None:
        # The limit comes from the caller, so the message always names the one that was checked.
        super().__init__()
        self.message = f"An event cannot have more than {limit} seats."


class NotEnoughSeats(AppError):
    status_code = 409
    code = "NOT_ENOUGH_SEATS"

    def __init__(self, available: int) -> None:
        # The message gives the number left, so the frontend can show it as a second line.
        super().__init__()
        if available == 0:
            self.message = "No seats are left."
        elif available == 1:
            self.message = "Only 1 seat is available."
        else:
            self.message = f"Only {available} seats are available."


class EventHasBookings(AppError):
    status_code = 409
    code = "EVENT_HAS_BOOKINGS"
    message = "This event has bookings and cannot be deleted."


class AlreadyCancelled(AppError):
    status_code = 409
    code = "ALREADY_CANCELLED"
    message = "This booking is already cancelled."


class NotFound(AppError):
    status_code = 404
    code = "NOT_FOUND"
    message = "Not found."


class MethodNotAllowed(AppError):
    status_code = 405
    code = "METHOD_NOT_ALLOWED"
    message = "This path does not accept this method."


class ValidationFailed(AppError):
    """A request that breaks a schema rule. The message, built for each request in main.py,
    lists each field and its reason."""

    status_code = 422
    code = "VALIDATION_ERROR"


class HttpError(AppError):
    """Any other error from the web framework itself. It keeps the framework's status."""

    code = "HTTP_ERROR"
    message = "The request could not be handled."


class InternalError(AppError):
    """An error the app did not expect. Nothing from the exception is sent."""

    status_code = 500
    code = "INTERNAL_ERROR"
    message = "Something went wrong on the server."


class RootRoleLocked(AppError):
    status_code = 409
    code = "ROOT_ROLE_LOCKED"
    message = "Root's role cannot be changed."


class RootEmailTaken(Exception):
    """The root email already belongs to another account. Raised by create_root, which only the
    seed script calls."""
