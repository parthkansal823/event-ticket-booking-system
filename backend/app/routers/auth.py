from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Response, status
from sqlalchemy.orm import Session

from app import config
from app.database import get_db
from app.dependencies import CurrentUser
from app.models import User
from app.schemas import (
    LoginRequest,
    LoginResponse,
    RefreshResponse,
    RegisterRequest,
    UserResponse,
)
from app.security import REFRESH_TOKEN_LIFETIME
from app.services import auth

router = APIRouter(prefix="/auth")

# The browser sends the refresh cookie only to the auth routes, and never to JavaScript.
REFRESH_COOKIE = "refresh_token"
REFRESH_COOKIE_PATH = "/api/auth"


def no_store(response: Response) -> None:
    """An answer that carries a token. In production it passes through Vercel's CDN, which
    must never keep it, and neither may the browser's cache."""
    response.headers["Cache-Control"] = "no-store"


def set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        REFRESH_COOKIE,
        token,
        max_age=int(REFRESH_TOKEN_LIFETIME.total_seconds()),
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        samesite="strict",
        # Read at each request, from the module, so a test can turn it on.
        secure=config.settings.cookie_secure,
    )


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=UserResponse)
def register(body: RegisterRequest, db: Annotated[Session, Depends(get_db)]) -> User:
    return auth.register(db, name=body.name, email=body.email, password=body.password)


@router.post("/login", response_model=LoginResponse)
def login(
    body: LoginRequest, response: Response, db: Annotated[Session, Depends(get_db)]
) -> LoginResponse:
    access_token, refresh_token, user = auth.login(db, email=body.email, password=body.password)
    set_refresh_cookie(response, refresh_token)
    no_store(response)
    return LoginResponse(access_token=access_token, user=UserResponse.model_validate(user))


@router.post("/refresh", response_model=RefreshResponse)
def refresh(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    # Optional, so a missing cookie gets INVALID_REFRESH_TOKEN, not a 422.
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE)] = None,
) -> RefreshResponse:
    access_token = auth.refresh(db, refresh_token)
    no_store(response)
    return RefreshResponse(access_token=access_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def logout(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    # Optional: logging out without a cookie, or twice, still succeeds.
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE)] = None,
) -> None:
    auth.logout(db, refresh_token)
    # The same path and flags as at login, so the browser drops that very cookie.
    response.delete_cookie(
        REFRESH_COOKIE,
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        samesite="strict",
        secure=config.settings.cookie_secure,
    )


@router.get("/me", response_model=UserResponse)
def me(user: CurrentUser) -> User:
    return user
