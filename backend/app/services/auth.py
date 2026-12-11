import bcrypt
from sqlalchemy.orm import Session

from app.models import User
from app.repositories import users


def register(db: Session, name: str, email: str, password: str) -> User:
    password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    user = users.add_user(db, name=name, email=email.lower(), password_hash=password_hash)
    db.commit()
    return user
