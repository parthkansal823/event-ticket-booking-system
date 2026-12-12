"""Create the root account from ROOT_NAME, ROOT_EMAIL and ROOT_PASSWORD.

Run from backend/ with: uv run --env-file .env python -m app.seed
"""

import os

from app.database import SessionLocal
from app.services import auth


def read_setting(name: str) -> str:
    """The value of a setting. Stops the script if it is missing or empty."""
    value = os.environ.get(name, "")
    if not value:
        # The message names the setting but never shows a value.
        raise SystemExit(f"{name} must be set.")
    return value


def main() -> None:
    name = read_setting("ROOT_NAME")
    email = read_setting("ROOT_EMAIL")
    password = read_setting("ROOT_PASSWORD")
    with SessionLocal() as db:
        root = auth.create_root(db, name=name, email=email, password=password)
    print("Root account created." if root else "Root already exists. Nothing changed.")


if __name__ == "__main__":
    main()
