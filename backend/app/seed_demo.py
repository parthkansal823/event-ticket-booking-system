"""Fill a database with demo data: a demo user and a demo admin.

Separate from the root seed (app/seed.py). Run from backend/ with:
uv run --env-file .env python -m app.seed_demo
"""

import os

from app.database import SessionLocal
from app.services import auth, users


def main() -> None:
    with SessionLocal() as db:
        auth.register(
            db,
            name="Demo User",
            email="demo.user@example.com",
            password=os.environ["DEMO_USER_PASSWORD"],
        )
        admin = auth.register(
            db,
            name="Demo Admin",
            email="demo.admin@example.com",
            password=os.environ["DEMO_ADMIN_PASSWORD"],
        )
        users.change_role(db, admin.id, "admin")


if __name__ == "__main__":
    main()
