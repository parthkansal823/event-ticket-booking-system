from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import CurrentUser
from app.models import User
from app.schemas import UserResponse
from app.services import users

router = APIRouter(prefix="/root")


@router.get("/users", response_model=list[UserResponse])
def list_users(user: CurrentUser, db: Annotated[Session, Depends(get_db)]) -> list[User]:
    return users.list_users(db)
