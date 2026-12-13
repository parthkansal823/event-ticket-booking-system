from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import Forbidden, InvalidToken
from app.models import User
from app.services import auth
from app.vocab import Role

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """The logged-in user, read from the database on every request so role changes apply at once."""
    if credentials is None:
        raise InvalidToken
    return auth.get_current_user(db, credentials.credentials)


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_root(user: CurrentUser) -> User:
    if user.role != Role.ROOT:
        raise Forbidden
    return user


def require_admin(user: CurrentUser) -> User:
    if user.role != Role.ADMIN:
        raise Forbidden
    return user


def require_member(user: CurrentUser) -> User:
    """Users and admins. The roles let in are named, so a new role gets no access by default."""
    if user.role not in (Role.USER, Role.ADMIN):
        raise Forbidden
    return user
