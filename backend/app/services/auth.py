import bcrypt
from sqlalchemy.orm import Session

from app.errors import InvalidCredentials
from app.models import User
from app.repositories import users
from app.security import create_access_token


def register(db: Session, name: str, email: str, password: str) -> User:
    password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    user = users.add_user(db, name=name, email=email.lower(), password_hash=password_hash)
    db.commit()
    return user


def login(db: Session, email: str, password: str) -> tuple[str, User]:
    user = users.get_user_by_email(db, email)
    if not bcrypt.checkpw(password.encode(), user.password_hash.encode()):
        raise InvalidCredentials
    return create_access_token(user.id), user
