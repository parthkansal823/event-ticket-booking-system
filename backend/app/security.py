import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import settings
from app.errors import InvalidToken
from app.limits import PASSWORD_MAX_BYTES

ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)

# Checked when the email is unknown, so that login takes about as long as for a known email.
# Same cost as real hashes, and made from a random password that nobody knows.
DUMMY_PASSWORD_HASH = bcrypt.hashpw(secrets.token_hex(16).encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    # bcrypt raises an error for a longer password, and none can be stored, so it never matches.
    if len(password.encode()) > PASSWORD_MAX_BYTES:
        return False
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def create_access_token(user_id: int, now: datetime | None = None) -> str:
    """Pass `now` only in tests, to make a token as if at another time."""
    issued_at = now or datetime.now(UTC)
    claims = {"sub": str(user_id), "iat": issued_at, "exp": issued_at + ACCESS_TOKEN_LIFETIME}
    return jwt.encode(claims, settings.jwt_secret, algorithm="HS256")


def read_access_token(token: str) -> int:
    """Check the token's signature and expiry, and return the user ID it was made for."""
    try:
        claims = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except (jwt.InvalidSignatureError, jwt.ExpiredSignatureError, jwt.DecodeError) as error:
        raise InvalidToken from error
    return int(claims["sub"])
