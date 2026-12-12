from sqlalchemy.orm import Session

from app.models import User
from app.repositories import users


def list_users(db: Session) -> list[User]:
    """Every user, oldest first, so root is first."""
    return users.list_users(db)
