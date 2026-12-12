import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    jwt_secret: str


def load_settings() -> Settings:
    return Settings(jwt_secret=os.environ["JWT_SECRET"])


settings = load_settings()
