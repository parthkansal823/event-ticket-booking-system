from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import EmailAlreadyRegistered
from app.models import User


def add_user(db: Session, name: str, email: str, password_hash: str) -> User:
    user = User(name=name, email=email, password_hash=password_hash)
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        if error.orig.diag.constraint_name == "uq_users_email":
            raise EmailAlreadyRegistered from error
        raise
    return user
