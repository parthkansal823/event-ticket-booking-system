from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import CurrentUser
from app.models import User
from app.schemas import LoginRequest, LoginResponse, RegisterRequest, UserResponse
from app.services import auth

router = APIRouter(prefix="/auth")


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=UserResponse)
def register(body: RegisterRequest, db: Annotated[Session, Depends(get_db)]) -> User:
    return auth.register(db, name=body.name, email=body.email, password=body.password)


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: Annotated[Session, Depends(get_db)]) -> LoginResponse:
    access_token, user = auth.login(db, email=body.email, password=body.password)
    return LoginResponse(access_token=access_token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def me(user: CurrentUser) -> User:
    return user
