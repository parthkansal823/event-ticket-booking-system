import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import settings

ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)

# Checked when the email is unknown, so that login takes about as long as for a known email.
# Same cost as real hashes, and made from a random password that nobody knows.
DUMMY_PASSWORD_HASH = bcrypt.hashpw(secrets.token_hex(16).encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_access_token(user_id: int) -> str:
    issued_at = datetime.now(UTC)
    claims = {"sub": str(user_id), "iat": issued_at, "exp": issued_at + ACCESS_TOKEN_LIFETIME}
    return jwt.encode(claims, settings.jwt_secret, algorithm="HS256")
