from datetime import datetime

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import RefreshToken


def replace_user_token(db: Session, user_id: int, token_hash: str, expires_at: datetime) -> None:
    """Save the user's only refresh token, replacing an earlier one in the same statement.

    One statement, so two logins at the same moment still leave one row (FR-AUTH-11).
    """
    statement = insert(RefreshToken).values(
        user_id=user_id, token_hash=token_hash, expires_at=expires_at
    )
    statement = statement.on_conflict_do_update(
        constraint="uq_refresh_tokens_user_id",
        set_={
            "token_hash": statement.excluded.token_hash,
            "expires_at": statement.excluded.expires_at,
            "created_at": func.now(),
        },
    )
    db.execute(statement)


def find_valid_token(db: Session, token_hash: str, now: datetime) -> RefreshToken | None:
    """The token with this hash, if it has not expired."""
    query = select(RefreshToken).where(
        RefreshToken.token_hash == token_hash, RefreshToken.expires_at > now
    )
    return db.scalar(query)


def delete_token(db: Session, token_hash: str) -> None:
    db.execute(delete(RefreshToken).where(RefreshToken.token_hash == token_hash))
