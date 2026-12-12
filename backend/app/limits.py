"""Every limit the app checks, in one place. The models, request schemas and settings use these.

Migrations write the numbers themselves, because an old migration must never change.
"""

from decimal import Decimal

USER_NAME_MAX_LENGTH = 100
EMAIL_MAX_LENGTH = 255
PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_BYTES = 72  # bcrypt uses at most 72 bytes of a password.
# bcrypt cost: 2**12 rounds, about 0.25 s a hash, so guessing passwords is slow. The tests
# set it to 4 in conftest.py; never lower it here.
BCRYPT_ROUNDS = 12
EVENT_CODE_MAX_LENGTH = 50
EVENT_NAME_MAX_LENGTH = 200
EVENT_VENUE_MAX_LENGTH = 200
EVENT_PRICE_MAX = Decimal("99999999.99")  # The largest NUMERIC(10,2) value.
SEATS_MAX = 100000  # A business rule, not a database limit.
TICKETS_MAX = 100000  # Per booking. A business rule, like SEATS_MAX.
PAGE_LIMIT_DEFAULT = 20
PAGE_LIMIT_MAX = 100
JWT_SECRET_MIN_LENGTH = 32  # A shorter HS256 key can be guessed by trying many values.
