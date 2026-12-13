from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    PlainSerializer,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.limits import (
    EVENT_CODE_MAX_LENGTH,
    EVENT_NAME_MAX_LENGTH,
    EVENT_PRICE_MAX,
    EVENT_VENUE_MAX_LENGTH,
    PAGE_LIMIT_DEFAULT,
    PAGE_LIMIT_MAX,
    PASSWORD_MAX_BYTES,
    PASSWORD_MIN_LENGTH,
    SEATS_MAX,
    TICKETS_MAX,
    USER_NAME_MAX_LENGTH,
)
from app.vocab import Category, Role

# PostgreSQL returns times in the connection's time zone, so every response converts them to UTC.
UtcDatetime = Annotated[
    datetime, PlainSerializer(lambda value: value.astimezone(UTC), return_type=datetime)
]


# Text that loses the spaces at both ends before it is checked, so only spaces counts as empty.
UserName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=USER_NAME_MAX_LENGTH)
]
EventCode = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=EVENT_CODE_MAX_LENGTH)
]
EventName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=EVENT_NAME_MAX_LENGTH)
]
EventVenue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=EVENT_VENUE_MAX_LENGTH)
]


# An event's price, and a price to search by.
EventPrice = Annotated[Decimal, Field(ge=0, le=EVENT_PRICE_MAX, decimal_places=2)]
# Lowercase only, the same five as the ck_events_category_valid check. A Literal of the values,
# not the enum itself: an enum would change the error type and message, and the OpenAPI schema.
EventCategory = Literal[tuple(category.value for category in Category)]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: UserName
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
    # A Literal for the same reason as EventCategory. Root is never given: there is only one.
    role: Literal[Role.ADMIN.value, Role.USER.value]


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str


class LoginResponse(BaseModel):
    access_token: str
    user: UserResponse


class RefreshResponse(BaseModel):
    access_token: str


class EventUpdateRequest(BaseModel):
    """An event's details. Seats are left out: they change only by booking, cancelling and
    adding seats."""

    model_config = ConfigDict(extra="forbid")

    code: EventCode
    name: EventName
    venue: EventVenue
    category: EventCategory
    starts_at: AwareDatetime
    price: EventPrice

    @field_validator("starts_at")
    @classmethod
    def starts_in_the_future(cls, starts_at: datetime) -> datetime:
        if starts_at <= datetime.now(UTC):
            raise ValueError("must be in the future")
        return starts_at


class EventCreateRequest(EventUpdateRequest):
    seats_available: Annotated[int, Field(ge=0, le=SEATS_MAX)]


class AddSeatsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Strict, so the text "5" is refused instead of being turned into the number 5.
    seats: Annotated[int, Field(strict=True, ge=1, le=SEATS_MAX)]


# Search text has the length limits of an event's name and venue, counted after trimming.
# Unlike them it may be empty, which means no filter.
SearchName = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=EVENT_NAME_MAX_LENGTH)
]
SearchVenue = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=EVENT_VENUE_MAX_LENGTH)
]


# A minus sign sorts the other way: latest first, or most expensive first.
EventSort = Literal["starts_at", "-starts_at", "price", "-price"]


class PageQuery(BaseModel):
    """Which page to return, read from the query string. Events and My Bookings use it."""

    limit: Annotated[int, Field(ge=1, le=PAGE_LIMIT_MAX)] = PAGE_LIMIT_DEFAULT
    offset: Annotated[int, Field(ge=0)] = 0


class EventPageQuery(PageQuery):
    """Which page of events to return, and its order. My Bookings has a fixed order instead."""

    sort: EventSort = "starts_at"


class EventSearchQuery(EventPageQuery):
    """Search filters and the page, read from the query string. Every filter is optional."""

    name: SearchName | None = None
    venue: SearchVenue | None = None
    category: EventCategory | None = None
    date_from: AwareDatetime | None = None
    date_to: AwareDatetime | None = None
    price_min: EventPrice | None = None
    price_max: EventPrice | None = None

    @field_validator("name", "venue")
    @classmethod
    def blank_is_no_filter(cls, text: str) -> str | None:
        """Text that is empty once spaces at both ends are removed is no filter.

        The field's constraints have already removed the spaces. Pydantic runs this only
        for a value that was sent, never for the default None.
        """
        return text or None

    @model_validator(mode="after")
    def ranges_not_reversed(self) -> "EventSearchQuery":
        # "is not None", because a price of 0 is a real end of a range.
        for low, high in (("date_from", "date_to"), ("price_min", "price_max")):
            low_value, high_value = getattr(self, low), getattr(self, high)
            if low_value is not None and high_value is not None and low_value > high_value:
                raise ValueError(f"{low} must not be after {high}")
        return self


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


class EventPage(BaseModel):
    items: list[EventResponse]
    total: int
    limit: int
    offset: int


class BookingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Strict, so the text "2" is refused instead of turned into a number.
    tickets: Annotated[int, Field(strict=True, ge=1, le=TICKETS_MAX)]


class BookedEvent(BaseModel):
    """The event details a booking shows, so My Bookings needs no second request."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    venue: str
    starts_at: UtcDatetime


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event: BookedEvent
    tickets: int
    total_price: Decimal
    status: str
    booked_at: UtcDatetime


class BookingPage(BaseModel):
    items: list[BookingResponse]
    total: int
    limit: int
    offset: int
