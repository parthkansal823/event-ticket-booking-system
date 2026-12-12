"""Create the root account from ROOT_NAME, ROOT_EMAIL and ROOT_PASSWORD.

Run from backend/ with: uv run --env-file .env python -m app.seed
"""

import os

from app.database import SessionLocal
from app.services import auth


def main() -> None:
    with SessionLocal() as db:
        root = auth.create_root(
            db,
            name=os.environ["ROOT_NAME"],
            email=os.environ["ROOT_EMAIL"],
            password=os.environ["ROOT_PASSWORD"],
        )
    print("Root account created." if root else "Root already exists. Nothing changed.")


if __name__ == "__main__":
    main()
