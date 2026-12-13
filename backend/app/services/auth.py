from sqlalchemy.orm import Session

from app.errors import InvalidCredentials, InvalidToken, RootEmailTaken
from app.models import User
from app.repositories import users
from app.security import (
    DUMMY_PASSWORD_HASH,
    create_access_token,
    hash_password,
    new_refresh_token,
    read_access_token,
    verify_password,
)
from app.vocab import Role


def normalize_email(email: str) -> str:
    """Emails are stored and looked up in lowercase, so their case never matters."""
    return email.lower()


def register(db: Session, name: str, email: str, password: str) -> User:
    user = users.add_user(
        db, name=name, email=normalize_email(email), password_hash=hash_password(password)
    )
    db.commit()
    return user


def create_root(db: Session, name: str, email: str, password: str) -> User | None:
    """Create root, or return None if a root already exists. An existing root is never changed.

    An account that already has the email is never made root: anyone can register, so someone
    could register the root email first and become root.
    """
    if users.root_exists(db):
        return None
    email = normalize_email(email)
    if users.get_user_by_email(db, email) is not None:
        raise RootEmailTaken
    user = users.add_user(
        db,
        name=name,
        email=email,
        password_hash=hash_password(password),
        role=Role.ROOT,
    )
    db.commit()
    return user


def login(db: Session, email: str, password: str) -> tuple[str, str, User]:
    """The access token, the refresh token and the user."""
    user = users.get_user_by_email(db, normalize_email(email))
    if user is None:
        verify_password(password, DUMMY_PASSWORD_HASH)
        raise InvalidCredentials
    if not verify_password(password, user.password_hash):
        raise InvalidCredentials
    return create_access_token(user.id), new_refresh_token(), user


def get_current_user(db: Session, token: str) -> User:
    user = users.get_user_by_id(db, read_access_token(token))
    if user is None:
        raise InvalidToken
    return user
