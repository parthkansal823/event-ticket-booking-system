"""Create the root account from ROOT_NAME, ROOT_EMAIL and ROOT_PASSWORD.

Run from backend/ with: uv run --env-file .env python -m app.seed
"""

import os

from pydantic import ValidationError

from app.database import SessionLocal
from app.errors import RootEmailTaken
from app.schemas import RegisterRequest
from app.services import auth


def read_setting(name: str) -> str:
    """The value of a setting. Stops the script if it is missing or empty."""
    value = os.environ.get(name, "")
    if not value:
        # The message names the setting but never shows a value.
        raise SystemExit(f"{name} must be set.")
    return value


def check_settings(name: str, email: str, password: str) -> RegisterRequest:
    """Check the settings with the register rules. Stops the script if one is broken."""
    try:
        return RegisterRequest(name=name, email=email, password=password)
    except ValidationError as error:
        # Only the setting and the reason. The value is left out because it can be a password.
        problems = "; ".join(
            f"ROOT_{str(problem['loc'][0]).upper()}: {problem['msg']}" for problem in error.errors()
        )
        raise SystemExit(problems) from None


def main() -> None:
    settings = check_settings(
        name=read_setting("ROOT_NAME"),
        email=read_setting("ROOT_EMAIL"),
        password=read_setting("ROOT_PASSWORD"),
    )
    with SessionLocal() as db:
        try:
            root = auth.create_root(
                db, name=settings.name, email=settings.email, password=settings.password
            )
        except RootEmailTaken:
            raise SystemExit(
                "ROOT_EMAIL already belongs to another account. Nothing changed."
            ) from None
    print("Root account created." if root else "Root already exists. Nothing changed.")


if __name__ == "__main__":
    main()
