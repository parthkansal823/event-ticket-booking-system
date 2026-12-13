from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.routing import Match

from app.config import settings
from app.errors import (
    AppError,
    HttpError,
    InternalError,
    MethodNotAllowed,
    NotFound,
    ValidationFailed,
)
from app.routers import auth, bookings, events, health, root

# Every method the API uses: CORS allows them, and a 405 lists those a path accepts.
# Only the health route takes HEAD, so only its 405 lists it.
API_METHODS = ("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE")

app = FastAPI(title="Event Ticket Booking System")
# The middleware answers a preflight OPTIONS itself, before routing, so our 405 never sees it.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=list(API_METHODS),
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(auth.router, prefix="/api")
app.include_router(root.router, prefix="/api")
app.include_router(events.router, prefix="/api")
app.include_router(bookings.router, prefix="/api")
app.include_router(health.router, prefix="/api")


def error_response(
    status_code: int, code: str, message: str, headers: dict[str, str] | None = None
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
        headers=headers,
    )


@app.exception_handler(AppError)
def handle_app_error(request: Request, error: AppError) -> JSONResponse:
    return error_response(error.status_code, error.code, error.message, error.headers)


@app.exception_handler(RequestValidationError)
def handle_validation_error(request: Request, error: RequestValidationError) -> JSONResponse:
    # Only the field and the reason. The input is left out because it can contain a password.
    # Pydantic puts "Value error, " before the messages of our own validators; users need only
    # the reason.
    # An error that belongs to no single field is labelled with where it is: body or query.
    message = "; ".join(
        f"{'.'.join(str(part) for part in problem['loc'][1:]) or problem['loc'][0]}: "
        f"{problem['msg'].removeprefix('Value error, ')}"
        for problem in error.errors()
    )
    return error_response(ValidationFailed.status_code, ValidationFailed.code, message)


def allowed_methods(request: Request) -> str:
    """Every method the request's path accepts. Starlette names only the first route's.

    Each method is tried with the public matches(), because included routers keep their
    routes' methods in private attributes.
    """
    allowed = [
        method
        for method in API_METHODS
        if any(
            route.matches({**request.scope, "method": method})[0] == Match.FULL
            for route in request.app.router.routes
        )
    ]
    return ", ".join(allowed)


@app.exception_handler(StarletteHTTPException)
def handle_http_error(request: Request, error: StarletteHTTPException) -> JSONResponse:
    """Errors from the web framework itself, such as a path the API does not have."""
    if error.status_code == NotFound.status_code:
        return error_response(NotFound.status_code, NotFound.code, NotFound.message)
    if error.status_code == MethodNotAllowed.status_code:
        return error_response(
            MethodNotAllowed.status_code,
            MethodNotAllowed.code,
            MethodNotAllowed.message,
            {"Allow": allowed_methods(request)},
        )
    # Any other status keeps its number. The app's own errors never come here.
    return error_response(error.status_code, HttpError.code, HttpError.message, error.headers)


@app.exception_handler(Exception)
def handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    # Nothing from the exception is sent: it can hold internal details. The server still logs
    # the traceback, because Starlette raises the exception again after this response.
    return error_response(InternalError.status_code, InternalError.code, InternalError.message)
