import os
from dataclasses import dataclass

from app.limits import JWT_SECRET_MIN_LENGTH


@dataclass(frozen=True)
class Settings:
    jwt_secret: str


def load_settings() -> Settings:
    secret = os.environ.get("JWT_SECRET", "")
    if len(secret) < JWT_SECRET_MIN_LENGTH:
        # The message names the variable but never shows its value.
        raise RuntimeError(
            f"JWT_SECRET must be set and at least {JWT_SECRET_MIN_LENGTH} characters long."
        )
    return Settings(jwt_secret=secret)


settings = load_settings()
