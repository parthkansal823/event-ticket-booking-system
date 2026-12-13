from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import EmailAlreadyRegistered
from app.models import User
from app.vocab import Role


def add_user(db: Session, name: str, email: str, password_hash: str, role: str = Role.USER) -> User:
    user = User(name=name, email=email, password_hash=password_hash, role=role)
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        if error.orig.diag.constraint_name == "uq_users_email":
            raise EmailAlreadyRegistered from error
        raise
    return user


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalars(select(User).where(User.email == email)).one_or_none()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def root_exists(db: Session) -> bool:
    return db.scalar(select(select(User).where(User.role == Role.ROOT).exists()))


def list_users(db: Session) -> list[User]:
    return list(db.scalars(select(User).order_by(User.id)))
