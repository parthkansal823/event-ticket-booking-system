import hashlib
import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import settings
from app.errors import InvalidToken
from app.limits import BCRYPT_ROUNDS, PASSWORD_MAX_BYTES

ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)  # The frontend refreshes on a 401 (decision 140).
REFRESH_TOKEN_LIFETIME = timedelta(days=1)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(BCRYPT_ROUNDS)).decode()


# Checked when the email is unknown, so that login takes about as long as for a known email.
# Same cost as real hashes, and made from a random password that nobody knows.
DUMMY_PASSWORD_HASH = hash_password(secrets.token_hex(16))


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
        claims = jwt.decode(
            token,
            settings.jwt_secret,
            # Only HS256, so a token cannot choose "none" or another algorithm.
            algorithms=["HS256"],
            options={"require": ["sub", "exp", "iat"]},
        )
        return int(claims["sub"])
    except (jwt.InvalidTokenError, ValueError) as error:  # ValueError: a sub that is not a number.
        raise InvalidToken from error


def new_refresh_token() -> str:
    """A random refresh token of 256 bits, safe to put in a cookie."""
    return secrets.token_urlsafe(32)


def hash_refresh_token(token: str) -> str:
    """SHA-256 in hex. Fast is enough: the token is 256 random bits, not a guessable password."""
    return hashlib.sha256(token.encode()).hexdigest()
