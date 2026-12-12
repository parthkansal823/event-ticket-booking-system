from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    PlainSerializer,
    StringConstraints,
    field_validator,
)

from app.limits import (
    EVENT_CODE_MAX_LENGTH,
    EVENT_NAME_MAX_LENGTH,
    EVENT_VENUE_MAX_LENGTH,
    PASSWORD_MAX_BYTES,
    PASSWORD_MIN_LENGTH,
    USER_NAME_MAX_LENGTH,
)

# PostgreSQL returns times in the connection's time zone, so every response converts them to UTC.
UtcDatetime = Annotated[
    datetime, PlainSerializer(lambda value: value.astimezone(UTC), return_type=datetime)
]


def event_text(max_length: int):
    """Event text. Spaces at both ends are removed first, so a value of only spaces is empty."""
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length)
    ]


# Lowercase only, the same five as the ck_events_category_valid check.
EventCategory = Literal["concert", "conference", "sports", "theatre", "other"]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=USER_NAME_MAX_LENGTH)
    ]
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=PASSWORD_MIN_LENGTH)]

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, password: str) -> str:
        # Count bytes, not characters: one character can take up to 4 bytes.
        if len(password.encode()) > PASSWORD_MAX_BYTES:
            raise ValueError(f"must be at most {PASSWORD_MAX_BYTES} bytes")
        return password


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str
    password: str


class RoleChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Root cannot be given by the API: there is only one, made by the seed.
    role: Literal["admin", "user"]


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str


class LoginResponse(BaseModel):
    access_token: str
    user: UserResponse


class EventCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: event_text(EVENT_CODE_MAX_LENGTH)
    name: event_text(EVENT_NAME_MAX_LENGTH)
    venue: event_text(EVENT_VENUE_MAX_LENGTH)
    category: EventCategory
    starts_at: datetime
    price: Annotated[Decimal, Field(ge=0, decimal_places=2)]
    seats_available: int


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    category: str
    starts_at: UtcDatetime
    price: Decimal
    seats_available: int
