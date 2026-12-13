from sqlalchemy.orm import Session

from app.errors import NotFound, RootRoleLocked
from app.models import User
from app.repositories import users
from app.vocab import Role


def list_users(db: Session) -> list[User]:
    """Every user, oldest first, so root is first."""
    return users.list_users(db)


def change_role(db: Session, user_id: int, role: str) -> User:
    user = users.get_user_by_id(db, user_id)
    if user is None:
        raise NotFound
    # Without this, root could make itself admin or user and leave the system with no root.
    if user.role == Role.ROOT:
        raise RootRoleLocked
    user.role = role
    db.commit()
    return user
