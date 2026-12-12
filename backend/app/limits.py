"""Every limit the app checks, in one place. The models, request schemas and settings use these.

Migrations write the numbers themselves, because an old migration must never change.
"""

USER_NAME_MAX_LENGTH = 100
EMAIL_MAX_LENGTH = 255
PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_BYTES = 72  # bcrypt uses at most 72 bytes of a password.
JWT_SECRET_MIN_LENGTH = 32  # A shorter HS256 key can be guessed by trying many values.
