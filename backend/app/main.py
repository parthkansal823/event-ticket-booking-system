from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.errors import AppError, MethodNotAllowed, NotFound
from app.routers import auth, events, root

app = FastAPI(title="Event Ticket Booking System")
app.include_router(auth.router, prefix="/api")
app.include_router(root.router, prefix="/api")
app.include_router(events.router, prefix="/api")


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
    message = "; ".join(
        f"{'.'.join(str(part) for part in problem['loc'][1:]) or 'body'}: "
        f"{problem['msg'].removeprefix('Value error, ')}"
        for problem in error.errors()
    )
    return error_response(422, "VALIDATION_ERROR", message)


@app.exception_handler(StarletteHTTPException)
async def handle_http_error(request: Request, error: StarletteHTTPException) -> Response:
    """Errors from the web framework itself, such as a path the API does not have."""
    if error.status_code == NotFound.status_code:
        return error_response(NotFound.status_code, NotFound.code, NotFound.message)
    if error.status_code == MethodNotAllowed.status_code:
        return error_response(
            MethodNotAllowed.status_code,
            MethodNotAllowed.code,
            MethodNotAllowed.message,
            error.headers,
        )
    return await http_exception_handler(request, error)
