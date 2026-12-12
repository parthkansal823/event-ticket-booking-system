from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_root
from app.models import User
from app.schemas import UserResponse
from app.services import users

# Every root route checks the root role on every request.
router = APIRouter(prefix="/root", dependencies=[Depends(require_root)])


@router.get("/users", response_model=list[UserResponse])
def list_users(db: Annotated[Session, Depends(get_db)]) -> list[User]:
    return users.list_users(db)
