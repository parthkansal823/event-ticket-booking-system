import os
from dataclasses import dataclass

from app.limits import JWT_SECRET_MIN_LENGTH


@dataclass(frozen=True)
class Settings:
    jwt_secret: str
    frontend_origin: str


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
    return Settings(jwt_secret=secret, frontend_origin=frontend_origin)


settings = load_settings()
