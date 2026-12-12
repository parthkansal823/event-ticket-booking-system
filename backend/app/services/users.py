from sqlalchemy.orm import Session

from app.models import User
from app.repositories import users


def list_users(db: Session) -> list[User]:
    """Every user, oldest first, so root is first."""
    return users.list_users(db)


def change_role(db: Session, user_id: int, role: str) -> User:
    user = users.get_user_by_id(db, user_id)
    user.role = role
    db.commit()
    return user
