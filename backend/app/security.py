from datetime import UTC, datetime, timedelta

import jwt

from app.config import settings

ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)


def create_access_token(user_id: int) -> str:
    issued_at = datetime.now(UTC)
    claims = {"sub": str(user_id), "iat": issued_at, "exp": issued_at + ACCESS_TOKEN_LIFETIME}
    return jwt.encode(claims, settings.jwt_secret, algorithm="HS256")
