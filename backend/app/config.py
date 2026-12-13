import os
from dataclasses import dataclass

from app.limits import JWT_SECRET_MIN_LENGTH


@dataclass(frozen=True)
class Settings:
    jwt_secret: str
    frontend_origin: str
    cookie_secure: bool


def load_settings() -> Settings:
    secret = os.environ.get("JWT_SECRET", "")
    if len(secret) < JWT_SECRET_MIN_LENGTH:
        # The message names the variable but never shows its value.
        raise RuntimeError(
            f"JWT_SECRET must be set and at least {JWT_SECRET_MIN_LENGTH} characters long."
        )
    # The only address browsers may call the API from (CORS). No default, so a missing value
    # stops the app instead of allowing a wrong address.
    frontend_origin = os.environ.get("FRONTEND_ORIGIN", "")
    if not frontend_origin:
        raise RuntimeError("FRONTEND_ORIGIN must be set to the frontend's address.")
    # The refresh cookie is Secure unless this is exactly "false", so a missing or mistyped
    # value fails safe. Local runs and the tests use HTTP and set "false".
    cookie_secure = os.environ.get("COOKIE_SECURE", "true") != "false"
    return Settings(jwt_secret=secret, frontend_origin=frontend_origin, cookie_secure=cookie_secure)


def read_setting(name: str) -> str:
    """A setting a seed script needs. Stops the script if it is missing or empty.

    SystemExit, not RuntimeError like load_settings: the scripts stop with a short message,
    the app stops with a traceback."""
    value = os.environ.get(name, "")
    if not value:
        # The message names the setting but never shows a value.
        raise SystemExit(f"{name} must be set.")
    return value


settings = load_settings()
