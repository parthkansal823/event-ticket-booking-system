"""The fixed words the app stores: roles, event categories and booking statuses.

Code compares and writes these members, never the bare strings, so a typo fails at once.
The migrations still write the strings, because an old migration must never change.
"""

from enum import StrEnum


class Role(StrEnum):
    ROOT = "root"
    ADMIN = "admin"
    USER = "user"


class Category(StrEnum):
    CONCERT = "concert"
    CONFERENCE = "conference"
    SPORTS = "sports"
    THEATRE = "theatre"
    OTHER = "other"


class BookingStatus(StrEnum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
